import { act, fireEvent, render, screen } from '@testing-library/react';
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

const getSettings = (setting: unknown) => ({
  ok: true,
  json: async () => ({ append_ffl_to_company_name: setting }),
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

async function showDealer(loadSettings: (signal?: AbortSignal) => Promise<Response>) {
  global.fetch = jest.fn((input: Parameters<typeof fetch>[0], init?: RequestInit) =>
    String(input).includes('/dealers?')
      ? Promise.resolve({ ok: true, json: async () => ({ dealers: [dealer] }) } as Response)
      : loadSettings(init?.signal ?? undefined),
  );
  const selectDealer = jest.fn();
  render(<Locator {...{ selectDealer, storeHash: 'store', googleMapsApiKey: 'key', showLocator: true, handleCancel: null }} />);

  fireEvent.change(screen.getByPlaceholderText('zip code, city, or FFL'), { target: { value: '80001' } });
  fireEvent.click(screen.getByRole('button', { name: 'search' }));
  fireEvent.click(await screen.findByText('Example Dealer'));
  return { selectDealer, buttons: screen.getAllByRole('button', { name: 'SELECT' }) };
}

it('allows searching but blocks selection until the append setting loads', async () => {
  let resolveSettings!: (settings: Response) => void;
  const pendingSettings = new Promise<Response>((resolve) => { resolveSettings = resolve; });
  const { selectDealer, buttons } = await showDealer(() => pendingSettings);

  expect(buttons).toHaveLength(2);
  buttons.forEach((button) => {
    expect(button).toBeDisabled();
    fireEvent.click(button);
  });
  expect(selectDealer).not.toHaveBeenCalled();

  await act(async () => { resolveSettings(getSettings(true)); });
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
