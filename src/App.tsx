import './App.css';
import Locator from './components/Dealer/Locator';

const App = () => {
  const handleCancel = () => {
    if (window.parent) {
      window.parent.postMessage({ type: 'closeModal', value: true}, '*');
    }
  };

  const selectDealer = (dealer: any) => {
    if (window.parent) {
        window.parent.postMessage({ type: 'dealerUpdate', value: dealer}, '*');
    }
  };

  const urlParams = new URLSearchParams(window.location.search);
  const storeHash = urlParams.get('store_hash');
  const googleMapsApiKey = urlParams.get('maps_api_key') || process.env.REACT_APP_GOOGLE_MAPS_KEY || '';
  const platform = urlParams.get('platform');

  const validPlatforms = ['BigCommerce', 'WooCommerce', 'Shopify', 'Magento'];
  if (!storeHash || !platform || !validPlatforms.includes(platform)) {
    return <p>Unable to load the Automatic FFL Dealers. Please review your settings or contact support.</p>
  }

  if (!googleMapsApiKey) {
    return <p>The Google Maps API is missing. Please check your integration settings or ensure the API is properly configured.</p>
  }

  const initialAnnouncement = platform === 'BigCommerce'
    ? new URLSearchParams(window.location.hash.slice(1)).get('announcement') ?? undefined
    : undefined;

  return (
    <Locator
      showLocator={true}
      storeHash={storeHash}
      googleMapsApiKey={googleMapsApiKey}
      nfaCart={urlParams.get('ffl_type') === 'nfa'}
      initialAnnouncement={initialAnnouncement}
      handleCancel={platform === 'BigCommerce' ? null : handleCancel}
      selectDealer={selectDealer}
    />
  );
};

export default App;
