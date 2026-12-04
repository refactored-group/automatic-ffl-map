import React from 'react';
import DealerCard from './DealerCard';
import { DealerListProps } from './types';

const DealerList: React.FC<DealerListProps> = ({ dealersRef, dealers, loading, searched, currentLocation, activeDealer, handleActiveDealer, selectDealer, appendFflToCompanyName, nfaCart, includeUnknownNfa, searchFailed }) => {
  const emptyMessage = nfaCart
    ? includeUnknownNfa
      ? 'No dealers found nearby. Try a larger search area or contact the store.'
      : 'No SOT-labeled dealers found in this search area.'
    : `No dealers found for "${currentLocation}"`;

  return (
    <div ref={dealersRef} className="scrollbar flex-1 overflow-y-auto snap-y locator-modal-content mb-12 lg:mb-0">
      {!loading && dealers.map((dealer, index) => (
        <DealerCard
          key={`${dealer}${index}`}
          dealer={dealer}
          index={index}
          setActiveDealer={activeDealer}
          handleActiveDealer={handleActiveDealer}
          selectDealer={selectDealer}
          appendFflToCompanyName={appendFflToCompanyName}
          nfaCart={nfaCart}
        />
      ))}
      {searchFailed && !loading && (
        <p role="alert" className="p-4 text-center text-sm">
          Dealer search could not load. Try the search again or contact the store.
        </p>
      )}
      {searched && !loading && !searchFailed && (
        <div className="text-center mb-4">
          <h4 className="text-sm text-gray-500">
            {dealers.length === 0 ? emptyMessage : `${dealers.length} results found for "${currentLocation}"`}
          </h4>
        </div>
      )}
      <div className="mx-6 my-4 text-center">
        <a
          href="https://www.automaticffl.com/contact/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block rounded border border-gray-300 bg-white px-3 py-2 text-sm text-primary"
        >
          Report an issue
        </a>
      </div>
      {loading && (
        <div className="flex justify-center items-center">
          <img src="icons/loading.svg" alt="loading" className="w-10 h-10" />
        </div>
      )}
    </div>
  );
};

export default DealerList;
