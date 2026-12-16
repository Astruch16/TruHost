import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientKey, MAX_PER_WINDOW, underLimit, WINDOW_SECONDS } from './rate-limit';
import { memoryStore } from './test-support';

const NOW = Date.UTC(2026, 0, 1, 12);

afterEach(() => vi.restoreAllMocks());

describe('clientKey', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
    ['2001:0DB8:0001:0002::9', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
  ])('%s counts as %s', (ip, key) => expect(clientKey(ip)).toBe(key));
});

describe('underLimit', () => {
  it('allows 5 an hour from one address, then refuses until the next hour', async () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_PER_WINDOW; i++) expect(await underLimit(store, '203.0.113.7', NOW)).toBe(true);
    expect(await underLimit(store, '203.0.113.7', NOW)).toBe(false);
    expect(await underLimit(store, '203.0.113.8', NOW)).toBe(true);
    expect(await underLimit(store, '203.0.113.7', NOW + WINDOW_SECONDS * 1000)).toBe(true);
  });

  it('keeps addresses for an hour at most', async () => {
    const store = memoryStore();
    await underLimit(store, '203.0.113.7', NOW);
    expect(store.ttls).toEqual([3600]);
  });

  it('lets the submission through when the store fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = { get: () => Promise.reject(new Error('KV down')), put: () => Promise.resolve() };
    expect(await underLimit(broken, '203.0.113.7', NOW)).toBe(true);
    expect(log).toHaveBeenCalledOnce();
  });
});
