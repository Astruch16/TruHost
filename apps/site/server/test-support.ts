import type { CounterStore } from './rate-limit';

/** A valid submission, with some answers changed (or left out, with null). */
export function estimateForm(changes: Record<string, string | null> = {}): FormData {
  const form = new FormData();
  const answers = {
    name: 'Sam Lee',
    email: 'sam@example.com',
    phone: '604 555 0100',
    address: '1 Example St, Vancouver',
    propertyType: 'condo',
    bedrooms: '2',
    currentlyListed: 'no',
    message: 'Hello.\nWhat could it earn?',
    'cf-turnstile-response': 'token',
    ...changes,
  };
  for (const [name, value] of Object.entries(answers)) if (value !== null) form.set(name, value);
  return form;
}

export function memoryStore(): CounterStore & { entries: Map<string, string>; ttls: number[] } {
  const entries = new Map<string, string>();
  const ttls: number[] = [];
  return {
    entries,
    ttls,
    get: async (key) => entries.get(key) ?? null,
    put: async (key, value, { expirationTtl }) => {
      entries.set(key, value);
      ttls.push(expirationTtl);
    },
  };
}
