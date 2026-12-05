import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NfaDealerDetails as NfaDetails } from './types';

interface IndicatorProps {
  label: string;
  explanation: string;
  children: ReactNode;
  className: string;
}

function Indicator({ label, explanation, children, className }: IndicatorProps) {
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
        aria-label={label}
        aria-describedby={descriptionId}
        className={`tag ${className}`}
        onFocus={event => {
          if (event.currentTarget.matches(':focus-visible')) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(previous => !previous)}
      >
        {children}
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

export function NfaBadges({ nfa }: { nfa?: NfaDetails }) {
  if (!nfa?.accepts_transfers && !nfa?.sot_on_file) return null;

  return (
    <>
      {nfa.accepts_transfers && (
        <Indicator
          label="SOT"
          explanation="Listed for NFA transfers. Confirm availability and fees with the dealer."
          className="sot-label"
        >
          SOT
        </Indicator>
      )}
      {nfa.sot_on_file && (
        <Indicator
          label="SOT on file"
          explanation="We have an SOT document on file for this dealer covering the current tax period. This does not guarantee acceptance of your transfer."
          className="cert-on-file sot-document"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path transform="rotate(-30 8 8)" d="M1 7h2.75V5.5h9.75c1 0 1.5 1.25 1.5 2.5s-.5 2.5-1.5 2.5H3.75V9H1z M12 5.5c.75 1.5.75 3.5 0 5" />
          </svg>
        </Indicator>
      )}
    </>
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
