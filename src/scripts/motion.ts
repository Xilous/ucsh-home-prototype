/**
 * Site-wide motion: scroll reveals, split headlines, parallax, counters, tactile presses,
 * and the header's solid/hidden states.
 *
 * Everything decorative runs inside one scopeMotion with matchMedia "motion", so it only
 * runs when the visitor has no reduced-motion preference, and Motion restores inline styles
 * if that preference changes mid-visit. The header logic runs either way because it carries
 * state (solid background), not decoration.
 *
 * Entrance animations wait for the loading overlay (loader.ts) to open, so the ones in the
 * first screen play where the visitor can see them rather than underneath it.
 */
import { animate, hover, inView, scroll, stagger, press, scopeMotion, type MotionScope } from 'motion';
import { revealed } from './loader';
import { initMarquee } from './marquee';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** How far below its mask a split word starts. Clears the mask's bottom padding at any line height. */
const SPLIT_FROM = 'translateY(120%)';

/**
 * The mask reveal, top to bottom. Both states trace the element's whole outline (the hidden
 * one through a zero-width spike down the left edge), so IntersectionObserver, which measures
 * a target through its own clip-path, always sees the full element. See global.css.
 */
const MASK_HIDDEN = 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%, 0% 100%, 0% 0%)';
const MASK_SHOWN = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 100%, 0% 100%)';

/** Wraps each word of an element's text in masks so lines can rise into place. */
function splitWords(el: HTMLElement): HTMLElement[] {
  const words: HTMLElement[] = [];
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
          const outer = document.createElement('span');
          outer.className = 'split-w';
          const inner = document.createElement('span');
          inner.textContent = part;
          outer.append(inner);
          frag.append(outer);
          words.push(inner);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !(child as Element).matches('br')) {
        walk(child);
      }
    }
  };
  walk(el);
  return words;
}

/** Splits every [data-split] headline once and puts its words in their hidden start state. */
function splitHeadlines() {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-split]')).map((el) => {
    // Setup runs again if the motion preference changes back; a headline is split only once.
    const words = el.querySelector('.split-w')
      ? Array.from(el.querySelectorAll<HTMLElement>('.split-w > span'))
      : splitWords(el);
    // The hidden start state comes from CSS (html.motion [data-split][data-revealed]).
    el.setAttribute('data-revealed', '');
    return { el, words };
  });
}

function initReveals(scope: MotionScope) {
  // Split now, while the overlay still covers the page, so nothing reflows once it opens.
  const headlines = splitHeadlines();
  revealed.then(scope.bind(() => {
    if (scope.state !== 'active') return;
    initEntrances(headlines);
    initCounters();
  }));
}

function initEntrances(headlines: { el: HTMLElement; words: HTMLElement[] }[]) {
  inView('[data-reveal]', (el) => {
    const node = el as HTMLElement;
    const delay = Number(node.dataset.delay || 0);
    if (node.dataset.reveal === 'mask') {
      animate(node, { clipPath: [MASK_HIDDEN, MASK_SHOWN] }, { duration: 1.15, ease: EASE, delay })
        // A finished mask is a clip-path all the same: drop it so it cannot crop shadows or
        // hovers. A frame later, because Motion writes the last keyframe to style after the
        // promise settles.
        .then(() => requestAnimationFrame(() => { node.style.clipPath = 'none'; }));
      const img = node.querySelector('img');
      if (img) animate(img, { transform: ['scale(1.16)', 'scale(1)'] }, { duration: 1.8, ease: EASE, delay });
    } else {
      animate(node, { opacity: [0, 1], transform: ['translateY(28px)', 'translateY(0px)'] }, { duration: 0.9, ease: EASE, delay });
    }
    node.setAttribute('data-revealed', '');
  }, { margin: '0px 0px -10% 0px' });

  inView('[data-reveal-group]', (el) => {
    const node = el as HTMLElement;
    const items = Array.from(node.children) as HTMLElement[];
    animate(items, { opacity: [0, 1], transform: ['translateY(24px)', 'translateY(0px)'] }, { duration: 0.8, ease: EASE, delay: stagger(Number(node.dataset.stagger || 0.07)) });
    node.setAttribute('data-revealed', '');
  }, { margin: '0px 0px -8% 0px' });

  for (const { el, words } of headlines) {
    inView(el, () => {
      animate(words, { transform: [SPLIT_FROM, 'translateY(0%)'] }, { duration: 1, ease: EASE, delay: stagger(0.045, { startDelay: Number(el.dataset.delay || 0) }) })
        // Once the words have risen, drop the masks: italics and swashes reach past a word's
        // box, and a mask left in place would keep cropping them.
        .then(() => el.setAttribute('data-settled', ''));
    });
  }
}

function initParallax() {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'))) {
    const amount = Number(el.dataset.parallax || 12);
    const target = (el.closest('[data-parallax-root]') as HTMLElement) || el.parentElement!;
    const anchored = el.dataset.parallaxFrom === 'top';
    scroll(
      animate(el, { transform: anchored ? ['translateY(0%)', `translateY(${amount}%)`] : [`translateY(-${amount / 2}%)`, `translateY(${amount / 2}%)`] }, { ease: 'linear' }),
      { target, offset: anchored ? ['start start', 'end start'] : ['start end', 'end start'] },
    );
  }
}

function initCounters() {
  inView('[data-count]', (el) => {
    const node = el as HTMLElement;
    const to = Number(node.dataset.count);
    const suffix = node.dataset.suffix || '';
    const grouped = node.dataset.group !== 'false';
    const fmt = (v: number) => (grouped ? Math.round(v).toLocaleString('en-CA') : String(Math.round(v))) + suffix;
    animate(Number(node.dataset.from || 0), to, { duration: 1.8, ease: EASE, onUpdate: (v) => { node.textContent = fmt(v); } });
  });
}

function initPress() {
  press('.btn, .tile, .icon-btn, .chip', (el) => {
    animate(el, { scale: 0.97 }, { type: 'spring', visualDuration: 0.15, bounce: 0 });
    return () => animate(el, { scale: 1 }, { type: 'spring', visualDuration: 0.35, bounce: 0.35 });
  });
}

/**
 * Photo cards (overlay tiles, mega menu features): under a mouse, the photo drifts a few
 * pixels against the pointer on a soft spring, as if seen through a window, and settles back
 * on leave. The hover zoom moves here from CSS so the two transforms compose (global.css
 * turns the CSS transform transition off for these when this runs).
 */
const DRIFT = 14;
function initPointerDrift() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const spring = { type: 'spring', stiffness: 140, damping: 22 } as const;
  hover('.tile--overlay, .mega__feature', (card) => {
    const img = card.querySelector('img');
    if (!img) return;
    const move = (e: PointerEvent) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      animate(img, { x: -x * DRIFT, y: -y * DRIFT, scale: 1.08 }, spring);
    };
    card.addEventListener('pointermove', move);
    animate(img, { scale: 1.08 }, spring);
    return () => {
      card.removeEventListener('pointermove', move);
      animate(img, { x: 0, y: 0, scale: 1 }, { type: 'spring', stiffness: 90, damping: 20 });
    };
  });
}

/** Header: solid once the page scrolls, hidden while scrolling down, back on scroll up. */
function initHeader() {
  const header = document.querySelector<HTMLElement>('.site-header');
  if (!header) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let last = window.scrollY;
  let hidden = false;
  let state = '';
  scroll((_progress: number, info: { y: { current: number } }) => {
    const y = info.y.current;
    const next = y > 32 ? 'solid' : 'top';
    if (next !== state) { state = next; header.dataset.state = next; }
    const delta = y - last;
    last = y;
    if (header.dataset.menuOpen === 'true' || document.body.dataset.lockHeader === 'true') return;
    const hide = y > 420 && delta > 6;
    const show = delta < -6 || y < 420;
    if (hide && !hidden) {
      hidden = true;
      animate(header, { transform: 'translateY(-100%)' }, { duration: reduce.matches ? 0 : 0.4, ease: EASE });
    } else if (show && hidden) {
      hidden = false;
      animate(header, { transform: 'translateY(0%)' }, { duration: reduce.matches ? 0 : 0.55, ease: EASE });
    }
  });
}

export function initMotion() {
  // If the visitor turns on reduced motion mid-visit, Motion cancels the scope below and
  // restores inline styles; dropping the class makes sure nothing stays in a hidden start state.
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', () => {
    if (reduce.matches) document.documentElement.classList.replace('motion', 'motion-fallback');
  });
  initHeader();
  scopeMotion((scope) => {
    initReveals(scope);
    initParallax();
    initPress();
    initPointerDrift();
    for (const m of Array.from(document.querySelectorAll<HTMLElement>('[data-marquee]'))) initMarquee(m);
  }, { matchMedia: 'motion' });
}
