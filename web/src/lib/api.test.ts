import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, copyBudgets } from './api';

function respondWith(response: Response) {
  vi.stubGlobal('document', { cookie: '' });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

afterEach(() => vi.unstubAllGlobals());

describe('api', () => {
  it('parses a JSON body', async () => {
    respondWith(new Response('{"id":"a"}', { status: 200 }));
    await expect(api('/api/x')).resolves.toEqual({ id: 'a' });
  });
  it('returns null for a 200 with an empty body', async () => {
    respondWith(new Response('', { status: 200 }));
    await expect(api('/api/x', { method: 'POST', body: {} })).resolves.toBeNull();
  });
  it('returns null for a 204', async () => {
    respondWith(new Response(null, { status: 204 }));
    await expect(api('/api/x', { method: 'DELETE' })).resolves.toBeNull();
  });
  it('throws ApiError with the problem detail', async () => {
    respondWith(new Response('{"detail":"Nope"}', { status: 400 }));
    await expect(api('/api/x')).rejects.toEqual(new ApiError('Nope', 400));
  });
  it('copyBudgets resolves when the server replies 200 with no body', async () => {
    respondWith(new Response('', { status: 200 }));
    await expect(
      copyBudgets({ fromPeriod: '2026-11', toPeriod: '2026-12' }),
    ).resolves.toBeUndefined();
  });
});
