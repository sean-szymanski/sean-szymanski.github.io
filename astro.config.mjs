import { defineConfig } from 'astro/config';

// PUBLISHING SETTINGS (see README):
//  - Before you own a domain (repo named sean-site):
//      site: 'https://YOUR-GITHUB-USERNAME.github.io', base: '/sean-site'
//  - If the repo is named YOUR-GITHUB-USERNAME.github.io:
//      site: 'https://YOUR-GITHUB-USERNAME.github.io', no base
//  - With your own domain:
//      site: 'https://yourdomain.com', no base
export default defineConfig({
  site: 'https://sean-szymanski.com',
  // base: '/sean-site',
  redirects: { '/sean': '/', '/design': '/tinkering' },
  vite: { build: { assetsInlineLimit: 0 } },
});
