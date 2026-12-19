// Builds /sitemap.xml: a list of every page on the site, for Google.
// New pages added to src/pages/ show up here automatically.
import type { APIRoute } from 'astro';

const pages = Object.keys(import.meta.glob('./**/*.astro'));

export const GET: APIRoute = ({ site }) => {
  const urls = pages.map((p) => {
    const path = p.replace(/^\.\//, '').replace(/\.astro$/, '').replace(/(^|\/)index$/, '');
    return new URL(path ? `/${path}/` : '/', site).href;
  });
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n') +
    '\n</urlset>\n';
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
