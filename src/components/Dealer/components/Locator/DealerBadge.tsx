import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface DealerBadgeProps {
  label: string;
  explanation: string;
  className: string;
  children?: ReactNode;
}

export function DealerBadge({ label, explanation, className, children }: DealerBadgeProps) {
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
      className="inline-flex align-middle"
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
        {children ?? label}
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

export function FflCertificateBadge() {
  return (
    <DealerBadge
      className="cert-on-file"
      label="FFL certificate on file"
      explanation="This dealer’s FFL certificate is on file."
    >
      <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <path d="M9 15l2 2 4-4" />
      </svg>
    </DealerBadge>
  );
}
