#!/usr/bin/env node
/**
 * One-time migration from the legacy WordPress site (captured in legacy/) into the
 * typed content this site renders. After migration, src/data and src/content are the
 * source of truth: edit those files, not this script's output, unless re-importing.
 *
 *   node scripts/migrate-legacy.mjs
 *
 * Inputs (legacy/):
 *   pages.json     every sitemap page flattened to a line format (headings, paragraphs,
 *                  images, links, forms, iframes) plus the page's background media
 *   rendered.json  cleaned semantic HTML of each blog post, case study and policy page
 *   posts.json     blog post metadata from the WordPress REST API
 *   site.json      navigation, popups, forms, integrations and redirects observed live
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, 'legacy', f), 'utf8'));
const pagesRaw = read('pages.json');
const rendered = read('rendered.json');
const postsMeta = read('posts.json');
const site = read('site.json');

const out = (rel, data) => {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
};

// ---------------------------------------------------------------------------
// Line-format parser
// ---------------------------------------------------------------------------

const COMMON_MEDIA = /cropped-fav|ucsh-logo-v1|LogoWhite|UCSH-Ltd-Square|ucsh-logo-02-1|KM-Logo|ask-an-expert|ask-expert/;
const VARIANT = /-\d+x\d+\.(jpe?g|png|webp|gif)$/i;

/** Turns `U:/2021/02/res.jpg` or a full uploads URL into the media key `/2021/02/res.jpg`. */
export const mediaKey = (src) => {
  if (!src) return null;
  const s = src.replace(/^U:/, '').replace(/^https?:\/\/(www\.)?ucsh\.com\/wp-content\/uploads/, '');
  return /^\/\d{4}\/\d{2}\//.test(s) ? s : null;
};

const decode = (s) =>
  s
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;/g, '’')
    .replace(/&#8211;/g, '–')
    .replace(/\s+/g, ' ')
    .trim();

/** Maps legacy URLs onto this site's canonical paths. */
export function canonicalHref(href) {
  if (!href) return href;
  let h = href.replace(/^https?:\/\/(www\.)?ucsh\.com(?=\/|$)/, '') || '/';
  if (/^(https?:|mailto:|tel:)/.test(h)) return h;
  if (h.startsWith('U:')) return h;
  const [p, hash = ''] = h.split('#');
  let p2 = p;
  const rules = [
    [/^\/home\/?$/, '/'],
    [/^\/home\/contact-us\/?/, '/contact-us/'],
    [/^\/home\/about\/careers\/?/, '/careers/'],
    [/^\/home\/residential-hardware\//, '/residential-hardware/'],
    [/^\/home\/residential\/?$/, '/residential-hardware/'],
    [/^\/home\/residential\//, '/residential-hardware/'],
    [/^\/residential-hardware\/cabinet-hardware\/?$/, '/residential-hardware/hardware/cabinet-hardware/'],
    [/^\/residential-hardware\/hardware\/ewis-dolin\/?$/, '/residential-hardware/hardware/lewis-dolin/'],
    [/^\/residential-hardware\/hardware\/Deltana\/?$/, '/residential-hardware/hardware/deltana/'],
    [/^\/residential-hardware$/, '/residential-hardware/'],
  ];
  for (const [re, to] of rules) if (re.test(p2)) { p2 = p2.replace(re, to); break; }
  if (p2 && !p2.endsWith('/') && !/\.[a-z0-9]+$/i.test(p2) && !p2.includes('?')) p2 += '/';
  const q = p2.indexOf('?');
  return p2 + (hash && q === -1 ? '#' + hash.replace(/\/$/, '') : hash ? '#' + hash : '');
}

function parseLinks(s) {
  const links = [];
  const text = s.replace(/\s?\{([^{}]*?)->([^{}]*?)\}/g, (_, t, h) => {
    links.push({ text: decode(t), href: canonicalHref(h) });
    return '';
  });
  return { text: decode(text), links };
}

function parsePage(raw) {
  const [head, ...lines] = raw.split('\n');
  const segs = head.replace(/^=== /, '').split(' | ');
  const pagePath = segs.shift();
  const description = segs.length > 1 ? segs.pop().trim() : '';
  const title = segs.join(' | ').trim();
  const blocks = [];
  let media = [];
  for (const line of lines) {
    let m;
    if (line.startsWith('OTHER-MEDIA: ')) { media = line.slice(13).split(' '); continue; }
    if ((m = line.match(/^(#{1,6}) (.*)$/))) { blocks.push({ t: 'h', level: m[1].length, ...parseLinks(m[2]) }); continue; }
    if ((m = line.match(/^!\[(.*)\]\(([^()]*)\)$/))) { blocks.push({ t: 'img', alt: decode(m[1]), src: m[2] }); continue; }
    if ((m = line.match(/^\[(.*)\]\(([^()\s]*)\)$/))) { blocks.push({ t: 'a', text: decode(m[1]), href: canonicalHref(m[2]) }); continue; }
    if ((m = line.match(/^- (.*)$/))) { blocks.push({ t: 'li', ...parseLinks(m[1]) }); continue; }
    if (line.startsWith('FORM#')) { blocks.push({ t: 'form', raw: line }); continue; }
    if ((m = line.match(/^IFRAME\((.*)\)$/))) { blocks.push({ t: 'iframe', src: m[1] }); continue; }
    if (line.trim()) blocks.push({ t: 'p', ...parseLinks(line) });
  }
  // Strip the top label and breadcrumb (label line, then "- Home", "- | Page").
  let i = 0;
  let eyebrow = '';
  if (blocks[0]?.t === 'p' && blocks[0].text.length < 40 && blocks[1]?.t === 'li') { eyebrow = blocks[0].text; i = 1; }
  while (blocks[i]?.t === 'li' && i < 8 && /^\|?\s*[\w&’' ]{0,60}$/.test(blocks[i].text)) i++;
  const body = blocks.slice(i);
  // Strip the shared "What can we help you find?" search band and the "Ask an expert" band:
  // templates render both as components.
  const trimmed = [];
  for (let j = 0; j < body.length; j++) {
    const b = body[j];
    if (b.t === 'h' && /what can we help you find/i.test(b.text)) {
      j++;
      while (j < body.length && body[j].t !== 'form') j++;
      continue;
    }
    if (b.t === 'img' && /ask an expert/i.test(b.alt) && body[j + 1]?.t === 'h' && /ask an expert/i.test(body[j + 1].text)) continue;
    if (b.t === 'h' && /^ask an expert$/i.test(b.text)) {
      while (j + 1 < body.length && (body[j + 1].t === 'p' || body[j + 1].t === 'a') && !(body[j + 1].t === 'a' && body[j + 2]?.t === 'h')) {
        j++;
        if (body[j].t === 'a') break;
      }
      continue;
    }
    trimmed.push(b);
  }
  const shown = new Set(body.filter((b) => b.t === 'img').map((b) => mediaKey(b.src)));
  const backgrounds = media
    .filter((m) => !VARIANT.test(m) && !COMMON_MEDIA.test(m))
    .map(mediaKey)
    .filter((k) => k && !shown.has(k));
  return { path: pagePath, title, description, eyebrow, blocks: trimmed, backgrounds, allBlocks: blocks };
}

const pages = Object.fromEntries(Object.values(pagesRaw.pages).map((raw) => {
  const p = parsePage(raw);
  return [p.path, p];
}));
const page = (p) => {
  if (!pages[p]) throw new Error('Missing legacy page ' + p);
  return pages[p];
};
const lastSeg = (p) => p.split('/').filter(Boolean).pop();
const media = new Set();
const useMedia = (src) => {
  const k = mediaKey(src);
  if (k) media.add(k);
  return k;
};

// ---------------------------------------------------------------------------
// SEO: every legacy page keeps its title and description.
// ---------------------------------------------------------------------------
const seo = {};
for (const p of Object.values(pages)) seo[p.path] = { title: p.title, description: p.description };
for (const [p, r] of Object.entries(rendered)) {
  seo[p] = { title: r.meta.title || seo[p]?.title, description: r.meta.desc || seo[p]?.description };
}

// ---------------------------------------------------------------------------
// Hardware categories: sections of brand tiles plus "other brands" lists.
// Section ids are the legacy deep-link anchors used by the navigation.
// ---------------------------------------------------------------------------
const CATEGORY_ANCHORS = {
  doors: ['entry-sets', 'passage-privacy', 'deadbolts', 'door-hinges', 'pulls', 'mortise-locks'],
  'cabinet-hardware': ['knobs-pulls', 'cabinet-hinges', 'soft-close', 'appliance-pulls'],
  'door-accessories': ['knockers', 'kick-plates', 'stops-catches', 'door-viewers'],
  'deadbolts-and-levers': ['barn-door-track', 'pocket-door-tracks', 'flush-pulls', 'pocket-mortise-locks', 'motorized'],
  'bathroom-accessories': ['towel-bars', 'heated-towel-bars', 'hooks', 'soap-dish', 'mirrors'],
  outdoor: ['gate-hardware', 'locks', 'outdoor-hinges'],
  miscellaneous: ['floor-grates', 'accessories', 'door-numbers'],
};
const CATEGORY_LABELS = {
  doors: 'Door Hardware',
  'cabinet-hardware': 'Cabinet Hardware',
  'door-accessories': 'Door Accessories',
  'deadbolts-and-levers': 'Sliding Door Systems',
  'bathroom-accessories': 'Bathroom Fixtures',
  outdoor: 'Outdoor Hardware',
  miscellaneous: 'Miscellaneous',
};
const OTHER_BRANDS = /^(other top brands we carry|another top brand we carry|top brands we carry)$/i;
const titleCase = (s) => (s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s/&-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : s);

const categories = Object.keys(CATEGORY_ANCHORS).map((slug) => {
  const p = page(`/residential-hardware/hardware/${slug}/`);
  const b = p.blocks;
  const intro = [];
  const sections = [];
  let title = CATEGORY_LABELS[slug];
  let cur = null;
  let otherMode = false;
  for (let j = 0; j < b.length; j++) {
    const x = b[j];
    if (x.t === 'img' && b[j + 1]?.t === 'a' && b[j + 2]?.t === 'h') {
      if (!cur) { cur = { title: 'Featured', tiles: [], otherBrands: [] }; sections.push(cur); }
      const brandSlug = lastSeg(b[j + 1].href);
      cur.tiles.push({ brand: titleCase(b[j + 2].text), href: b[j + 1].href, brandSlug, image: useMedia(x.src), alt: x.alt });
      otherMode = false;
      j += 2;
      continue;
    }
    if (x.t === 'h' && OTHER_BRANDS.test(x.text)) { otherMode = true; if (cur) cur.otherLabel = titleCase(x.text); continue; }
    if (x.t === 'h' && x.level === 3 && otherMode && cur) { cur.otherBrands.push(x.text); continue; }
    if (x.t === 'h' && x.level <= 2) {
      // The page title is an h1 when followed by an intro paragraph rather than a tile.
      if (!sections.length && !intro.length && b[j + 1]?.t === 'p') { title = titleCase(x.text); continue; }
      cur = { title: titleCase(x.text), tiles: [], otherBrands: [] };
      sections.push(cur);
      otherMode = false;
      continue;
    }
    if (x.t === 'p' && !sections.length) intro.push(x.text);
  }
  const anchors = CATEGORY_ANCHORS[slug];
  sections.forEach((s, k) => { s.id = anchors[k] || s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'); });
  return {
    slug,
    path: p.path,
    title,
    navLabel: CATEGORY_LABELS[slug],
    intro,
    hero: useMedia(p.backgrounds.at(-1)),
    sections,
  };
});

// ---------------------------------------------------------------------------
// Brands ("Featured Supplier" pages).
// ---------------------------------------------------------------------------
const brandPaths = Object.keys(pages).filter((p) => /^\/residential-hardware\/hardware\/[^/]+\/$/.test(p) && pages[p].eyebrow === 'Featured Supplier');
const brands = brandPaths.map((p) => {
  const pg = pages[p];
  const b = pg.blocks;
  let name = '';
  const intro = [];
  let website = null;
  const sections = [];
  const images = [];
  let cur = null;
  for (const x of b) {
    if (x.t === 'h' && x.level === 1 && !name) { name = x.text; continue; }
    if (x.t === 'a' && /visit site/i.test(x.text)) { website = x.href; continue; }
    if (x.t === 'img') { images.push({ src: useMedia(x.src), alt: x.alt }); if (cur) cur.image ??= images.at(-1); continue; }
    if (x.t === 'h') { cur = { heading: x.text, body: [] }; sections.push(cur); continue; }
    if (x.t === 'p') { (cur ? cur.body : intro).push(x.text); }
  }
  // Paragraphs that were split mid-sentence by a line break are rejoined.
  const join = (arr) => arr.reduce((acc, t) => (acc.length && /^[a-z]/.test(t) ? (acc[acc.length - 1] += ' ' + t, acc) : (acc.push(t), acc)), []);
  const DISPLAY_NAMES = { BALDWIN: 'Baldwin', 'AHI HARDWARE INC': 'AHI Hardware Inc.', OMNIA: 'Omnia', Myoh: 'MYOH' };
  return {
    slug: lastSeg(p),
    path: p,
    name: DISPLAY_NAMES[name] || name || pg.title.split('|')[0].trim(),
    intro: join(intro),
    website,
    images,
    sections: sections.map((s) => ({ ...s, body: join(s.body) })),
    hero: useMedia(pg.backgrounds.at(-1)),
  };
});
// Brand logos from the residential page's "Brands we carry" wall.
const resi = page('/residential-hardware/');
const logos = {};
for (let j = 0; j < resi.blocks.length; j++) {
  const x = resi.blocks[j];
  const next = resi.blocks[j + 1];
  if (x.t === 'img' && next?.t === 'a' && next.text === '') {
    const href = next.href;
    const slug = /^https?:/.test(href) ? null : lastSeg(href);
    logos[slug || href] = { logo: useMedia(x.src), alt: x.alt, href };
  }
}
for (const br of brands) if (logos[br.slug]) br.logo = logos[br.slug].logo;
const externalLogoBrands = Object.entries(logos)
  .filter(([k]) => /^https?:/.test(k))
  .map(([href, v]) => ({ name: v.alt.replace(/ logo$/i, ''), website: href, logo: v.logo }));

// Which hardware categories and item types each brand appears in (drives the hardware filter).
const offerings = [];
for (const c of categories) for (const s of c.sections) for (const t of s.tiles) {
  offerings.push({ category: c.slug, categoryLabel: c.navLabel, itemType: s.id, itemTypeLabel: s.title, brand: t.brandSlug, brandLabel: t.brand, image: t.image, alt: t.alt, href: t.href });
}

// ---------------------------------------------------------------------------
// Project galleries (commercial industries, installation and access control).
// A project is a run of images followed by its caption paragraphs.
// ---------------------------------------------------------------------------
const caseStudyHeadings = Object.keys(pages)
  .filter((k) => k.startsWith('/case_studies/'))
  .map((k) => [k, pages[k].allBlocks.find((x) => x.t === 'h' && x.level === 1)?.text || pages[k].title]);
// "XYZ School" is the legacy slug of the Ontario School Boards case study.
caseStudyHeadings.push(['/case_studies/xyz-school-toronto/', 'Ontario School Boards']);

function galleryPage(p) {
  const pg = page(p);
  const projects = [];
  let cur = null;
  let title = '';
  let logo = null;
  const cta = [];
  for (const x of pg.blocks) {
    if (x.t === 'h' && x.level === 1 && !title) { title = titleCase(x.text); continue; }
    if (x.t === 'img' && /logo|upper canada green/i.test(x.alt) && !cur) { logo = useMedia(x.src); continue; }
    if (x.t === 'img') {
      if (!cur || cur.text.length) { cur = { images: [], text: [] }; projects.push(cur); }
      cur.images.push({ src: useMedia(x.src), alt: x.alt });
      continue;
    }
    if (x.t === 'a') { cta.push({ text: x.text, href: x.href }); continue; }
    if (x.t === 'p' || x.t === 'h') {
      if (!cur) { cur = { images: [], text: [] }; projects.push(cur); }
      cur.text.push(x.text);
    }
  }
  // Rejoin credit lines that were split across lines ("Architect:" / "Contractor" / ": …").
  for (const pr of projects) {
    const merged = [];
    for (const t of pr.text) {
      if (merged.length && (/^:/.test(t) || /:$/.test(merged.at(-1)) || /^(Architect|Contractor|Developer)s?$/i.test(t) || t.length < 60 && !/^The (problem|solution|result)/i.test(t) && !/[.:]$/.test(merged.at(-1)) && merged.at(-1).length < 120)) {
        merged[merged.length - 1] = (merged.at(-1) + ' ' + t).replace(/\s+:/g, ':');
      } else merged.push(t);
    }
    pr.text = merged;
    const credit = pr.text[0] && /Architect|Contractor|Developer/.test(pr.text[0]) ? pr.text[0] : null;
    if (credit) {
      const nameEnd = credit.search(/\s(Architects?|Contractor|Developer)\s?:/);
      pr.name = nameEnd > 0 ? credit.slice(0, nameEnd).trim() : null;
      pr.credits = [...credit.matchAll(/(Architects?|Contractor|Developer)\s?:\s*(.*?)(?=\s(?:Architects?|Contractor|Developer)\s?:|$)/g)].map((m) => ({ role: m[1], value: m[2].trim() }));
      pr.text = pr.text.slice(1);
    }
    // "The problem: … The solution: … The result: …" become labelled parts.
    const joined = pr.text.join(' ');
    const parts = [...joined.matchAll(/The (problem|solution|result):\s*(.*?)(?=\s?The (?:problem|solution|result):|$)/gi)];
    if (parts.length) pr.parts = parts.map((m) => ({ label: m[1].toLowerCase(), text: m[2].trim() }));
    // A caption without credits ("Ontario School Boards The solution: …") is named by its prefix.
    const prefix = joined.match(/^(.{3,80}?)\s+The (?:problem|solution|result):/);
    if (!pr.name && prefix) pr.name = prefix[1].trim();
    if (pr.name) {
      const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
      const cs = caseStudyHeadings.find(([, h]) => norm(pr.name).startsWith(norm(h).slice(0, 18)) || norm(h).startsWith(norm(pr.name).slice(0, 18)));
      if (cs) pr.caseStudy = cs[0];
    }
  }
  return { path: p, title, logo, hero: useMedia(pg.backgrounds.at(-1)), projects: projects.filter((x) => x.images.length || x.text.length), cta };
}
const galleries = Object.fromEntries(
  ['hospitals', 'school', 'commercial-mixed-use', 'institutional', 'installation-services', 'access-control-services'].map((s) => [s, galleryPage(`/home/commercial/${s}/`)]),
);

// ---------------------------------------------------------------------------
// Security tile pages: tiles open a detail dialog; the details follow the tiles on the page.
// ---------------------------------------------------------------------------
function tilePage(p) {
  const pg = page(p);
  const b = pg.blocks;
  const groups = [];
  let heading = '';
  const intro = [];
  const details = [];
  let cur = null;
  let inDetails = false;
  for (let j = 0; j < b.length; j++) {
    const x = b[j];
    if (x.t === 'img' && b[j + 1]?.t === 'a' && b[j + 1].href.startsWith('/#') && b[j + 2]?.t === 'h') {
      if (!cur) { cur = { title: null, items: [] }; groups.push(cur); }
      cur.items.push({ id: b[j + 1].href.slice(2), title: titleCase(b[j + 2].text), image: useMedia(x.src), alt: x.alt, body: [] });
      j += 2;
      continue;
    }
    if (x.t === 'h' && !inDetails && b[j + 1]?.t === 'img' && b[j + 2]?.t === 'a' && b[j + 2].href.startsWith('/#')) {
      if (!heading && x.level === 1 && groups.length === 0 && /door hardware/i.test(x.text) === false) heading = x.text;
      cur = { title: titleCase(x.text), items: [] };
      groups.push(cur);
      continue;
    }
    if (x.t === 'h' && x.level === 1 && !heading) { heading = x.text; continue; }
    if (x.t === 'h' && groups.length) { inDetails = true; details.push({ title: x.text, body: [] }); continue; }
    if (x.t === 'p' && inDetails && details.length) { details.at(-1).body.push(x.text); continue; }
    if (x.t === 'p' && !groups.length) intro.push(x.text);
  }
  const all = groups.flatMap((g) => g.items);
  const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '').replace(/and/g, '');
  for (const d of details) {
    const item = all.find((it) => norm(it.title) === norm(d.title)) || all.find((it) => norm(d.title).startsWith(norm(it.title).slice(0, 8)) || norm(it.title).startsWith(norm(d.title).slice(0, 8)));
    if (item) item.body.push(...d.body);
  }
  return { path: p, eyebrow: pg.eyebrow, heading, intro, groups, hero: useMedia(pg.backgrounds.at(-1)) };
}
const security = {
  services: tilePage('/home/security/services/'),
  products: tilePage('/home/security/products/'),
  industries: tilePage('/home/security/industries/'),
};

// ---------------------------------------------------------------------------
// Single-topic service pages.
// ---------------------------------------------------------------------------
function simplePage(p) {
  const pg = page(p);
  const res = { path: p, title: '', image: null, body: [], cta: null, hero: useMedia(pg.backgrounds.at(-1)) };
  for (const x of pg.blocks) {
    if (x.t === 'h' && !res.title) res.title = titleCase(x.text);
    else if (x.t === 'img' && !res.image) res.image = { src: useMedia(x.src), alt: x.alt };
    else if (x.t === 'p') res.body.push(x.text);
    else if (x.t === 'a') res.cta = { text: x.text, href: x.href };
  }
  return res;
}
const services = Object.fromEntries([
  ['hardware-schedules', '/home/commercial/hardware-schedules/'],
  ['security-audits', '/home/commercial/security-audits/'],
  ['preventative-maintenance-programs', '/home/security/preventative-maintenance-programs/'],
].map(([k, p]) => [k, simplePage(p)]));

// ---------------------------------------------------------------------------
// Warehouse inventory sale.
// ---------------------------------------------------------------------------
const salePage = page('/residential-hardware/hardware/warehouse-inventory-sale/');
const sale = { intro: [], items: [], hero: useMedia(salePage.backgrounds.at(-1)) };
{
  const b = salePage.blocks;
  for (let j = 0; j < b.length; j++) {
    const x = b[j];
    if (x.t === 'img' && b[j + 1]?.t === 'h' && b[j + 2]?.t === 'h' && /\$/.test(b[j + 2].text)) {
      const prices = b[j + 2].text.match(/\$[\d.,]+/g) || [];
      const desc = b[j + 3]?.t === 'p' ? b[j + 3].text : '';
      const sku = desc.match(/pcs\s*(.+)$/);
      const [name, finish, size, qty] = desc.replace(/pcs\s*.+$/, 'pcs').split(/\s*—\s*/);
      sale.items.push({
        label: b[j + 1].text,
        image: useMedia(x.src),
        alt: x.alt.replace(/<br\s*\/?>/g, ' '),
        name: name?.trim(),
        finish: finish?.trim(),
        size: size?.trim(),
        quantity: qty ? parseInt(qty, 10) : null,
        sku: sku ? sku[1].trim() : null,
        regular: prices[0] ? parseFloat(prices[0].slice(1)) : null,
        price: prices[1] ? parseFloat(prices[1].slice(1)) : null,
        currency: 'CAD',
        description: desc,
      });
      j += 3;
    } else if (x.t === 'p' && !sale.items.length) sale.intro.push(x.text);
  }
}

// ---------------------------------------------------------------------------
// Partner designers and contractors. Entries alternate image-left / image-right on the
// legacy page, so each entry's text is matched to its link by the company named in it.
// ---------------------------------------------------------------------------
function partners(p) {
  const pg = page(p);
  const b = pg.blocks;
  let heading = '';
  const intro = [];
  // A linear sequence of logos and paragraph runs. An image without a link ends the list
  // and starts a closing call-to-action ("You could be featured here").
  const seq = [];
  let cta = null;
  for (let j = 0; j < b.length; j++) {
    const x = b[j];
    if (cta) { if (x.t === 'p') cta.body.push(x.text); continue; }
    if (x.t === 'h' && !heading) { heading = x.text; continue; }
    if (x.t === 'img' && b[j + 1]?.t === 'a' && /^https?:/.test(b[j + 1].href)) {
      seq.push({ kind: 'logo', logo: useMedia(x.src), alt: x.alt, website: b[j + 1].href, body: [] });
      j++;
      continue;
    }
    if (x.t === 'img') { cta = { image: useMedia(x.src), title: '', body: [] }; continue; }
    if (x.t === 'p') {
      if (!seq.length) intro.push(x.text);
      else seq.push({ kind: 'text', text: x.text });
    }
  }
  if (cta) cta.title = cta.body.shift() || '';
  const logos = seq.filter((s) => s.kind === 'logo');
  const flat = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
  const names = (e) => [
    ...e.website.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\..*$/, '').split('-'),
    ...e.alt.toLowerCase().split(/[^a-z]+/),
  ].filter((w) => w.length > 3 && !['logo', 'black', 'header', 'horizontal', 'design', 'designs', 'interior', 'interiors', 'canada', 'renovations'].includes(w));
  // The legacy layout zigzags (logo|text, text|logo), so the text between two logos belongs
  // to the first logo up to the paragraph that names the second, then to the second.
  for (let k = 0; k < logos.length; k++) {
    const a = logos[k];
    const bNext = logos[k + 1];
    const start = seq.indexOf(a);
    const end = bNext ? seq.indexOf(bNext) : seq.length;
    const texts = seq.slice(start + 1, end).map((s) => s.text);
    if (!texts.length) continue;
    if (!bNext) { a.body.push(...texts); continue; }
    if (a.body.length) { bNext.body.push(...texts); continue; }
    let split = texts.findIndex((t, i) => i > 0 && names(bNext).some((w) => flat(t).includes(w)));
    if (split === -1) split = Math.ceil(texts.length / 2);
    a.body.push(...texts.slice(0, split));
    bNext.body.push(...texts.slice(split));
  }
  // A logo whose description sits before it (text|logo rows) picks up text left before it.
  return { heading, intro, hero: useMedia(pg.backgrounds.at(-1)), entries: logos.map(({ kind, ...e }) => e), cta };
}
const partnerData = {
  designers: partners('/residential-hardware/ideas-inspiration/partner-designers/'),
  contractors: partners('/residential-hardware/ideas-inspiration/partner-contractors/'),
};

// ---------------------------------------------------------------------------
// Case studies and their categories.
// ---------------------------------------------------------------------------
const CS_CATEGORIES = {
  commercial: { label: 'Commercial Hardware Projects' },
  'commercial-mixed-use': { label: 'Commercial / Mixed Use' },
  hospital: { label: 'Hospital' },
  institutional: { label: 'Institutional' },
  school: { label: 'School' },
  'inspiring-interiors': { label: 'Inspiring Interiors' },
};
const csMembership = {};
const addMember = (cs, cat) => ((csMembership[cs] ||= new Set()).add(cat));
for (const cat of Object.keys(CS_CATEGORIES)) {
  const pg = pages[`/case_study_category/${cat}/`];
  for (const x of pg?.allBlocks || []) if (x.t === 'a' && x.href.startsWith('/case_studies/')) addMember(x.href, cat);
  for (const x of pg?.allBlocks || []) for (const l of x.links || []) if (l.href.startsWith('/case_studies/')) addMember(l.href, cat);
}
for (const cs of site.caseStudyCommercialPage2) addMember(cs, 'commercial');
{
  // The commercial page lists "### cat1, cat2" above each featured project.
  const b = page('/home/commercial/').blocks;
  let cats = [];
  for (const x of b) {
    if (x.t === 'h' && x.level === 3) cats = x.links.map((l) => lastSeg(l.href));
    if (x.t === 'a' && x.href.startsWith('/case_studies/')) cats.forEach((c) => addMember(x.href, c));
  }
}
const commercialTeasers = {};
{
  const b = page('/home/commercial/').blocks;
  for (let j = 0; j < b.length; j++) if (b[j].t === 'h' && b[j].level === 4) {
    const teaser = b[j + 1]?.t === 'p' ? b[j + 1].text : '';
    const link = b.slice(j, j + 5).find((x) => x.t === 'a' && x.href.startsWith('/case_studies/'));
    const img = b.slice(j, j + 5).find((x) => x.t === 'img');
    if (link) commercialTeasers[link.href] = { title: b[j].text, teaser, image: img ? useMedia(img.src) : null };
  }
}

const fm = (obj) => '---\n' + Object.entries(obj).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n') + '\n---\n';
const rewriteHtml = (html) =>
  html
    .replace(/src="\/wp-content\/uploads(\/\d{4}\/\d{2}\/[^"]+)"/g, (_, k) => { media.add(k); return `src="media:${k}"`; })
    .replace(/src="https:\/\/ucsh\.com\/wp-content\/uploads(\/\d{4}\/\d{2}\/[^"]+)"/g, (_, k) => { media.add(k); return `src="media:${k}"`; })
    .replace(/href="(\/[^"]*)"/g, (_, h) => {
      if (site.brokenOnLegacy.includes(h.split('#')[0])) return 'data-legacy-broken-href="' + h + '"';
      if (h.startsWith('/wp-content/uploads/')) return `href="${h.replace('/wp-content/uploads', '/files')}"`;
      return `href="${canonicalHref(h)}"`;
    })
    .replace(/<a data-legacy-broken-href="[^"]*">(.*?)<\/a>/g, '$1');
const htmlBody = (html) => `<div class="legacy-body">\n${rewriteHtml(html).trim()}\n</div>\n`;

const caseStudies = Object.keys(pages).filter((p) => p.startsWith('/case_studies/')).map((p) => {
  const pg = pages[p];
  const r = rendered[p];
  const h1 = pg.allBlocks.find((x) => x.t === 'h' && x.level === 1);
  const byline = pg.allBlocks.find((x) => x.t === 'p' && /^by .+\|/.test(x.text));
  const date = byline?.text.match(/\|\s*(.*)$/)?.[1];
  const img = pg.allBlocks.find((x) => x.t === 'img');
  const slug = lastSeg(p);
  const cats = [...(csMembership[p] || [])];
  const teaser = commercialTeasers[p];
  const fileBody = htmlBody(r.html);
  out(`src/content/case-studies/${slug}.md`, fm({
    title: h1?.text || pg.title,
    seoTitle: seo[p].title,
    description: seo[p].description,
    date: date ? new Date(date + ' 12:00 UTC').toISOString().slice(0, 10) : '2021-02-19',
    author: byline ? byline.text.replace(/^by\s+/, '').split('|')[0].trim() : 'Don Roberton',
    image: img ? useMedia(img.src) : null,
    categories: cats,
    teaser: teaser?.teaser || undefined,
  }) + fileBody);
  return { slug, path: p, categories: cats };
});

// ---------------------------------------------------------------------------
// Blog posts.
// ---------------------------------------------------------------------------
const rayadmin = new Set(site.authors.rayadmin);
for (const p of postsMeta) {
  const r = rendered[p.link];
  if (!r) throw new Error('No rendered body for ' + p.link);
  const ent = (s) => s.replace(/&#8217;/g, '’').replace(/&#8211;/g, '–').replace(/&#038;/g, '&').replace(/&amp;/g, '&').replace(/&#8220;/g, '“').replace(/&#8221;/g, '”');
  out(`src/content/posts/${p.slug}.md`, fm({
    title: ent(p.title),
    seoTitle: r.meta.title,
    description: r.meta.desc || p.yoastDesc || '',
    date: p.date.slice(0, 10),
    updated: p.modified.slice(0, 10),
    author: rayadmin.has(p.slug) ? 'rayadmin' : 'donr',
    categories: p.categories,
    image: p.image ? useMedia(p.image) : null,
    imageAlt: p.imageAlt || '',
  }) + htmlBody(r.html));
}

// ---------------------------------------------------------------------------
// Policies.
// ---------------------------------------------------------------------------
for (const [slug, p] of [['privacy-policy', '/home/privacy-policy/'], ['accessibility-policy', '/home/accessibility-policy/'], ['shipping-policy', '/home/shipping-policy/'], ['return-policy', '/home/return-policy/']]) {
  const r = rendered[p];
  let html = r.html
    .replace(/^\s*<p>\s*residential\s*<\/p>\s*/i, '')
    .replace(/^\s*<ul><li><a href="\/">Home<\/a><\/li>[\s\S]*?<\/ul>\s*/i, '');
  out(`src/content/policies/${slug}.md`, fm({ title: r.meta.h1 || seo[p].title.split('|')[0].trim(), seoTitle: seo[p].title, description: seo[p].description, path: p }) + htmlBody(html));
}

// ---------------------------------------------------------------------------
// Page backgrounds for hand-built pages, so the media fetcher downloads them.
// ---------------------------------------------------------------------------
const heroes = {};
for (const p of Object.values(pages)) {
  const bg = p.backgrounds.at(-1);
  if (bg) { heroes[p.path] = bg; media.add(bg); }
}
// Every image shown anywhere on a legacy page is kept available.
for (const p of Object.values(pages)) for (const x of p.allBlocks) if (x.t === 'img') useMedia(x.src);
for (const p of Object.values(pages)) for (const bg of p.backgrounds) media.add(bg);
for (const k of ['/2021/02/first_slide_bg.jpg', '/2021/02/second_slide_bg.jpg', '/2021/02/third_slide_bg.jpg', '/2021/02/first_slide_logo.png', '/2021/02/UCSH-Ltd-Square.png', '/2021/02/UCAccess-LogoWhite.png', '/2021/02/ucsh-logo-02-1.png', '/2021/02/KM-Logo-CMYKWhite.png', '/2021/02/Upper-Canada-Installation-logoWhite.png', '/2022/02/ucsh-logo-v1-02d.png', '/2022/02/ucsh-logo-v1-02d-1.png', '/2021/03/cropped-fav-270x270.jpg', '/2021/02/ask-an-expert.jpg', '/2021/02/ask-expert-min.jpg', '/2021/08/ask-an-expert.jpg', '/2025/05/interior-designer.jpg']) media.add(k);
const files = ['/2023/11/FSC-Certificate.pdf'];

out('src/data/seo.json', seo);
out('src/data/hardware.json', { categories, offerings });
out('src/data/brands.json', { brands, externalBrands: externalLogoBrands });
out('src/data/galleries.json', galleries);
out('src/data/security.json', security);
out('src/data/services.json', services);
out('src/data/sale.json', sale);
out('src/data/partners.json', partnerData);
out('src/data/case-study-categories.json', Object.fromEntries(Object.entries(CS_CATEGORIES).map(([k, v]) => [k, { ...v, seo: seo[`/case_study_category/${k}/`] || null }])));
out('src/data/heroes.json', heroes);
out('legacy/media-manifest.json', { images: [...media].filter((k) => !/\.(pdf|mp4)$/i.test(k)).sort(), files });

console.log(`categories ${categories.length}, offerings ${offerings.length}, brands ${brands.length} (+${externalLogoBrands.length} external), galleries ${Object.keys(galleries).length}, case studies ${caseStudies.length}, posts ${postsMeta.length}, sale items ${sale.items.length}, designers ${partnerData.designers.entries.length}, contractors ${partnerData.contractors.entries.length}, media ${media.size}`);
