// @ts-check
import { defineConfig } from 'astro/config';

// SITE_URL and BASE_PATH let one build serve from a domain root (https://ucsh.com) or from
// a sub-path such as a GitHub Pages project site (https://<user>.github.io/<repo>/).
const site = process.env.SITE_URL || 'https://ucsh.com';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
