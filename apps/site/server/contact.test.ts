import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { submitEstimate, type ContactEnv } from './contact';
import { MAX_PER_WINDOW } from './rate-limit';
import { estimateForm, memoryStore } from './test-support';

const NOW = Date.UTC(2026, 0, 1, 12);
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND = 'https://api.resend.com/emails';

/** Runs one submission against stand-ins for Turnstile and Resend, and reports what each was sent. */
async function submit({
  form = estimateForm(),
  env = {},
  local = false,
  turnstile = () => Response.json({ success: true }),
  resend = () => Response.json({ id: 'email' }),
}: {
  form?: FormData;
  env?: Partial<ContactEnv>;
  local?: boolean;
  turnstile?: () => Response;
  resend?: (sent: number) => Response;
} = {}) {
  const checks: Record<string, unknown>[] = [];
  const emails: Record<string, string>[] = [];
  const background: Promise<unknown>[] = [];
  const result = await submitEstimate(
    {
      form,
      ip: '203.0.113.7',
      local,
      now: NOW,
      fetch: async (url, init) => {
        const body = JSON.parse(String(init?.body));
        if (url === TURNSTILE) {
          checks.push(body);
          return turnstile();
        }
        expect(url).toBe(RESEND);
        expect(new Headers(init?.headers).get('authorization')).toBe('Bearer resend-key');
        emails.push(body);
        return resend(emails.length);
      },
      waitUntil: (work) => background.push(work),
    },
    {
      TURNSTILE_SECRET_KEY: 'turnstile-secret',
      RESEND_API_KEY: 'resend-key',
      EMAIL_FROM: 'TruHost <no-reply@example.com>',
      CONTACT_TO_EMAIL: 'us@example.com',
      RATE_LIMIT: memoryStore(),
      ...env,
    },
  );
  await Promise.all(background);
  return { result, checks, emails };
}

let errorLog: MockInstance;
beforeEach(() => {
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('submitEstimate', () => {
  it('checks Turnstile, then emails us and the person', async () => {
    const { result, checks, emails } = await submit();
    expect(result).toEqual({ ok: true });
    expect(checks).toEqual([{ secret: 'turnstile-secret', response: 'token', remoteip: '203.0.113.7' }]);
    expect(emails).toHaveLength(2);
    expect(emails[0]).toEqual({
      from: 'TruHost <no-reply@example.com>',
      to: 'us@example.com',
      reply_to: 'sam@example.com',
      subject: 'Revenue estimate request: 1 Example St, Vancouver',
      text: [
        'Name: Sam Lee',
        'Email: sam@example.com',
        'Phone: 604 555 0100',
        'Property address: 1 Example St, Vancouver',
        'Property type: Condo or apartment',
        'Bedrooms: 2',
        'Currently listed: No',
        '',
        'Message:',
        'Hello.\nWhat could it earn?',
      ].join('\n'),
    });
    expect(emails[1]).toMatchObject({ to: 'sam@example.com', reply_to: 'us@example.com' });
  });

  it('repeats nothing the sender typed in the confirmation, which goes to whatever address they gave', async () => {
    const { emails } = await submit({
      form: estimateForm({ name: 'SPAM-NAME', address: 'SPAM-ADDRESS', message: 'SPAM-MESSAGE' }),
    });
    expect(`${emails[1]!.subject} ${emails[1]!.text}`).not.toContain('SPAM');
  });

  it('refuses invalid answers before calling anyone', async () => {
    const { result, checks, emails } = await submit({ form: estimateForm({ email: 'sam' }) });
    expect(result).toMatchObject({ ok: false, status: 422, errors: { email: expect.any(String) } });
    expect([checks, emails]).toEqual([[], []]);
  });

  it.each([null, '', 'x'.repeat(2049)])('refuses a missing or oversized Turnstile token', async (token) => {
    const { result, checks, emails } = await submit({ form: estimateForm({ 'cf-turnstile-response': token }) });
    expect(result).toMatchObject({ ok: false, status: 403, code: 'NOT_VERIFIED' });
    expect([checks, emails]).toEqual([[], []]);
  });

  it('sends nothing when Turnstile says no', async () => {
    const { result, emails } = await submit({
      turnstile: () => Response.json({ success: false, 'error-codes': ['timeout-or-duplicate'] }),
    });
    expect(result).toMatchObject({ status: 403, code: 'NOT_VERIFIED' });
    expect(emails).toEqual([]);
  });

  it.each([
    ['our secret is wrong', () => Response.json({ success: false, 'error-codes': ['invalid-input-secret'] })],
    ['Turnstile is down', () => new Response('Bad gateway', { status: 502 })],
  ])('sends nothing and does not blame the visitor when %s', async (_case, turnstile) => {
    const { result, emails } = await submit({ turnstile });
    expect(result).toMatchObject({ status: 503, code: 'UNAVAILABLE' });
    expect(emails).toEqual([]);
    expect(errorLog).toHaveBeenCalled();
  });

  it('stops after the hourly limit', async () => {
    const env = { RATE_LIMIT: memoryStore() };
    for (let i = 0; i < MAX_PER_WINDOW; i++) expect((await submit({ env })).result).toEqual({ ok: true });
    const { result, emails } = await submit({ env });
    expect(result).toMatchObject({ status: 429, code: 'RATE_LIMITED' });
    expect(emails).toEqual([]);
  });

  it('reports a failure, and confirms nothing, when our copy cannot be sent', async () => {
    const { result, emails } = await submit({ resend: () => Response.json({ name: 'oops' }, { status: 500 }) });
    expect(result).toMatchObject({ status: 503 });
    expect(emails).toHaveLength(1);
  });

  it('still succeeds when only the confirmation fails', async () => {
    const { result } = await submit({
      resend: (sent) => Response.json({ name: 'oops' }, { status: sent === 1 ? 200 : 500 }),
    });
    expect(result).toEqual({ ok: true });
    expect(errorLog).toHaveBeenCalledOnce();
  });

  it.each(['TURNSTILE_SECRET_KEY', 'RESEND_API_KEY', 'EMAIL_FROM', 'CONTACT_TO_EMAIL', 'RATE_LIMIT'])(
    'refuses everything without %s, naming it in the log only',
    async (name) => {
      const { result, checks, emails } = await submit({ env: { [name]: undefined } });
      expect(result).toMatchObject({ status: 503, code: 'UNAVAILABLE' });
      expect(JSON.stringify(result)).not.toContain(name);
      expect(errorLog).toHaveBeenCalledWith(`contact: not configured, missing ${name}`);
      expect([checks, emails]).toEqual([[], []]);
    },
  );

  it('logs the emails instead of sending them on localhost without a Resend key', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const { result, emails } = await submit({ local: true, env: { RESEND_API_KEY: undefined } });
    expect(result).toEqual({ ok: true });
    expect(emails).toEqual([]);
    expect(log).toHaveBeenCalledTimes(2);
  });
});
