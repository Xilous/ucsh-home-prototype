const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefixes a root-relative site path with the configured base path. */
export function href(path: string | null | undefined): string {
  if (!path) return BASE + '/';
  if (/^(https?:|mailto:|tel:|#|data:)/.test(path)) return path;
  return BASE + (path.startsWith('/') ? path : '/' + path);
}

/** True when `path` (no base) is the current page or one of its ancestors. */
export function isActive(current: string, path: string): boolean {
  const here = current.replace(BASE, '') || '/';
  if (path === '/') return here === '/';
  return here.startsWith(path.split('#')[0]);
}

export function isExternal(path: string): boolean {
  return /^https?:/.test(path);
}
