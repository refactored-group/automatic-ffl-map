import { ReactNode, useEffect, useId, useRef, useState } from 'react';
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
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;

    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <span
      ref={root}
      className="inline-flex max-w-full flex-col items-start"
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
        className={`rounded px-2 py-1 text-xs font-semibold ${className}`}
        onFocus={event => {
          if (event.currentTarget.matches(':focus-visible')) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(previous => !previous)}
      >
        {children}
      </button>
      <span id={descriptionId} role="tooltip" hidden={!open} className="rounded bg-gray-100 p-2 text-xs text-gray-800">
        {explanation}
      </span>
    </span>
  );
}

export function NfaBadges({ nfa }: { nfa?: NfaDetails }) {
  if (!nfa?.accepts_transfers && !nfa?.sot_on_file) return null;

  return (
    <div className="mt-1 flex flex-wrap items-start gap-1">
      {nfa.accepts_transfers && (
        <Indicator
          label="SOT"
          explanation="Listed for NFA transfers. Confirm availability and fees with the dealer."
          className="bg-gray-100 text-primary"
        >
          SOT
        </Indicator>
      )}
      {nfa.sot_on_file && (
        <Indicator
          label="SOT on file"
          explanation="We have an SOT document on file for this dealer covering the current tax period. This does not guarantee acceptance of your transfer."
          className="bg-primary text-white"
        >
          <svg aria-hidden="true" width="21" height="12" viewBox="0 0 21 12" className="inline">
            <rect x="1" y="3" width="17" height="6" rx="1.5" fill="currentColor" />
            <path d="M4 3v6m12-6v6" className="stroke-primary" strokeWidth="1" />
            <path d="M18 5h2v2h-2" fill="currentColor" />
          </svg>
        </Indicator>
      )}
    </div>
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
