#!/usr/bin/env node
/**
 * Runs after `astro build`. Reads every rendered page in dist/ and writes:
 *   dist/search-index.json   the site search index (title, section, headings, text)
 *   dist/sitemap_index.xml   the XML sitemap, at the legacy URL search engines already know
 *   dist/robots.txt          pointing at that sitemap
 * Pages marked noindex (redirects, search, 404) are left out of all three.
 */
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'index.html') files.push(p);
  }
};
walk(dist);

const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const text = (html) => decode(html.replace(/<(script|style|svg|noscript|template|dialog)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const siteRoot = (home.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
if (!siteRoot) throw new Error('No canonical URL on the home page');
const basePath = new URL(siteRoot).pathname.replace(/\/$/, '');

const docs = [];
const urls = [];
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  if (/<meta name="robots" content="noindex"/.test(html)) continue;
  const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  if (!canonical) continue;
  urls.push(canonical);
  const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [])[1] || '';
  const title = decode((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim();
  const h1 = text((main.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const description = decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  const headings = [...main.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => text(m[1])).filter(Boolean);
  const crumbs = [...main.matchAll(/<nav class="breadcrumbs"[\s\S]*?<\/nav>/g)].map((m) => [...m[0].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => text(x[1])))[0] || [];
  const body = text(main.replace(/<nav class="breadcrumbs"[\s\S]*?<\/nav>/, '').replace(/<h1[\s\S]*?<\/h1>/, ''));
  const u = new URL(canonical).pathname.slice(basePath.length) || '/';
  docs.push({
    u,
    t: h1 || title.split('|')[0].trim(),
    s: crumbs.length > 2 ? crumbs.slice(1, -1).join(' › ') : crumbs.length === 2 ? 'Page' : 'Home',
    d: description,
    h: [...new Set(headings)].join(' · ').slice(0, 900),
    x: body.slice(0, 2400),
  });
}

docs.sort((a, b) => a.u.localeCompare(b.u));
urls.sort();
fs.writeFileSync(path.join(dist, 'search-index.json'), JSON.stringify(docs));
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(dist, 'sitemap_index.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`,
);
// A prototype deployment (PUBLIC_NOINDEX=true) asks crawlers to stay away entirely.
const robots = process.env.PUBLIC_NOINDEX === 'true'
  ? 'User-agent: *\nDisallow: /\n'
  : `User-agent: *\nAllow: /\n\nSitemap: ${siteRoot.replace(/\/$/, '')}/sitemap_index.xml\n`;
fs.writeFileSync(path.join(dist, 'robots.txt'), robots);
console.log(`postbuild: ${docs.length} pages indexed, ${urls.length} in sitemap, search index ${(fs.statSync(path.join(dist, 'search-index.json')).size / 1024).toFixed(0)} KB`);
