import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./components/Dealer/Locator', () => (props: any) => (
  <div data-testid="locator" data-announcement={props.initialAnnouncement}>
    {`${props.storeHash}:${props.googleMapsApiKey}`}
  </div>
));

const originalGoogleMapsApiKey = process.env.REACT_APP_GOOGLE_MAPS_KEY;

beforeEach(() => {
  window.history.pushState({}, '', '/');
  process.env.REACT_APP_GOOGLE_MAPS_KEY = '';
});

afterEach(() => {
  process.env.REACT_APP_GOOGLE_MAPS_KEY = originalGoogleMapsApiKey;
});

test('renders a configuration error when required iframe params are missing', () => {
  render(<App />);

  expect(screen.getByText(/Unable to load the Automatic FFL Dealers/i)).toBeInTheDocument();
});

test('allows Shopify iframe loads with the hosted map Google Maps key', () => {
  process.env.REACT_APP_GOOGLE_MAPS_KEY = 'hosted-map-key';
  window.history.pushState({}, '', '/?store_hash=store-1&platform=Shopify');

  render(<App />);

  expect(screen.getByTestId('locator')).toHaveTextContent('store-1:hosted-map-key');
});

test('keeps the legacy maps_api_key query override', () => {
  process.env.REACT_APP_GOOGLE_MAPS_KEY = 'hosted-map-key';
  window.history.pushState({}, '', '/?store_hash=store-1&platform=WooCommerce&maps_api_key=query-key');

  render(<App />);

  expect(screen.getByTestId('locator')).toHaveTextContent('store-1:query-key');
});

test('allows Magento iframe loads with the hosted map key', () => {
  process.env.REACT_APP_GOOGLE_MAPS_KEY = 'hosted-map-key';
  window.history.pushState({}, '', '/?store_hash=magento-store&platform=Magento');

  render(<App />);

  expect(screen.getByTestId('locator')).toHaveTextContent('magento-store:hosted-map-key');
  expect(screen.getByTestId('locator')).not.toHaveAttribute('data-announcement');
});

test.each(['Check hours & parking #2 — après 4 p.m.', ''])('reads the BigCommerce announcement fragment (%s)', announcement => {
  const fragment = new URLSearchParams({ announcement });
  window.history.pushState({}, '', `/?store_hash=store-1&platform=BigCommerce&maps_api_key=query-key#${fragment}`);

  render(<App />);

  expect(screen.getByTestId('locator')).toHaveAttribute('data-announcement', announcement);
});
