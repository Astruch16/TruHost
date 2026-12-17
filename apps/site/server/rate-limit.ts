/** The two KV calls the limiter makes, so tests can stand in for Cloudflare's. */
export interface CounterStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
}

export const MAX_PER_WINDOW = 5;
export const WINDOW_SECONDS = 60 * 60;

/** Who a request counts against: the IPv4 address, or an IPv6 address's /64, which is usually one household. */
export function clientKey(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  const groups = [...left, ...Array<string>(zeros).fill('0'), ...right];
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}

/**
 * Counts one submission and says whether it is within the limit (5 an hour). KV isn't atomic, so a burst can slip a
 * few extra through; each of those still needed its own Turnstile pass. If KV fails, the submission is let through: a
 * lost lead costs more than a missed limit. Addresses are kept only until their window ends.
 */
export async function underLimit(store: CounterStore, ip: string, now: number): Promise<boolean> {
  const key = `contact:${clientKey(ip)}:${Math.floor(now / 1000 / WINDOW_SECONDS)}`;
  try {
    const count = Number((await store.get(key)) ?? 0);
    if (count >= MAX_PER_WINDOW) return false;
    await store.put(key, String(count + 1), { expirationTtl: WINDOW_SECONDS });
  } catch (error) {
    console.error('contact: rate limit store failed, letting the submission through', error);
  }
  return true;
}
