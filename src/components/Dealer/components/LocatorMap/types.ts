export interface LocatorMapProps {
  apiKey: string;
  dealers: any[];
  selectDealer: (dealer: any) => void;
  setActiveDealer: (dealer: any) => void;
  showMap: boolean;
  activeDealer: any;
  appendFflToCompanyName?: boolean;
  nfaCart?: boolean;
}

export interface MarkersProps {
  dealers: any[];
  state: any;
  setState: any;
  selectDealer: any;
  prevDealersRef: any;
  setActiveDealer: any;
  showMap: any;
  activeDealer: any;
  appendFflToCompanyName?: boolean;
  nfaCart?: boolean;
}

export interface DealerProps {
  lat: number;
  lng: number;
  preferred: boolean;
  business_name: string;
  shipping_recipient_first_name?: string;
  shipping_recipient_last_name?: string;
  shipping_company_name?: string;
  premise_street: string;
  phone_number: string;
  phone_number_formatted: string;
}
