import { fakeServer } from '../test/render';
import { ApiError, apiRequest, errorMessage, serverStatus, ServerUnreachableError } from './client';

afterEach(async () => {
  fakeServer({ 'GET /api/health': { body: { status: 'ok' } } });
  await serverStatus.check();
});

describe('apiRequest', () => {
  it('sends JSON and returns what the server answers', async () => {
    const { requests } = fakeServer({ 'POST /api/deals': { status: 201, body: { id: 7 } } });
    await expect(
      apiRequest('/deals', { method: 'POST', body: { name: 'Pilot' } }),
    ).resolves.toEqual({ id: 7 });
    expect(requests).toMatchObject([
      { method: 'POST', path: '/api/deals', body: { name: 'Pilot' } },
    ]);
  });

  it('returns null for an empty answer', async () => {
    fakeServer({ 'DELETE /api/deals/7': { status: 204 } });
    await expect(apiRequest('/deals/7', { method: 'DELETE' })).resolves.toBeNull();
  });

  it("turns a refusal into an ApiError with the server's message and field errors", async () => {
    fakeServer({
      'POST /api/deals': {
        status: 422,
        body: { detail: 'Check the highlighted fields', errors: { name: 'Enter a name' } },
      },
    });
    const error = await apiRequest<never>('/deals', { method: 'POST', body: {} }).catch(
      (e: ApiError) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.message).toBe('Check the highlighted fields');
    expect(error.fieldErrors).toEqual({ name: 'Enter a name' });
  });

  it('uses a plain message when a refusal has none', async () => {
    fakeServer({ 'GET /api/deals': { status: 400, body: 'not json' } });
    const error = await apiRequest<never>('/deals').catch((e: ApiError) => e);
    expect(error.message).toBe('Something went wrong. Try again.');
  });

  it.each([
    ['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the proxy answers 500 with no body', async () => new Response(null, { status: 500 })],
    ['the proxy answers 502', async () => new Response('Bad gateway', { status: 502 })],
  ])('says the server is unreachable when %s', async (_, answer) => {
    vi.stubGlobal('fetch', vi.fn(answer));
    await expect(apiRequest('/deals')).rejects.toBeInstanceOf(ServerUnreachableError);
    expect(serverStatus.isReachable()).toBe(false);
  });

  it.each([
    ['503', 'the gateway answers 503 with HTML', 503, '<html>Service Unavailable</html>'],
    ['504', 'the gateway times out with no body', 504, ''],
    ['502', 'a 502 has JSON without a detail', 502, '{"error":"bad gateway"}'],
  ])('still shows the server banner when %s comes from %s', async (_, _how, status, text) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(text || null, { status })),
    );
    await expect(apiRequest('/copilot/turn')).rejects.toBeInstanceOf(ServerUnreachableError);
    expect(serverStatus.isReachable()).toBe(false);
  });

  it.each([502, 503])(
    "treats a %i with Accountable's own JSON detail as the server's answer",
    async (status) => {
      fakeServer({
        'POST /api/copilot/turn': {
          status,
          body: { detail: "The Copilot isn't answering right now. Try again." },
        },
      });
      const error = await apiRequest<never>('/copilot/turn', { method: 'POST', body: {} }).catch(
        (e: ApiError) => e,
      );
      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(status);
      expect(error.message).toBe("The Copilot isn't answering right now. Try again.");
      expect(serverStatus.isReachable()).toBe(true);
    },
  );

  it('lets a stopped request fail without marking the server unreachable', async () => {
    fakeServer({});
    const plumbing = vi.mocked(fetch);
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
        if (!String(input).endsWith('/copilot/turn')) return plumbing(input, init);
        return new Promise<Response>((_resolve, reject) => {
          const aborted = () => reject(new DOMException('Aborted', 'AbortError'));
          if (init.signal?.aborted) aborted();
          init.signal?.addEventListener('abort', aborted);
        });
      }),
    );
    const stop = new AbortController();
    const request = apiRequest('/copilot/turn', { method: 'POST', body: {}, signal: stop.signal });
    stop.abort();
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    expect(serverStatus.isReachable()).toBe(true);
  });
});

describe('serverStatus', () => {
  it('tells its listeners when the server comes back, until they stop listening', async () => {
    fakeServer({ 'GET /api/health': { status: 503 } });
    await serverStatus.check();
    const listener = vi.fn();
    const stop = serverStatus.subscribe(listener);
    fakeServer({ 'GET /api/health': { body: { status: 'ok' } } });
    await expect(serverStatus.check()).resolves.toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    await expect(serverStatus.check()).resolves.toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('errorMessage', () => {
  it('lists the field errors, or else the message', () => {
    expect(errorMessage(new ApiError(422, 'Check', { a: 'Enter a name', b: 'Choose one' }))).toBe(
      'Enter a name. Choose one',
    );
    expect(errorMessage(new ApiError(409, 'The deal has changed'))).toBe('The deal has changed');
    expect(errorMessage(new Error('Offline'))).toBe('Offline');
    expect(errorMessage('huh')).toBe('Something went wrong. Try again.');
  });
});
