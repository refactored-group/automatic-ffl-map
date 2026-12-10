import { FeesProps } from './types';

export default function Fees(props: FeesProps): JSX.Element | null {
  const { fees = [], showNfaFeeNote } = props;

  if (!fees?.length) {
    return null;
  }

  return (
    <div className="mt-2">
      <p>Dealer Fees</p>
      <ul className="text-sm text-gray-500">
        {
          fees.map(function (fee: any, index: number) {
            return (<li key={index}>{`${fee.name}: ${fee.amount}`}</li>)
          })
        }
      </ul>
      {showNfaFeeNote && fees.some(fee => /^NFA\b/i.test(fee.name)) && (
        <p className="mt-1 text-xs text-gray-500">
          Reported fees may be outdated or inaccurate. Confirm the current fee with the dealer.
        </p>
      )}
    </div>
  );
}
