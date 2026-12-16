export const SITE_NAME = 'TruHost';

/** Default meta description. Draft: replace with the brief's copy. */
export const SITE_DESCRIPTION = 'Short-term rental management in British Columbia.';

/** Cloudflare's test key always passes. A Cloudflare Pages build refuses to start without a real one (astro.config.ts). */
export const TURNSTILE_SITE_KEY: string = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';

/** Another way to reach us when the form can't be used. Empty until it's chosen: the pages then leave it out. */
export const CONTACT_EMAIL: string = import.meta.env.PUBLIC_CONTACT_EMAIL || '';
