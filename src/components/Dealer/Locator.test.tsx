import { act, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Locator from './Locator';

jest.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }: { children: React.ReactNode }) => children,
  Map: ({ children }: { children: React.ReactNode }) => children,
  InfoWindow: ({ children }: { children: React.ReactNode }) => children,
  Marker: () => null,
  useMap: () => null,
}));

const dealer = {
  id: 123,
  business_name: 'Example Dealer',
  fees: [],
  labels: [],
  license: '6-04-123-01-5F-03791',
  phone_number: '5555550100',
  schedules: [],
};

const getSettings = (setting: unknown, announcement: string | null = null) => ({
  ok: true,
  json: async () => ({ append_ffl_to_company_name: setting, announcement }),
}) as Response;

const originalFetch = global.fetch;
const originalScrollIntoView = Element.prototype.scrollIntoView;

beforeEach(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

async function searchForDealer(
  loadSettings: (signal?: AbortSignal) => Promise<Response>,
  options: { preferred?: boolean; uuid?: string; labels?: string[]; nfaCart?: boolean; initialAnnouncement?: string; nfa?: { accepts_transfers: boolean | null; sot_on_file: boolean; notes: string | null }; fees?: { name: string; amount: string }[] } = {},
) {
  const { nfaCart, initialAnnouncement, ...dealerDetails } = options;
  global.fetch = jest.fn((input: Parameters<typeof fetch>[0], init?: RequestInit) =>
    String(input).includes('/dealers?')
      ? Promise.resolve({
        ok: true,
        json: async () => ({
          dealers: dealerDetails.nfa?.accepts_transfers === null &&
            !String(input).includes('include_unknown_nfa=true') ? [] : [{ ...dealer, ...dealerDetails }],
        }),
      } as Response)
      : String(input).endsWith('/select')
        ? Promise.resolve({ ok: true, json: async () => ({ success: true }) } as Response)
        : loadSettings(init?.signal ?? undefined),
  );
  const selectDealer = jest.fn();
  render(<Locator {...{ selectDealer, storeHash: 'store', googleMapsApiKey: 'key', showLocator: true, handleCancel: null, nfaCart, initialAnnouncement }} />);

  if (dealerDetails.nfa?.accepts_transfers === null) {
    fireEvent.click(screen.getByRole('switch', { name: 'Include non-SOT dealers' }));
  }
  fireEvent.change(screen.getByPlaceholderText('zip code, city, or FFL'), { target: { value: '80001' } });
  fireEvent.click(screen.getByRole('button', { name: 'search' }));
  return { selectDealer, dealerName: await screen.findByText('Example Dealer') };
}

async function showDealer(loadSettings: (signal?: AbortSignal) => Promise<Response>) {
  const { selectDealer, dealerName } = await searchForDealer(loadSettings);
  fireEvent.click(dealerName);
  return { selectDealer, buttons: screen.getAllByRole('button', { name: 'SELECT' }) };
}

it.each(['Initial announcement', ''])('uses the launch announcement while the settings load (%s)', async initialAnnouncement => {
  let resolveSettings!: (settings: Response) => void;
  const pendingSettings = new Promise<Response>(resolve => { resolveSettings = resolve; });
  const { dealerName } = await searchForDealer(() => pendingSettings, { initialAnnouncement });
  const readBanner = () => screen.queryByText('Initial announcement')?.textContent ?? '';

  expect(readBanner()).toBe(initialAnnouncement);
  fireEvent.click(dealerName);
  expect(screen.getAllByRole('button', { name: 'SELECT' })[0]).toBeDisabled();

  await act(async () => { resolveSettings(getSettings(false, 'Late announcement')); });
  expect(readBanner()).toBe(initialAnnouncement);
  expect(screen.queryByText('Late announcement')).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'SELECT' })[0]).toBeEnabled();
});

it('opens the NFA map without a settings message flashing below the search field', async () => {
  let resolveSettings!: (settings: Response) => void;
  global.fetch = jest.fn(() => new Promise<Response>(resolve => { resolveSettings = resolve; }));
  render(<Locator storeHash="store" googleMapsApiKey="key" showLocator nfaCart handleCancel={null} selectDealer={jest.fn()} />);

  expect(screen.getByRole('button', { name: 'search' })).toBeVisible();
  expect(screen.queryByText('Loading dealer settings…')).not.toBeInTheDocument();
  await act(async () => { resolveSettings(getSettings(false)); });
});

it('allows searching but blocks selection until the append setting loads', async () => {
  let resolveSettings!: (settings: Response) => void;
  const pendingSettings = new Promise<Response>((resolve) => { resolveSettings = resolve; });
  const { selectDealer, buttons } = await showDealer(() => pendingSettings);

  expect(screen.getByText('Loading dealer settings…')).toBeVisible();
  expect(buttons).toHaveLength(2);
  buttons.forEach((button) => {
    expect(button).toBeDisabled();
    fireEvent.click(button);
  });
  expect(selectDealer).not.toHaveBeenCalled();

  await act(async () => { resolveSettings(getSettings(true)); });
  expect(screen.queryByText('Loading dealer settings…')).not.toBeInTheDocument();
  buttons.forEach((button) => fireEvent.click(button));
  expect(selectDealer).toHaveBeenCalledTimes(2);
  expect(selectDealer).toHaveBeenCalledWith(expect.objectContaining({
    company: `Example Dealer - ${dealer.license}`,
    fflID: dealer.license,
  }));
});

it.each(['failed response', 'invalid setting'])('retries after %s and respects explicit false', async (failure) => {
  const badSettings = failure === 'failed response'
    ? { ...getSettings(true), ok: false, status: 503 } as Response
    : getSettings('false');
  const loadSettings = jest.fn().mockResolvedValueOnce(badSettings).mockResolvedValueOnce(getSettings(false));
  const { selectDealer, buttons } = await showDealer(loadSettings);

  buttons.forEach((button) => expect(button).toBeDisabled());
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })); });
  fireEvent.click(buttons[0]);
  expect(selectDealer).toHaveBeenCalledWith(expect.objectContaining({
    company: 'Example Dealer',
    fflID: dealer.license,
  }));
});

it('lets shoppers retry a store settings request that stalls', async () => {
  jest.useFakeTimers();
  try {
    let requestStartedAt = 0;
    const loadSettings = jest.fn()
      .mockImplementationOnce((signal?: AbortSignal) => new Promise<Response>((_, reject) => {
        requestStartedAt = Date.now();
        signal?.addEventListener('abort', () => reject(new Error('Timed out')));
      }))
      .mockResolvedValueOnce(getSettings(true));
    const { selectDealer, buttons } = await showDealer(loadSettings);

    expect(buttons[0]).toBeDisabled();
    const elapsed = Date.now() - requestStartedAt;
    await act(async () => { jest.advanceTimersByTime(4_999 - elapsed); });
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    await act(async () => { jest.advanceTimersByTime(1); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })); });

    fireEvent.click(buttons[0]);
    expect(selectDealer).toHaveBeenCalledWith(expect.objectContaining({
      company: `Example Dealer - ${dealer.license}`,
    }));
  } finally {
    jest.useRealTimers();
  }
});

it('offers the same unknown-dealer confirmation on the card and marker without a current SOT', async () => {
  const { selectDealer, dealerName } = await searchForDealer(
    async () => getSettings(false),
    { nfaCart: true, nfa: { accepts_transfers: null, sot_on_file: false, notes: null } },
  );

  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('ffl_type=nfa'), expect.anything());
  expect(screen.queryByRole('button', { name: 'SOT' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'SOT on file' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Only select them if/)).not.toBeInTheDocument();

  fireEvent.click(dealerName);
  expect(screen.getAllByText(/Only select them if/)).toHaveLength(2);
  const actions = screen.getAllByRole('button', { name: 'Select — I’ve confirmed' });
  expect(actions).toHaveLength(2);
  fireEvent.click(actions[0]);
  await waitFor(() =>
    expect(selectDealer).toHaveBeenCalledWith(expect.objectContaining({
      fflType: 'nfa',
      nfaAcceptanceConfirmed: true,
    })),
  );
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/dealers/123/select'),
    expect.objectContaining({
      body: JSON.stringify({
        ffl_type: 'nfa', license: dealer.license, acceptance_confirmed: true,
      }),
    }),
  );
});

it('refreshes the last submitted NFA search and discards results from an older filter mode', async () => {
  const unknown = { ...dealer, nfa: { accepts_transfers: null, sot_on_file: false, notes: null } };
  const answer = (dealers: object[]) => ({ ok: true, json: async () => ({ dealers }) }) as Response;
  let finishOldSearch!: (response: Response) => void;
  const oldSearch = new Promise<Response>(resolve => { finishOldSearch = resolve; });
  const results = jest.fn()
    .mockResolvedValueOnce(answer([]))
    .mockReturnValueOnce(oldSearch)
    .mockResolvedValueOnce(answer([]))
    .mockResolvedValueOnce(answer([unknown]))
    .mockResolvedValueOnce(answer([]));
  global.fetch = jest.fn(input => String(input).includes('/dealers?')
    ? results(String(input))
    : Promise.resolve(getSettings(false)));
  render(<Locator selectDealer={jest.fn()} storeHash="store" googleMapsApiKey="key" showLocator handleCancel={null} nfaCart />);

  const control = screen.getByRole('switch', { name: 'Include non-SOT dealers' });
  expect(control).not.toBeChecked();
  const location = screen.getByPlaceholderText('zip code, city, or FFL');
  fireEvent.change(location, { target: { value: '80001' } });
  fireEvent.click(screen.getByRole('button', { name: 'search' }));
  const emptyMessage = 'No SOT-labeled dealers found in this search area.';
  expect(await screen.findByText(emptyMessage)).toBeInTheDocument();
  expect(results.mock.calls[0][0]).not.toContain('include_unknown_nfa');

  fireEvent.change(location, { target: { value: '80002' } });
  act(() => {
    control.focus();
    userEvent.keyboard(' ');
  });
  expect(control).toBeChecked();
  expect(results.mock.calls[1][0]).toContain('location=80001');
  expect(results.mock.calls[1][0]).toContain('include_unknown_nfa=true');
  fireEvent.click(control);
  expect(await screen.findByText(emptyMessage)).toBeInTheDocument();
  await act(async () => { finishOldSearch(answer([unknown])); });
  expect(screen.queryByText(dealer.business_name)).not.toBeInTheDocument();

  fireEvent.click(control);
  fireEvent.click(await screen.findByText(dealer.business_name));
  expect(screen.getAllByText(/Only select them if/)).toHaveLength(2);
  fireEvent.click(control);
  expect(await screen.findByText(emptyMessage)).toBeInTheDocument();
  expect(screen.queryByText(/Only select them if/)).not.toBeInTheDocument();
});

it('keeps the map open when the server rejects a stale NFA dealer', async () => {
  const { selectDealer, dealerName } = await searchForDealer(
    async () => getSettings(false),
    { nfaCart: true, nfa: { accepts_transfers: true, sot_on_file: false, notes: null } },
  );

  const sotBadge = screen.getByRole('button', { name: 'SOT', exact: true });
  expect(sotBadge).toHaveClass('tag', 'sot-label');
  expect(sotBadge).toHaveAccessibleDescription(
    'This dealer is listed as accepting transfers of NFA items, such as silencers.',
  );
  expect(screen.queryByRole('button', { name: 'SOT on file' })).not.toBeInTheDocument();
  (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 422 });
  fireEvent.click(dealerName);
  fireEvent.click(screen.getAllByRole('button', { name: 'SELECT' })[0]);
  expect(await screen.findByRole('alert')).toHaveTextContent('Search again or choose another dealer');
  expect(selectDealer).not.toHaveBeenCalled();
});

describe.each(['ordinary', 'NFA'])('dealer popularity badges for %s carts', cart => {
  it.each([
    ['top_choice', 'Top Choice', 'top-choice', 'Top 25% FFL'],
    ['popular', 'Popular', 'popular', 'Top 50% FFL'],
    ['recent_activity', 'Recent Activity', 'recent', 'Selected for a transfer in the past 3 months'],
  ])('explains %s without activating the dealer', async (label, name, style, explanation) => {
    const nfaCart = cart === 'NFA';
    const { dealerName, selectDealer } = await searchForDealer(async () => getSettings(false), {
      labels: [label],
      nfaCart,
      nfa: nfaCart ? { accepts_transfers: true, sot_on_file: false, notes: null } : undefined,
    });
    const card = dealerName.closest('.dealer-card')!;
    const badge = screen.getByRole('button', { name });
    expect(card.querySelector('.dealer-tags')).toContainElement(badge);
    expect(badge).toHaveClass('tag', style);
    expect(badge).toHaveAccessibleDescription(explanation);

    const hover = createEvent.pointerOver(badge);
    Object.defineProperty(hover, 'pointerType', { value: 'mouse' });
    fireEvent(badge, hover);
    expect(screen.getByRole('tooltip')).toHaveTextContent(explanation);
    fireEvent.keyDown(badge, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    act(() => card.querySelector('a')!.focus());
    // jsdom does not track input modality for :focus-visible.
    const matches = badge.matches.bind(badge);
    const keyboardFocus = jest.spyOn(badge, 'matches').mockImplementation(
      selector => selector === ':focus-visible' || matches(selector),
    );
    act(() => userEvent.tab());
    keyboardFocus.mockRestore();
    expect(badge).toHaveFocus();
    expect(screen.getByRole('tooltip')).toHaveTextContent(explanation);
    fireEvent.keyDown(badge, { key: 'Escape' });

    fireEvent.click(badge);
    expect(screen.getByRole('tooltip')).toHaveTextContent(explanation);
    expect(card).not.toContainElement(screen.getByRole('tooltip'));
    fireEvent.pointerDown(dealerName);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(card).not.toHaveClass('active');
    expect(selectDealer).not.toHaveBeenCalled();
  });
});

it.each([true, false])('groups the SOT on file badge with other tags while respecting merchant preference %s', async preferred => {
  const { dealerName } = await searchForDealer(async () => getSettings(false, 'Sandbox map preview'), {
    preferred,
    uuid: 'ffl-document',
    labels: ['top_choice', 'residential'],
    nfaCart: true,
    nfa: { accepts_transfers: true, sot_on_file: true, notes: null },
  });
  const card = dealerName.closest('.dealer-card')!;
  const row = card.querySelector('.dealer-tags')!;
  const documentBadge = screen.getByRole('button', { name: 'SOT on file' });
  const fflBadge = screen.getByRole('button', { name: 'FFL certificate on file' });
  expect(row).toContainElement(documentBadge);
  expect(row).toContainElement(fflBadge);
  expect(fflBadge).toHaveAccessibleDescription('This dealer’s FFL certificate is on file.');
  expect(row).toHaveTextContent('Top Choice');
  expect(row).toHaveTextContent('Residential Address');
  expect(Boolean(row.querySelector('.preferred'))).toBe(preferred);
  expect(screen.getByText('Sandbox map preview')).toBeVisible();
  const logoLink = screen.getByRole('link', { name: /Automatic FFL website/ });
  expect(logoLink).toHaveAttribute('href', 'https://www.automaticffl.com/');
  expect(logoLink).toHaveAttribute('target', '_blank');
  expect(screen.queryByRole('link', { name: 'Report an issue' })).not.toBeInTheDocument();

  fireEvent.click(documentBadge);
  expect(screen.getByRole('tooltip')).toHaveTextContent(
    'This dealer’s SOT document is on file.',
  );
  expect(card).not.toContainElement(screen.getByRole('tooltip'));
  fireEvent.pointerDown(dealerName);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

  fireEvent.click(fflBadge);
  expect(screen.getByRole('tooltip')).toHaveTextContent('This dealer’s FFL certificate is on file.');
  expect(screen.queryByRole('button', { name: 'SELECT' })).not.toBeInTheDocument();
  fireEvent.keyDown(fflBadge, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('keeps the SOT on file badge in the list and shows the fee note in both opened details', async () => {
  const { dealerName, selectDealer } = await searchForDealer(
    async () => getSettings(false),
    {
      nfaCart: true,
      nfa: { accepts_transfers: true, sot_on_file: true, notes: null },
      fees: [{ name: 'NFA transfer fee', amount: '$50 per item' }],
    },
  );

  expect(screen.queryByRole('button', { name: 'SOT', exact: true })).not.toBeInTheDocument();
  const documentBadge = screen.getByRole('button', { name: 'SOT on file' });
  expect(documentBadge).toHaveClass('tag', 'sot-label');
  expect(documentBadge).toHaveTextContent(/^SOT on file$/);
  expect(documentBadge.querySelector('svg')).not.toBeInTheDocument();
  fireEvent.click(documentBadge);
  expect(documentBadge).toHaveAccessibleDescription(
    'This dealer’s SOT document is on file.',
  );
  expect(screen.queryByRole('button', { name: 'SELECT' })).not.toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

  expect(screen.getByText('NFA transfer fee: $50 per item')).toBeInTheDocument();
  expect(screen.queryByText(/Reported fees may be outdated/)).not.toBeInTheDocument();
  fireEvent.click(dealerName);
  expect(screen.getAllByRole('button', { name: 'SOT on file' })).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'SOT', exact: true })).not.toBeInTheDocument();
  expect(screen.getAllByText(/Reported fees may be outdated/)).toHaveLength(2);
  expect(screen.queryByText(/Only select them if/)).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'SELECT' })[0]);
  await waitFor(() =>
    expect(selectDealer).toHaveBeenCalledWith(expect.objectContaining({
      fflType: 'nfa',
      nfaAcceptanceConfirmed: false,
    })),
  );
});
