/**
 * Sticky scroll story: a pinned media frame beside a column of steps. As each step reaches
 * the middle of the screen it becomes current, and its image is revealed over the previous
 * one with a clip-path wipe while the image settles from a slight zoom. A progress line
 * fills with the scroll through the steps (scroll(), hardware-accelerated where supported).
 *
 * Without motion the current image simply switches; on narrow screens each step shows its
 * own image inline and the pinned frame is hidden by CSS.
 */
import { animate, inView, scroll, scopeMotion } from 'motion';
import { EASE } from './motion';

export function initStickySteps(root: HTMLElement) {
  const steps = Array.from(root.querySelectorAll<HTMLElement>('[data-step]'));
  const frames = Array.from(root.querySelectorAll<HTMLElement>('[data-step-media]'));
  const bar = root.querySelector<HTMLElement>('[data-steps-progress]');
  const list = root.querySelector<HTMLElement>('[data-steps-list]');
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 0;

  const activate = (index: number) => {
    if (index === current) return;
    const forward = index > current;
    const prev = frames[current];
    const next = frames[index];
    steps[current]?.removeAttribute('aria-current');
    steps[index]?.setAttribute('aria-current', 'step');
    current = index;
    if (!next) return;
    for (const f of frames) f.style.zIndex = f === next ? '2' : f === prev ? '1' : '0';
    next.setAttribute('data-active', '');
    if (reduce()) { frames.forEach((f) => f !== next && f.removeAttribute('data-active')); return; }
    const img = next.querySelector('img');
    animate(next, { clipPath: [forward ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)', 'inset(0% 0 0% 0)'] }, { duration: 0.9, ease: EASE })
      .then(() => { if (frames[current] === next) frames.forEach((f) => f !== next && f.removeAttribute('data-active')); });
    if (img) animate(img, { transform: ['scale(1.12)', 'scale(1)'] }, { duration: 1.4, ease: EASE });
  };

  steps[0]?.setAttribute('aria-current', 'step');
  frames[0]?.setAttribute('data-active', '');
  // A step becomes current whenever it crosses the middle band of the viewport, in either
  // direction. inView stops watching an element after its first entry unless the callback
  // returns a function, so it returns one: without it, scrolling back up changed nothing and
  // the frame stayed on the last image.
  steps.forEach((step, i) => inView(step, () => { activate(i); return () => {}; }, { margin: '-45% 0px -45% 0px' }));

  if (bar && list) {
    scopeMotion(() => {
      scroll(animate(bar, { transform: ['scaleY(0)', 'scaleY(1)'] }, { ease: 'linear' }), { target: list, offset: ['start center', 'end center'] });
    }, { matchMedia: 'motion' });
  }
}
