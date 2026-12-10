// @ts-nocheck
import React from 'react';
import Header from './components/Header/Header';
import DealerList from './components/Locator/DealerList';
import DealerMap from './components/Locator/DealerMap';
import Search from './components/Search/Search';
import './assets/styles.scss';
// import dealers from './dealer.json'; //enable this line to use mock data

interface LocatorProps {
  storeHash: any;
  showLocator: any;
  handleCancel: any;
  selectDealer: any;
  googleMapsApiKey: any;
  nfaCart?: boolean;
  initialAnnouncement?: string;
}

interface LocatorState {
  dealers: any;
  location: any;
  radius: any;
  miles: any;
  announcement: string;
  includeUnknownNfa: boolean;
}

export default class Locator extends React.PureComponent<LocatorProps, LocatorState> {

  constructor(props: any) {
    super(props);

    this.state = {
      dealers: [],
      // dealers: dealers.dealers, //enable this line to use mock data
      searched: false,
      loading: false,
      location: "",
      currentLocation: "",
      radius: 5,
      miles: [5, 10, 30, 75],
      announcement: "",
      activeDealer: null,
      showMap: false,
      dealersHeight: 0,
      appendFflToCompanyName: undefined,
      settingsFailed: false,
      searchFailed: false,
      nfaSelectionFailed: false,
      includeUnknownNfa: false,
    };

    this.dealersRef = React.createRef();

    this.handleSearch = this.handleSearch.bind(this);
    this.onChangeLocation = this.onChangeLocation.bind(this);
    this.onChangeRadius = this.onChangeRadius.bind(this);
    this.onHandleKeypress = this.onHandleKeypress.bind(this);
    this.handleActiveDealer = this.handleActiveDealer.bind(this);
  }

  handleSearch(): void {
    const { location, radius } = this.state;

    if (location && radius) {
      this.lastSearch = { location, radius: String(radius) };
      void this.searchDealers(this.lastSearch);
    }
  }

  private lastSearch: { location: string; radius: string } | null = null;
  private searchSequence = 0;

  private changeNfaFilter = (event: React.ChangeEvent<HTMLInputElement>) => {
    this.setState({ includeUnknownNfa: event.currentTarget.checked }, () => {
      if (this.lastSearch) void this.searchDealers(this.lastSearch);
    });
  };

  private searchDealers = async ({ location, radius }: { location: string; radius: string }) => {
    const sequence = ++this.searchSequence;
    const isCurrent = () => this.mounted && sequence === this.searchSequence;

    this.setState({
      loading: true,
      searchFailed: false,
      nfaSelectionFailed: false,
      currentLocation: location,
      activeDealer: null,
      dealers: [],
    });

    const query = new URLSearchParams({ location, radius });
    if (this.props.nfaCart) {
      query.set('ffl_type', 'nfa');
      if (this.state.includeUnknownNfa) query.set('include_unknown_nfa', 'true');
    }

    try {
      const response = await fetch(
        `${process.env.REACT_APP_HOST}/store-front/api/${this.props.storeHash}/dealers?${query}`,
        { method: 'GET', headers: { 'Content-Type': 'application/json' } },
      );
      if (!response.ok) throw new Error('Dealer search failed');
      const { dealers } = await response.json();
      if (isCurrent()) this.setState({ dealers, searched: true, loading: false });
    } catch {
      if (isCurrent()) this.setState({ searchFailed: true, searched: true, loading: false });
    }
  };

  handleActiveDealer(dealer): void {
    this.setState({ activeDealer: dealer, showMap: true });
  }

  onChangeLocation(event: any): void {
    this.setState({ location: event.target.value });
  }

  onChangeRadius(event: any): void {
    this.setState({radius: event.target.value});
  }

  onHandleKeypress(event: any): void {
    if (event.charCode === 13) {
      this.handleSearch();
    }
  }

  componentDidMount() {
    this.mounted = true;
    this.handleSearch();
    void this.loadSettings();
    this.updateDealersHeight();
    window.addEventListener("resize", this.updateDealersHeight);
  }

  componentWillUnmount() {
    this.mounted = false;
    window.removeEventListener("resize", this.updateDealersHeight);
  }

  private mounted = false;
  private nfaSelectionInFlight = false;

  private selectDealer = async (dealer) => {
    if (!this.props.nfaCart) {
      this.props.selectDealer(dealer);
      return;
    }

    if (this.nfaSelectionInFlight) return;
    this.nfaSelectionInFlight = true;
    this.setState({ nfaSelectionFailed: false });

    try {
      const response = await fetch(
        `${process.env.REACT_APP_HOST}/store-front/api/${this.props.storeHash}/dealers/${dealer.id}/select`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ffl_type: 'nfa',
            license: dealer.fflID,
            acceptance_confirmed: dealer.nfaAcceptanceConfirmed,
          }),
        },
      );
      const result = response.ok ? await response.json() : null;

      if (result?.success !== true) throw new Error('Dealer selection could not be validated');
      if (this.mounted) this.props.selectDealer(dealer);
    } catch {
      if (this.mounted) this.setState({ nfaSelectionFailed: true });
    } finally {
      this.nfaSelectionInFlight = false;
    }
  };

  private loadSettings = async () => {
    this.setState({ settingsFailed: false });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5_000);

    try {
      const response = await fetch(`${process.env.REACT_APP_HOST}/store-front/api/stores/${this.props.storeHash}`, {
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      });
      const settings = response.ok ? await response.json() : undefined;

      if (typeof settings?.append_ffl_to_company_name !== 'boolean') {
        throw new Error('Dealer settings are unavailable');
      }

      if (this.mounted) {
        this.setState({
          announcement: settings.announcement || '',
          appendFflToCompanyName: settings.append_ffl_to_company_name,
        }, this.updateDealersHeight);
      }
    } catch {
      if (this.mounted) {
        this.setState({ settingsFailed: true });
      }
    } finally {
      clearTimeout(timeout);
    }
  };

  updateDealersHeight = () => {
    if (this.dealersRef?.current) {
      this.setState({ dealersHeight: this.dealersRef.current.clientHeight });
    }
  };

  render() {
    const { handleCancel, nfaCart, initialAnnouncement } = this.props;
    const announcement = initialAnnouncement ?? this.state.announcement;
    return (
      <div className="flex flex-col h-screen">
        {announcement && (
          <div className="bg-secondary text-white text-center text-sm font-semibold py-2.5 px-4">
            {announcement}
          </div>
        )}
        <div className={`flex flex-1 bg-custom-gray relative overflow-hidden ${this.props.showLocator?'show-locator':''}`}>
          <div className="w-full lg:w-1/3 flex flex-col">
            <div>
              <Header handleCancel={ handleCancel } />
              <Search location={this.state.location} miles={this.state.miles} onChangeLocation={this.onChangeLocation} onHandleKeypress={this.onHandleKeypress} onChangeRadius={this.onChangeRadius} handleSearch={this.handleSearch}/>
              {nfaCart && (
                <label className="mx-6 flex min-h-[44px] cursor-pointer items-center justify-between gap-3 border-b border-gray-200 pb-2 text-sm font-medium text-gray-700">
                  <span>Include non-SOT dealers</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={this.state.includeUnknownNfa}
                    onChange={this.changeNfaFilter}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="relative h-6 w-10 shrink-0 rounded-full bg-gray-500 after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white peer-checked:bg-primary peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2"
                  />
                </label>
              )}
              {this.state.settingsFailed ? (
                <div role="alert" className="px-4 pb-2 text-sm">
                  Dealer settings could not load.{' '}
                  <button type="button" className="underline" onClick={this.loadSettings}>Retry</button>
                </div>
              ) : this.state.dealers.length > 0 && this.state.appendFflToCompanyName === undefined && (
                <p role="status" className="px-4 pb-2 text-sm">Loading dealer settings…</p>
              )}
              {this.state.nfaSelectionFailed && (
                <p role="alert" className="px-4 pb-2 text-sm">
                  We couldn’t confirm this dealer is selectable. Search again or choose another dealer.
                </p>
              )}
            </div>
            <DealerList
              dealersRef={this.dealersRef}
              dealers={this.state.dealers}
              loading={this.state.loading}
              searched={this.state.searched}
              currentLocation={this.state.currentLocation}
              activeDealer={this.state.activeDealer}
              handleActiveDealer={this.handleActiveDealer}
              selectDealer={this.selectDealer}
              appendFflToCompanyName={this.state.appendFflToCompanyName}
              nfaCart={nfaCart}
              includeUnknownNfa={this.state.includeUnknownNfa}
              searchFailed={this.state.searchFailed}
            />
          </div>
          <DealerMap
            googleMapsApiKey={this.props.googleMapsApiKey}
            dealers={this.state.dealers}
            selectDealer={this.selectDealer}
            activeDealer={this.state.activeDealer}
            handleActiveDealer={this.handleActiveDealer}
            showMap={this.state.showMap}
            setShowMap={(show) => this.setState({ showMap: show })}
            dealersHeight={this.state.dealersHeight}
            loading={this.state.loading}
            nfaCart={nfaCart}
            appendFflToCompanyName={this.state.appendFflToCompanyName} />
        </div>
      </div>
    );
  }
}
