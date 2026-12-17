import { submitEstimate, type ContactEnv, type ContactResult } from '../../server/contact';

type Env = Omit<ContactEnv, 'RATE_LIMIT'> & { RATE_LIMIT?: KVNamespace; ASSETS: Fetcher };

/** Far more than the form's longest answers need. */
const MAX_BODY_BYTES = 64 * 1024;

/**
 * POST /api/contact: the estimate form. The page's script asks for JSON. A plain form POST (the script blocked or not
 * loaded) gets a page instead: the thank-you page, or the error page with what went wrong written into it.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const url = new URL(request.url);
  const form = await readForm(request);
  const result: ContactResult = form
    ? await submitEstimate(
        {
          form,
          ip: request.headers.get('cf-connecting-ip') ?? 'unknown',
          local: url.hostname === 'localhost' || url.hostname === '127.0.0.1',
          now: Date.now(),
          fetch: (input, init) => fetch(input, init),
          waitUntil: (work) => waitUntil(work),
        },
        env,
      )
    : { ok: false, status: 400, code: 'BAD_REQUEST', message: "We couldn't read the form. Please try again." };

  if (request.headers.get('accept')?.includes('application/json')) {
    return Response.json(result, {
      status: result.ok ? 200 : result.status,
      headers: { 'cache-control': 'no-store' },
    });
  }
  if (result.ok) return Response.redirect(new URL('/contact/thanks/', url).href, 303);
  return errorPage(result, await env.ASSETS.fetch(new URL('/contact/error/', url)));
};

async function readForm(request: Request): Promise<FormData | null> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return null;
  try {
    return await request.formData();
  } catch {
    return null;
  }
}

/** The static error page (src/pages/contact/error.astro) with this request's message and field errors in it. */
function errorPage(result: Extract<ContactResult, { ok: false }>, page: Response): Response {
  const errors = Object.values(result.errors ?? {});
  return new HTMLRewriter()
    .on('[data-contact-message]', {
      element: (element) => {
        element.setInnerContent(result.message);
      },
    })
    .on('[data-contact-errors]', {
      element: (element) => {
        // Fixed texts from server/estimate.ts, never what the visitor typed.
        element.setInnerContent(errors.map((error) => `<li>${error}</li>`).join(''), { html: true });
      },
    })
    .transform(
      new Response(page.body, {
        status: result.status,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      }),
    );
}
