/**
 * Loading overlay. A new page opens behind an ink screen until what its first screen needs is
 * ready: the two web fonts and every image in the first viewport. Only then do the intro
 * animations start, so they play on a finished page instead of running, half-seen, while
 * images and fonts are still arriving.
 *
 * Built on Motion's "Loading overlay" example (a line reveal): a brass seam grows from the
 * centre with the real load progress, then the ink opens along it as a pair of sliding doors,
 * each marked only by a small brass circle beside the seam.
 * The seam starts growing from CSS, so there is a sign of life before this script has
 * even loaded; the script takes it over from wherever the CSS animation has got to. The
 * sequence has a minimum pace (see Pacing below), so a fast load still reads as a deliberate
 * opening rather than a flash.
 *
 * Safety: the overlay only exists with html.motion, which the head script sets only when
 * motion is allowed, so without JavaScript or under prefers-reduced-motion it is never shown.
 * The page is never held longer than MAX_WAIT, and a fallback timer that unhides everything
 * stays armed until the doors have started to open, so an error here still ends with a
 * visible page.
 */
import { animate } from 'motion';

declare global {
  interface Window {
    __motionFallback?: number;
    /** Set by the head script, which holds scrolling while the overlay is shut. */
    __releaseScroll?: () => void;
  }
}

/** The longest the overlay waits for fonts and images, from the moment this script runs. */
const MAX_WAIT = 2400;

/*
 * Pacing. However fast the page loads, the sequence never runs quicker than this: a cached
 * page used to flash the ink and snap open in a fifth of a second, which disoriented more
 * than it helped. Times in seconds.
 */
/** The seam never reaches full height sooner than this after the script starts. */
const SEAM_MIN = 0.75;
/** Its last stretch to full height always takes at least this long, so it never jumps. */
const SEAM_FINISH = 0.45;
/** A beat at full height before the doors move. */
const HOLD = 0.12;
/** The doors' opening: a slow start, a decisive middle and a long settle. */
const DOORS = 1.25;
const DOORS_EASE = [0.5, 0, 0.1, 1] as const;
/** Entrance animations start once the doors have visibly parted (about a sixth open). */
const REVEAL_AFTER = 0.3;
/**
 * Scrolling is held until the doors are about 70% open: the page is plainly visible by then,
 * and holding it through the doors' slow settle would feel like the page had frozen.
 */
const SCROLL_AFTER = 0.55;

const releaseScroll = () => window.__releaseScroll?.();

let markRevealed!: () => void;
/** Resolves when the page comes into view: as the overlay opens, or at once without one. */
export const revealed = new Promise<void>((resolve) => { markRevealed = resolve; });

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
  const [left, right] = Array.from(loader?.querySelectorAll<HTMLElement>('[data-loader-door]') ?? []);

  // Take over the head script's fallback timer: re-arm it so it covers this wait.
  window.clearTimeout(window.__motionFallback);
  if (!loader || !seam || !left || !right || !root.classList.contains('motion') || root.classList.contains('motion-fallback')) {
    loader?.remove();
    releaseScroll();
    markRevealed();
    return;
  }
  window.__motionFallback = window.setTimeout(() => {
    root.classList.add('motion-fallback');
    releaseScroll();
    markRevealed();
  }, MAX_WAIT + (SEAM_MIN + HOLD + SCROLL_AFTER) * 1000 + 1750);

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
    // The seam finishes its climb, at the pace SEAM_MIN and SEAM_FINISH allow, holds, and only
    // then do the doors part.
    const elapsed = (performance.now() - started) / 1000;
    const climb = Math.max(SEAM_FINISH, SEAM_MIN - elapsed);
    const climbed = animate(seam, { transform: 'scaleY(1)' }, { duration: climb, ease: 'easeInOut' });
    // The doors wait for the climb to actually finish (it can start a frame late), with a timer
    // in case its promise never settles.
    let parted = false;
    const part = () => {
      if (parted) return;
      parted = true;
      animate(seam, { opacity: 0 }, { duration: 0.5, ease: 'easeOut', delay: HOLD + 0.15 });
      // Lets the doors' edge shadows fade in once there is page between them (global.css).
      loader.classList.add('is-opening');
      const slide = { duration: DOORS, ease: DOORS_EASE, delay: HOLD };
      animate(left, { transform: ['translateX(0%)', 'translateX(-100%)'] }, slide);
      animate(right, { transform: ['translateX(0%)', 'translateX(100%)'] }, slide)
        .then(() => loader.remove());
      // Clicks stay blocked until the doors actually move.
      window.setTimeout(() => { loader.style.pointerEvents = 'none'; }, HOLD * 1000);
      window.setTimeout(markRevealed, (HOLD + REVEAL_AFTER) * 1000);
      window.setTimeout(() => {
        window.clearTimeout(window.__motionFallback);
        releaseScroll();
      }, (HOLD + SCROLL_AFTER) * 1000);
    };
    climbed.then(part, part);
    window.setTimeout(part, climb * 1000 + 250);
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
