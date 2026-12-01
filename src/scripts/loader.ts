/**
 * Loading overlay. A new page opens behind an ink screen until what its first screen needs is
 * ready: the two web fonts and every image in the first viewport. Only then do the intro
 * animations start, so they play on a finished page instead of running, half-seen, while
 * images and fonts are still arriving.
 *
 * Built on Motion's "Loading overlay" example (a clip-path line reveal): a brass seam grows
 * from the centre with the real load progress, then the ink parts along it like a pair of
 * doors. The seam starts growing from CSS, so there is a sign of life before this script has
 * even loaded; the script takes it over from wherever the CSS animation has got to.
 *
 * Safety: the overlay only exists with html.motion, which the head script sets only when
 * motion is allowed, so without JavaScript or under prefers-reduced-motion it is never shown.
 * The page is never held longer than MAX_WAIT, and a fallback timer that unhides everything
 * stays armed until the doors have started to open, so an error here still ends with a
 * visible page.
 */
import { animate } from 'motion';

declare global {
  interface Window { __motionFallback?: number }
}

/** The longest the overlay waits for fonts and images, from the moment this script runs. */
const MAX_WAIT = 2400;
/** Loads that finish this quickly (a cached page) skip the seam and open at once. */
const INSTANT = 150;
/** The site's ease-out (motion.ts EASE), kept here so this module imports nothing of ours. */
const OPEN_EASE = [0.22, 1, 0.36, 1] as const;

let markRevealed!: () => void;
/** Resolves when the page comes into view: as the overlay opens, or at once without one. */
export const revealed = new Promise<void>((resolve) => { markRevealed = resolve; });

/** The ink layer as two doors with a gap of `gap` percent between them, centred. */
const doors = (gap: number) => {
  const l = 50 - gap / 2;
  const r = 50 + gap / 2;
  return `polygon(0% 0%, ${l}% 0%, ${l}% 100%, ${r}% 100%, ${r}% 0%, 100% 0%, 100% 100%, 0% 100%)`;
};

/** Images the visitor will see the moment the overlay opens. */
function firstScreenImages(): HTMLImageElement[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return Array.from(document.images).filter((img) => {
    const r = img.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return false;
    // Inactive hero slides and closed menus are laid out but hidden with visibility.
    return img.checkVisibility ? img.checkVisibility({ visibilityProperty: true }) : getComputedStyle(img).visibility !== 'hidden';
  });
}

/** The body and display families; italic and other weights load on their own when used. */
function fontsReady(): Promise<unknown> {
  if (!document.fonts) return Promise.resolve();
  return Promise.all([
    document.fonts.load('1em "Inter Variable"'),
    document.fonts.load('450 1em "Playfair Display Variable"'),
  ]).then(() => document.fonts.ready).catch(() => undefined);
}

export function initLoader() {
  const root = document.documentElement;
  const loader = document.querySelector<HTMLElement>('[data-loader]');
  const seam = loader?.querySelector<HTMLElement>('[data-loader-seam]');
  const door = loader?.querySelector<HTMLElement>('[data-loader-door]');

  // Take over the head script's fallback timer: re-arm it so it covers this wait.
  window.clearTimeout(window.__motionFallback);
  if (!loader || !seam || !door || !root.classList.contains('motion') || root.classList.contains('motion-fallback')) {
    loader?.remove();
    markRevealed();
    return;
  }
  window.__motionFallback = window.setTimeout(() => {
    root.classList.add('motion-fallback');
    markRevealed();
  }, MAX_WAIT + 1500);

  // Hand the seam from its CSS intro animation to Motion, starting from where it is now.
  const now = getComputedStyle(seam).transform;
  seam.style.animation = 'none';
  seam.style.transform = now && now !== 'none' ? now : 'scaleY(0)';

  const started = performance.now();
  let opened = false;

  const grow = (progress: number) => {
    animate(seam, { transform: `scaleY(${Math.max(progress, 0.08)})` }, { type: 'spring', stiffness: 500, damping: 40 });
  };

  const open = () => {
    if (opened) return;
    opened = true;
    window.clearTimeout(cap);
    const instant = performance.now() - started < INSTANT;
    // A slow load lets the seam reach full height before the doors part; a cached one opens straight away.
    const delay = instant ? 0 : 0.22;
    if (!instant) animate(seam, { transform: 'scaleY(1)' }, { type: 'spring', stiffness: 500, damping: 40 });
    animate(seam, { opacity: 0 }, { duration: 0.4, ease: 'easeOut', delay: delay + 0.1 });
    animate(door, { clipPath: [doors(0), doors(100)] }, { duration: 1.05, ease: OPEN_EASE, delay })
      .then(() => loader.remove());
    loader.style.pointerEvents = 'none';
    window.setTimeout(() => {
      window.clearTimeout(window.__motionFallback);
      markRevealed();
    }, delay * 1000);
  };
  const cap = window.setTimeout(open, MAX_WAIT);

  const tasks = [fontsReady(), ...firstScreenImages().map((img) => img.decode().catch(() => undefined))];
  let done = 0;
  for (const task of tasks) {
    task.then(() => {
      done += 1;
      if (opened) return;
      if (done === tasks.length) open();
      else grow(done / tasks.length);
    });
  }
}
