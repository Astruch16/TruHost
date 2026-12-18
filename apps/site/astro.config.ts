import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';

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
  fonts: [
    {
      // Geist only (BUILD-BRIEF.md), served from our own domain: read from the installed package, never a CDN. Astro
      // preloads it and sizes a local fallback to match it, so text doesn't move when it loads.
      provider: fontProviders.npm({ remote: false }),
      name: 'Geist Variable',
      cssVariable: '--font-geist',
      options: { package: '@fontsource-variable/geist' },
      weights: ['300 700'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
  vite: {
    // Fail rather than move to another port when 4321 is taken.
    server: { strictPort: true },
  },
});
