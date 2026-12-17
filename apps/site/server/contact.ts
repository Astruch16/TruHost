import { confirmationEmail, leadEmail, type Email } from './emails';
import { parseEstimate, type FieldErrors } from './estimate';
import { underLimit, type CounterStore } from './rate-limit';

/** Set in Cloudflare (or apps/site/.env locally): see .env.example. */
export interface ContactEnv {
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  CONTACT_TO_EMAIL?: string;
  RATE_LIMIT?: CounterStore;
}

export interface ContactRequest {
  form: FormData;
  ip: string;
  /** True only for a localhost address: without a Resend key, emails are then written to the log. */
  local: boolean;
  now: number;
  fetch: typeof fetch;
  /** Keeps work going after the response is sent. */
  waitUntil: (work: Promise<unknown>) => void;
}

export type ContactResult =
  { ok: true } | { ok: false; status: number; code: string; message: string; errors?: FieldErrors };

const UNAVAILABLE: ContactResult = {
  ok: false,
  status: 503,
  code: 'UNAVAILABLE',
  message: "We couldn't send your request. Please try again in a few minutes.",
};

/** Validate, check Turnstile, rate-limit, then email: the submission to us and a confirmation to the person. */
export async function submitEstimate(request: ContactRequest, env: ContactEnv): Promise<ContactResult> {
  const { TURNSTILE_SECRET_KEY, RESEND_API_KEY, EMAIL_FROM, CONTACT_TO_EMAIL, RATE_LIMIT } = env;
  const logOnly = request.local && !RESEND_API_KEY;
  if (!TURNSTILE_SECRET_KEY || !EMAIL_FROM || !CONTACT_TO_EMAIL || !RATE_LIMIT || (!RESEND_API_KEY && !logOnly)) {
    const required = { TURNSTILE_SECRET_KEY, RESEND_API_KEY, EMAIL_FROM, CONTACT_TO_EMAIL, RATE_LIMIT };
    const missing = Object.entries(required).flatMap(([name, value]) => (value ? [] : [name]));
    console.error(`contact: not configured, missing ${missing.join(', ')}`);
    return UNAVAILABLE;
  }

  const parsed = parseEstimate(request.form);
  if ('errors' in parsed) {
    return {
      ok: false,
      status: 422,
      code: 'INVALID',
      message: 'Some answers need another look.',
      errors: parsed.errors,
    };
  }

  const human = await passesTurnstile(request, TURNSTILE_SECRET_KEY);
  if (human === 'error') return UNAVAILABLE;
  if (!human) {
    return {
      ok: false,
      status: 403,
      code: 'NOT_VERIFIED',
      message:
        "We couldn't complete the spam check, so your request wasn't sent. The check needs JavaScript. Please try again.",
    };
  }

  if (!(await underLimit(RATE_LIMIT, request.ip, request.now))) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      message: 'You have sent several requests already. Please try again in an hour.',
    };
  }

  const send = (email: Email) => sendEmail(request.fetch, logOnly ? null : RESEND_API_KEY!, email);
  if (!(await send(leadEmail(parsed.data, EMAIL_FROM, CONTACT_TO_EMAIL)))) return UNAVAILABLE;
  // We have the request, so a confirmation that fails is logged, not shown as an error.
  request.waitUntil(send(confirmationEmail(parsed.data, EMAIL_FROM, CONTACT_TO_EMAIL)));
  return { ok: true };
}

/** Turnstile's verdict on the form's token, or 'error' when we couldn't get one. */
async function passesTurnstile(request: ContactRequest, secret: string): Promise<boolean | 'error'> {
  const token = request.form.get('cf-turnstile-response');
  if (typeof token !== 'string' || token === '' || token.length > 2048) return false;
  try {
    const response = await request.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: request.ip }),
      signal: AbortSignal.timeout(10_000),
    });
    const verdict = (await response.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (verdict.success === true) return true;
    const codes = verdict['error-codes'] ?? [];
    // Our mistake or Cloudflare's, not the visitor's.
    if (codes.some((code) => code.endsWith('-input-secret') || code === 'internal-error')) {
      console.error(`contact: Turnstile refused the check (${codes.join(', ')})`);
      return 'error';
    }
    return false;
  } catch (error) {
    console.error('contact: Turnstile could not be reached', error);
    return 'error';
  }
}

/** Sends through Resend, or writes the email to the log when there is no key (localhost only). */
async function sendEmail(fetcher: typeof fetch, apiKey: string | null, email: Email): Promise<boolean> {
  if (apiKey === null) {
    console.log(`contact: no RESEND_API_KEY, email not sent\n${JSON.stringify(email, null, 2)}`);
    return true;
  }
  try {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(email),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return true;
    const problem = (await response.json().catch(() => ({}))) as { name?: string };
    // Resend's message can repeat the address, so only its error name is logged.
    console.error(`contact: Resend answered ${response.status} ${problem.name ?? ''}`);
  } catch (error) {
    console.error('contact: Resend could not be reached', error);
  }
  return false;
}
