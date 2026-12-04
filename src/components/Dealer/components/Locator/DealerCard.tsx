import { useRef, useEffect } from 'react';
import formatPhoneNumber from '../../PhoneNumberFormatter';
import Fees from './Fees';
import Schedules from './Schedules';
import './assets/styles.scss';
import { DealerCardProps } from './types';
import { handleSelect } from '../LocatorMap/utils';
import { NfaBadges, NfaTransferNotice } from './NfaDealerDetails';

export default function DealerCard(props: DealerCardProps): JSX.Element {
  const { dealer, index, handleActiveDealer, setActiveDealer, selectDealer, appendFflToCompanyName, nfaCart } = props;
  let isActive = dealer === setActiveDealer;
  const requiresConfirmation = nfaCart && dealer.nfa?.accepts_transfers === null;
  const selectionDisabled = appendFflToCompanyName === undefined ||
    (nfaCart && (!dealer.nfa || dealer.nfa.accepts_transfers === false));
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isActive && cardRef.current) {
      cardRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [isActive]);

  const formattedDealerPhoneNumber = formatPhoneNumber({ phoneNumber: dealer.phone_number });

  return (
    <div
      ref={cardRef}
      onClick={() => handleActiveDealer(dealer)}
      className={`dealer-card scroll-mt-[120px] snap-center relative bg-white overflow-hidden m-6 border rounded-md transition-all duration-700 cursor-pointer hover:shadow-lg ${isActive?`active shadow-lg`:'shadow-sm'}`}
    >
      <div className={`absolute w-12 px-4 py-1 rounded-br-md mt-0 r-0 font-bold text-center text-lg text-white ${dealer.preferred?'bg-secondary':'bg-primary'}`}>{index + 1}</div>
      <div className='py-4 pl-16 pr-10'>
        <div className="locator-modal-dealer-content">
          <div className="flex justify-between items-center">
            <span className="font-semibold">{dealer.business_name}</span>
          </div>
          <div className="text-gray-500 mt-1">{`${dealer.premise_street}, ${dealer.premise_city}, ${dealer.premise_state} ${dealer.premise_zip}`}</div>
          <a href={`tel:${dealer.phone_number}`} className="text-blue-500 mt-1">{formattedDealerPhoneNumber}</a>
          <Fees fees={dealer.fees} showNfaFeeNote={isActive && Boolean(dealer.nfa)} />
          <Schedules schedules={dealer.schedules} />
          <div className={dealer.nfa ? 'dealer-tags' : 'mt-1'}>
            {dealer.preferred &&
              <span className="tag preferred">Preferred Dealer</span>
            }
            {dealer.labels.some(label => label === "top_choice") &&
              <span className="tag top-choice">Top Choice</span>
            }
            {dealer.labels.some(label => label === "popular") &&
              <span className="tag popular">Popular</span>
            }
            {dealer.labels.some(label => label === "recent_activity") &&
              <span className="tag recent">Recent Activity</span>
            }
            {dealer.labels.some(label => label === "residential") &&
              <span className="tag residential">Residential Address</span>
            }
            {dealer.uuid &&
              <span className="tag cert-on-file" role="img" aria-label="FFL certificate on file" title="FFL certificate on file">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <path d="M9 15l2 2 4-4"></path>
                </svg>
              </span>
            }
            <NfaBadges nfa={dealer.nfa} />
          </div>
          {isActive &&
            <>
              <NfaTransferNotice nfa={dealer.nfa} nfaCart={nfaCart} />
              <div className='min-h-12 flex items-center justify-center mt-1'>
              <button
                type="button"
                disabled={selectionDisabled}
                className={`relative px-4 py-2 rounded block w-full disabled:opacity-50 ${dealer.preferred ? 'bg-secondary' : 'bg-primary hover:bg-hover'}`}
                onClick={(e) => { e.stopPropagation(); handleSelect(dealer, selectDealer, { appendFflToCompanyName, nfaCart }); }}>
                <span className={`absolute inset-0 rounded ${dealer.preferred ? 'bg-secondary' : 'bg-primary hover:bg-hover'}`}></span>
                <span className="relative font-bold text-white">{requiresConfirmation ? 'Select — I’ve confirmed' : 'SELECT'}</span>
              </button>
              </div>
            </>
          }
        </div>
      </div>
    </div>
  )
}
