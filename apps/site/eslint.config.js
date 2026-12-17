import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['dist', '.astro', '.wrangler']),
  { files: ['**/*.ts'], extends: [js.configs.recommended, tseslint.configs.recommended] },
  { files: ['src/**'], languageOptions: { globals: globals.browser } },
  astro.configs.recommended,
]);
