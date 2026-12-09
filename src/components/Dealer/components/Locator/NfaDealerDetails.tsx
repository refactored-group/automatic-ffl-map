import { DealerBadge } from './DealerBadge';
import { NfaDealerDetails as NfaDetails } from './types';

export function NfaBadge({ nfa }: { nfa?: NfaDetails }) {
  if (!nfa?.accepts_transfers && !nfa?.sot_on_file) return null;

  if (nfa.sot_on_file) {
    return (
      <DealerBadge
        className="sot-label"
        label="SOT on file"
        explanation="This dealer’s SOT document is on file."
      />
    );
  }

  return (
    <DealerBadge
      className="sot-label"
      label="SOT"
      explanation="This dealer is listed as accepting transfers of NFA items, such as silencers."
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
