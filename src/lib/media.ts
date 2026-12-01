import manifest from '../data/media.json';

type Entry = { w: number | null; h: number | null; widths: number[]; svg?: boolean; alpha?: boolean };
const media = manifest as Record<string, Entry>;
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export type ResolvedMedia = { src: string; srcset?: string; width?: number; height?: number; alpha?: boolean };

/**
 * Resolves a media key ("/2021/02/res.jpg", the path under the legacy uploads folder)
 * to responsive WebP URLs. `max` caps the fallback src width.
 */
export function resolveMedia(key: string | null | undefined, max = 1600): ResolvedMedia | null {
  if (!key) return null;
  const entry = media[key] ?? media[decodeURIComponent(key)];
  if (!entry) return null;
  // Files are stored under decoded names (see scripts/fetch-media.mjs); URLs are encoded.
  let decoded = key;
  try { decoded = decodeURIComponent(key); } catch { /* keep as is */ }
  const stem = `${BASE}/media${encodeURI(decoded.replace(/\.[^.]+$/, ''))}`;
  if (entry.svg) return { src: `${stem}.svg` };
  const fallback = entry.widths.filter((w) => w <= max).at(-1) ?? entry.widths[0];
  return {
    src: `${stem}-${fallback}.webp`,
    srcset: entry.widths.map((w) => `${stem}-${w}.webp ${w}w`).join(', '),
    width: entry.w ?? undefined,
    height: entry.h ?? undefined,
    alpha: entry.alpha,
  };
}

/** A single URL at roughly `width` pixels, for CSS backgrounds and social cards. */
export function mediaUrl(key: string | null | undefined, width = 1600): string | null {
  const r = resolveMedia(key, width);
  return r?.src ?? null;
}

export function hasMedia(key: string | null | undefined): boolean {
  return !!key && !!(media[key] ?? media[decodeURIComponent(key)]);
}
