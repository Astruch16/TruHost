import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// Cloudflare sets CF_PAGES. Elsewhere a build without a key uses Turnstile's test key (src/lib/site.ts).
if (process.env.CF_PAGES && !process.env.PUBLIC_TURNSTILE_SITE_KEY) {
  throw new Error('PUBLIC_TURNSTILE_SITE_KEY is not set in this Cloudflare Pages environment (see .env.example)');
}

export default defineConfig({
  site: 'https://truhost.ca',
  server: { port: 4321 },
  integrations: [
    // The form's thank-you and error pages are only reached by sending it.
    sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/contact/') }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // Fail rather than move to another port when 4321 is taken.
    server: { strictPort: true },
  },
});
