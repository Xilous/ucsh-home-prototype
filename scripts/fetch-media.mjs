#!/usr/bin/env node
/**
 * Downloads every legacy image the site references and writes responsive WebP variants.
 *
 *   node scripts/fetch-media.mjs            fetch what is missing, then (re)build variants
 *   node scripts/fetch-media.mjs --offline  only rebuild variants from the local cache
 *
 * Input:  legacy/media-manifest.json   media keys like "/2021/02/res.jpg" (paths under wp-content/uploads)
 * Cache:  .media-cache/<key>           untouched originals (git-ignored)
 * Output: public/media/<key>-<w>.webp  variants at the widths below, never upscaled
 *         public/files/<key>           documents (PDF) served as they are
 *         src/data/media.json          key -> { w, h, widths, svg? } used by <Media>
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const ORIGIN = 'https://ucsh.com/wp-content/uploads';
const WIDTHS = [480, 960, 1600, 2400];
const offline = process.argv.includes('--offline');
const { images, files } = JSON.parse(fs.readFileSync(path.join(root, 'legacy/media-manifest.json'), 'utf8'));

const cacheDir = path.join(root, '.media-cache');
const publicDir = path.join(root, 'public/media');
const manifestFile = path.join(root, 'src/data/media.json');
const previous = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/*,application/pdf,*/*;q=0.8',
  Referer: 'https://ucsh.com/',
};

async function download(key) {
  const file = path.join(cacheDir, key);
  if (fs.existsSync(file)) return file;
  if (offline) return null;
  // Keys are stored decoded; the origin expects each path segment URL-encoded.
  const decodeSafe = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const url = ORIGIN + key.split('/').map((s) => encodeURIComponent(decodeSafe(s))).join('/');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers });
      const type = res.headers.get('content-type') || '';
      if (res.status === 404) return null;
      if (!res.ok || type.startsWith('text/html')) throw new Error(`${res.status} ${type}`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      return file;
    } catch (e) {
      if (attempt === 2) { console.warn('  failed', key, e.message); return null; }
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  return null;
}

const decodeKey = (k) => { try { return decodeURIComponent(k); } catch { return k; } };

async function variants(key, file) {
  // Files are stored under their decoded names; <Media> URL-encodes them.
  const base = path.join(publicDir, decodeKey(key).replace(/\.[^.]+$/, ''));
  fs.mkdirSync(path.dirname(base), { recursive: true });
  if (/\.svg$/i.test(key)) {
    fs.copyFileSync(file, base + '.svg');
    return { svg: true, w: null, h: null, widths: [] };
  }
  const img = sharp(file, { animated: false });
  const meta = await img.metadata();
  const w = meta.width;
  const h = meta.height;
  const alpha = meta.hasAlpha;
  const widths = [...new Set(WIDTHS.filter((x) => x < w).concat(Math.min(w, 2400)))].sort((a, b) => a - b);
  for (const width of widths) {
    const target = `${base}-${width}.webp`;
    if (fs.existsSync(target) && previous[key]?.widths?.includes(width)) continue;
    await sharp(file).rotate().resize({ width, withoutEnlargement: true }).webp(alpha ? { quality: 88, alphaQuality: 100, effort: 5 } : { quality: 76, effort: 5 }).toFile(target);
  }
  return { w, h, widths, ...(alpha ? { alpha: true } : {}) };
}

async function pool(items, size, fn) {
  let i = 0;
  const run = async () => { while (i < items.length) { const k = items[i++]; await fn(k); } };
  await Promise.all(Array.from({ length: size }, run));
}

const manifest = {};
const missing = [];
let done = 0;
await pool(images, 6, async (key) => {
  const file = await download(key);
  if (!file) { missing.push(key); return; }
  try {
    manifest[key] = await variants(key, file);
  } catch (e) {
    console.warn('  unreadable', key, e.message);
    missing.push(key);
  }
  if (++done % 50 === 0) console.log(`  ${done}/${images.length}`);
});
for (const key of files) {
  const file = await download(key);
  if (!file) { missing.push(key); continue; }
  const target = path.join(root, 'public/files', key);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(file, target);
}

const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
fs.writeFileSync(manifestFile, JSON.stringify(sorted, null, 1) + '\n');
console.log(`images ${Object.keys(sorted).length}/${images.length}, files ${files.length}, missing ${missing.length}`);
if (missing.length) console.log('missing:\n  ' + missing.sort().join('\n  '));
