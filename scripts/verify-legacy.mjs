#!/usr/bin/env node
/**
 * Legacy parity check, run against a root-path build (`npm run build`, then `npm run verify`).
 *
 *  1. Every URL of the legacy site still resolves: sitemap pages, blog posts, pagination,
 *     author archives, and every internal link the legacy pages and menus used.
 *  2. Every internal link in the new build resolves, including #fragments on the target page.
 *  3. Every image the new build references exists.
 *  4. Each legacy feature is present where it belongs.
 * Exits non-zero on any failure.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const dist = path.join(root, 'dist');
const legacy = (f) => JSON.parse(fs.readFileSync(path.join(root, 'legacy', f), 'utf8'));
const pages = legacy('pages.json');
const site = legacy('site.json');
const posts = legacy('posts.json');

const failures = [];
const fail = (msg) => failures.push(msg);
// Builds for a sub-path (BASE_PATH=/repo) prefix every URL; files in dist/ do not carry it.
const BASE = (process.env.BASE_PATH || '/').replace(/\/$/, '');
const unbase = (p) => (BASE && p.startsWith(BASE + '/') ? p.slice(BASE.length) : p);
const fileFor = (p) => { p = unbase(p); return path.join(dist, decodeURIComponent(p.split('#')[0].split('?')[0]), p.endsWith('/') || !path.extname(p.split('?')[0]) ? 'index.html' : ''); };
const exists = (p) => fs.existsSync(fileFor(p));
const read = (p) => fs.readFileSync(fileFor(p), 'utf8');
const isRedirect = (html) => /<title>Redirecting…<\/title>/.test(html);
const redirectTarget = (html) => (html.match(/location\.replace\("?([^"+]+)"?\s*\+/) || html.match(/url=([^"]+)"/) || [])[1];
/** Follows redirect pages to the final document. */
function resolve(p) {
  let cur = p.split('?')[0];
  for (let i = 0; i < 5; i++) {
    if (!exists(cur)) return null;
    const html = read(cur);
    if (!isRedirect(html)) return { path: cur, html };
    const m = html.match(/dest = "([^"]+)"|const dest = "([^"]+)"/) || html.match(/content="0;url=([^"]+)"/);
    cur = m ? (m[1] || m[2]) : null;
    if (!cur) return null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. Legacy URLs
// ---------------------------------------------------------------------------
const legacyUrls = new Set();
for (const list of Object.values(pages.sitemaps)) for (const p of list) legacyUrls.add(p);
for (const p of posts) legacyUrls.add(p.link);
['/blogs/page/2/', '/blogs/page/3/', '/blogs/page/4/', '/category/door-hardware/page/2/', '/case_study_category/commercial/page/2/', '/author/donr/', '/author/rayadmin/', '/sitemap_index.xml'].forEach((p) => legacyUrls.add(p));
const addLink = (h) => {
  if (!h) return;
  h = h.replace(/^https?:\/\/(www\.)?ucsh\.com/, '');
  if (!h.startsWith('/') || h.startsWith('//') || h.startsWith('/wp-content') || h.startsWith('/cdn-cgi')) return;
  const clean = h.split('?')[0];
  if (site.brokenOnLegacy.includes(clean.split('#')[0])) return;
  legacyUrls.add(clean);
};
for (const raw of Object.values(pages.pages)) {
  for (const m of raw.matchAll(/\]\((\/[^)\s]*)\)/g)) addLink(m[1]);
  for (const m of raw.matchAll(/->(\/[^}]*)\}/g)) addLink(m[1]);
}
const walkNav = (items) => items.forEach((n) => { addLink(n.href); walkNav(n.children); });
walkNav(site.nav);
for (const m of site.footerHTML.matchAll(/href="([^"]+)"/g)) addLink(m[1]);

// Legacy popup triggers were "/#<id>" links; the home page forwards each id to the page
// whose dialog now carries it (see src/pages/index.astro).
const security = JSON.parse(fs.readFileSync(path.join(root, 'src/data/security.json'), 'utf8'));
const popupPage = {};
for (const [slug, pg] of Object.entries(security)) for (const g of pg.groups) for (const it of g.items) popupPage[it.id] = `/home/security/${slug}/`;

// Static hosts are case-sensitive (a Windows build directory is not). A URL that only
// differs in case, such as the legacy link /residential-hardware/hardware/Deltana/, is
// served the 404 page, whose script redirects to the lowercase path. Count it as resolved
// only when the built 404 page really carries that recovery.
const notFound = fs.existsSync(path.join(dist, '404.html')) ? fs.readFileSync(path.join(dist, '404.html'), 'utf8') : '';
const recoversCase = /toLowerCase\(\)/.test(notFound);
/** True when every segment of the path exists with exactly this case (as on Linux). */
const caseExact = (p) => {
  let dir = dist;
  for (const seg of decodeURIComponent(unbase(p).split('#')[0].split('?')[0]).split('/').filter(Boolean)) {
    if (!fs.existsSync(dir) || !fs.readdirSync(dir).includes(seg)) return false;
    dir = path.join(dir, seg);
  }
  return true;
};
const resolveLegacy = (p) => {
  if (caseExact(p)) return resolve(p);
  const lower = p.toLowerCase();
  return recoversCase && lower !== p && caseExact(lower) ? resolve(lower) : null;
};

let legacyOk = 0;
for (const u of [...legacyUrls].sort()) {
  let [p, frag] = u.split('#');
  if (p === '/' && frag && popupPage[frag]) p = popupPage[frag];
  p = BASE + p;
  const target = resolveLegacy(p);
  if (!target) { fail(`legacy URL does not resolve: ${u}`); continue; }
  const id = frag?.replace(/\/$/, '');
  if (id && !new RegExp(`id="${id}"|data-dialog-hash="${id}"`).test(target.html)) { fail(`legacy anchor missing: ${u} (on ${target.path})`); continue; }
  legacyOk++;
}

// ---------------------------------------------------------------------------
// 2 and 3. Links and images in the new build
// ---------------------------------------------------------------------------
const htmlFiles = [];
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) htmlFiles.push(p); } };
walk(dist);
let links = 0, images = 0;
const checked = new Map();
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (isRedirect(html)) continue;
  const from = '/' + path.relative(dist, file).replace(/\\/g, '/').replace(/index\.html$/, '');
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of body.matchAll(/href="(\/[^"]*)"/g)) {
    const h = m[1].replace(/&amp;/g, '&');
    if (h.startsWith('//') || h.startsWith('/_astro/')) continue;
    links++;
    const key = h.split('?')[0];
    if (checked.has(key)) { if (!checked.get(key)) fail(`broken link on ${from}: ${h}`); continue; }
    const [p, frag] = key.split('#');
    const target = p ? resolve(p) : { html };
    let ok = !!target || (p && fs.existsSync(path.join(dist, decodeURIComponent(unbase(p)))));
    if (ok && frag && target) ok = new RegExp(`id="${frag}"|data-dialog-hash="${frag}"`).test(target.html);
    checked.set(key, ok);
    if (!ok) fail(`broken link on ${from}: ${h}`);
  }
  for (const m of body.matchAll(/(?:src|srcset|data-full|poster)="([^"]+)"/g)) {
    for (const part of m[1].split(',')) {
      const u = unbase(part.trim().split(/\s+/)[0]);
      if (!u.startsWith('/media/') && !u.startsWith('/files/')) continue;
      images++;
      if (!fs.existsSync(path.join(dist, decodeURIComponent(u)))) fail(`missing media on ${from}: ${u}`);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Features
// ---------------------------------------------------------------------------
const has = (p, re, what) => { const r = resolve(p); if (!r || !re.test(r.html)) fail(`feature missing — ${what} on ${p}`); };
const features = [
  ['/', /data-hero-slider/, 'three-slide hero carousel'],
  ['/', /location\.replace[\s\S]{0,120}search/, 'legacy /?s= search forwarding'],
  ['/', /data-chat-widget[^>]*699cc4a43303b6dbc3f22c68/, 'LeadConnector chat widget'],
  ['/', /GTM-KRMNR3JR[\s\S]*GTM-M6XX4KQ|G-V90ZQD31BZ/, 'analytics configuration (production hosts)'],
  ['/', /376730028381843/, 'Meta Pixel configuration'],
  ['/', /id="search-dialog"/, 'header site search'],
  ['/residential-hardware/hardware/', /id="product-info"[\s\S]*name="first_name"[\s\S]*name="last_name"[\s\S]*name="phone"[\s\S]*name="email"[\s\S]*name="details"/, 'Product Info Request form (legacy Gravity Form 2)'],
  ['/residential-hardware/hardware/', /data-hardware-filter[\s\S]*name="brand_category"[\s\S]*name="item_type"/, 'hardware filter with legacy parameters'],
  ['/residential-hardware/hardware/emtek/', /data-dialog-open="product-info"/, 'product info request on brand pages'],
  ['/contact-us/', /api\.ucsh\.ca\/widget\/form\/HV4DlxQKJ0jV32K7zaxt/, 'LeadConnector contact form'],
  ['/contact-us/', /(google\.com\/maps|maps\.google\.com)[\s\S]*(google\.com\/maps|maps\.google\.com)[\s\S]*(google\.com\/maps|maps\.google\.com)[\s\S]*(google\.com\/maps|maps\.google\.com)[\s\S]*(google\.com\/maps|maps\.google\.com)[\s\S]*(google\.com\/maps|maps\.google\.com)/, 'six location maps'],
  ['/contact-us/', /inquiry/, 'legacy ?inquiry= handling'],
  // The official LeadConnector embed (as on the legacy page): sized to the form, no inner scrollbar.
  ['/contact-us/', /id="inline-HV4DlxQKJ0jV32K7zaxt"[\s\S]*api\.ucsh\.ca\/js\/form_embed\.js/, 'contact form embedded with the LeadConnector resizer'],
  ['/residential-hardware/', /data-brand-explorer[\s\S]*data-filter="cabinet-hardware"/, 'brand explorer with category filters'],
  ['/home/security/', /data-expand-panels[\s\S]*data-sticky-steps/, 'security panels and scroll story'],
  ['/home/security/', /<h1 data-split data-typer="[^"]*services[^"]*"[^>]*>Unmatched <span class="typer" data-typer-phrase>peace of mind<\/span><\/h1>/, 'security hero typewriter, full title in the page'],
  ['/home/about/', /<body[^>]*>\s*(?:<!--[\s\S]*?-->\s*)?<div class="loader" data-loader[\s\S]*data-loader-seam/, 'loading overlay painted first'],
  ['/residential-hardware/', /matterport\.com\/show\/\?m=BSvKuQdYTek/, 'Matterport showroom tour'],
  ['/residential-hardware/videos/', /<video[\s\S]*MampM_S21E02/, 'featured video'],
  ['/holidaygiveaway/', /name="heard_about"[\s\S]*name="describes_you"[\s\S]*name="renovation_soon"[\s\S]*name="timeframe"[\s\S]*name="would_refer"/, 'holiday survey (legacy Gravity Form 3)'],
  ['/careers/', /No Positions Available/, 'careers listings by location'],
  ['/home/security/services/', /data-dialog-hash="CCTV_recording_equipment"/, 'security detail popups with legacy anchors'],
  ['/home/security/products/', /data-dialog-hash="automatic_swing"/, 'security product popups'],
  ['/home/security/industries/', /data-dialog-hash="target_hardening"/, 'industry popups'],
  ['/home/commercial/hospitals/', /data-lightbox/, 'project galleries with lightbox'],
  ['/home/about/', /\/files\/2023\/11\/FSC-Certificate\.pdf/, 'FSC certificate download'],
  ['/residential-hardware/hardware/warehouse-inventory-sale/', /CLA 1050 SN[\s\S]*EMT 86369/, 'warehouse sale catalogue'],
  ['/search/', /data-search-page/, 'search results page'],
  // As on the legacy site, each top-level menu label opens its section's landing page.
  ['/', /<a class="primary-nav__link" href="[^"]*\/home\/about\/"/, 'About menu label links to its landing page'],
  ['/', /<a class="primary-nav__link" href="[^"]*\/home\/commercial\/"/, 'Commercial menu label links to its landing page'],
  ['/', /<a class="primary-nav__link" href="[^"]*\/residential-hardware\/"/, 'Residential menu label links to its landing page'],
  ['/', /<a class="primary-nav__link" href="[^"]*\/home\/security\/"/, 'Security menu label links to its landing page'],
  // Projects are browsed in one continuous rail, never split across pages.
  ['/case_study_category/commercial/', /data-rail[\s\S]*id="project-8"/, 'every commercial project in one projects rail'],
  ['/home/commercial/', /data-rail[\s\S]*id="project-8"/, 'featured projects rail on the Commercial page'],
  ['/sitemap/', /Site Map/, 'HTML site map'],
];
for (const [p, re, what] of features) has(p, re, what);
if (!fs.existsSync(path.join(dist, 'search-index.json'))) fail('search-index.json missing');
if (!fs.existsSync(path.join(dist, 'robots.txt'))) fail('robots.txt missing');
// Every page that a visitor can reach carries the chat widget and the header search.
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (isRedirect(html)) continue;
  if (!/data-chat-widget/.test(html) || !/id="search-dialog"/.test(html)) fail(`chat widget or search missing on /${path.relative(dist, file)}`);
}

console.log(`Legacy URLs resolved: ${legacyOk}/${legacyUrls.size}`);
console.log(`Internal links checked: ${links} (${checked.size} unique)`);
console.log(`Media references checked: ${images}`);
console.log(`Features checked: ${features.length}`);
if (failures.length) {
  console.log(`\n${failures.length} problem(s):`);
  for (const f of [...new Set(failures)].slice(0, 80)) console.log('  - ' + f);
  process.exit(1);
}
console.log('\nAll legacy URLs, links, media and features verified.');
