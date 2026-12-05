import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NfaDealerDetails as NfaDetails } from './types';

interface IndicatorProps {
  label: string;
  explanation: string;
}

function Indicator({ label, explanation }: IndicatorProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const descriptionId = useId();

  useLayoutEffect(() => {
    if (!open || !root.current || !tooltip.current) return;

    // Cards and Google Maps info windows both clip overflowing children.
    const anchor = root.current.getBoundingClientRect();
    const bubble = tooltip.current;
    const bounds = bubble.getBoundingClientRect();
    const inset = 8;
    const centered = anchor.left + (anchor.width - bounds.width) / 2;
    const rightLimit = document.documentElement.clientWidth - bounds.width - inset;
    const above = anchor.top - bounds.height;
    const below = Math.min(anchor.bottom, window.innerHeight - bounds.height - inset);
    bubble.style.left = `${Math.max(inset, Math.min(centered, rightLimit))}px`;
    bubble.style.top = `${above >= inset ? above : Math.max(inset, below)}px`;
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !tooltip.current?.contains(target)) setOpen(false);
    };
    const close = () => setOpen(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span
      ref={root}
      className="inline-flex"
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') setOpen(true);
      }}
      onPointerLeave={event => {
        if (event.pointerType === 'mouse') setOpen(false);
      }}
      onClick={event => event.stopPropagation()}
    >
      <button
        type="button"
        aria-describedby={descriptionId}
        className="tag sot-label"
        onFocus={event => {
          if (event.currentTarget.matches(':focus-visible')) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(previous => !previous)}
      >
        {label}
      </button>
      {createPortal(
        <span ref={tooltip} id={descriptionId} role="tooltip" hidden={!open} className="dealer-badge-tooltip">
          {explanation}
        </span>,
        document.body,
      )}
    </span>
  );
}

export function NfaBadge({ nfa }: { nfa?: NfaDetails }) {
  if (!nfa?.accepts_transfers && !nfa?.sot_on_file) return null;

  if (nfa.sot_on_file) {
    return (
      <Indicator
        label="SOT on file"
        explanation="We have an SOT document on file for this dealer covering the current tax period. This does not guarantee acceptance of your transfer."
      />
    );
  }

  return (
    <Indicator
      label="SOT"
      explanation="Listed for NFA transfers. Confirm availability and fees with the dealer."
    />
  );
}

export function NfaTransferNotice({ nfa, nfaCart }: { nfa?: NfaDetails; nfaCart?: boolean }) {
  return (
    <>
      {nfa?.notes && <p className="mt-2 text-sm text-gray-700">{nfa.notes}</p>}
      {nfaCart && nfa?.accepts_transfers === null && (
        <p className="mt-2 text-sm text-gray-700">
          We haven’t confirmed whether this dealer accepts NFA transfers. Only select them if you’ve confirmed they accept your transfer.
        </p>
      )}
    </>
  );
}
