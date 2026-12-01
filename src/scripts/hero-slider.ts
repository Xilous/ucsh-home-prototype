/**
 * Home hero: the legacy three-slide carousel, rebuilt.
 *  - autoplay with a visible progress bar per slide and a pause button (WCAG 2.2.2)
 *  - pauses on its pause button, with keyboard focus inside, off-screen or in a background tab
 *  - arrow keys and swipe; no autoplay under prefers-reduced-motion
 */
import { animate, inView, stagger, type AnimationPlaybackControls } from 'motion';
import { EASE } from './motion';
import { revealed } from './loader';

const DURATION = 7;

export function initHeroSlider(root: HTMLElement) {
  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-slide-to]'));
  const pauseBtn = root.querySelector<HTMLButtonElement>('[data-slide-pause]');
  const counter = root.querySelector<HTMLElement>('[data-slide-count]');
  const live = root.querySelector<HTMLElement>('[data-slide-live]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (slides.length < 2) return;

  let index = 0;
  let timer: AnimationPlaybackControls | null = null;
  let userPaused = reduce;
  const holds = new Set<string>();

  const setDot = (i: number, progress: number) => dots[i]?.style.setProperty('--progress', String(progress));

  const runTimer = () => {
    timer?.stop();
    setDot(index, 0);
    timer = animate(0, 1, {
      duration: DURATION,
      ease: 'linear',
      onUpdate: (p) => setDot(index, p),
      onComplete: () => go(index + 1, 'auto'),
    });
    if (userPaused || holds.size) timer.pause();
  };

  /** `first`: the page's opening slide, revealed by the loading overlay, so no wipe of its own. */
  const enter = (slide: HTMLElement, first = false) => {
    const img = slide.querySelector('img');
    const media = slide.querySelector<HTMLElement>('.hero-slide__media');
    const lines = slide.querySelectorAll<HTMLElement>('.line > span');
    const fades = slide.querySelectorAll<HTMLElement>('[data-slide-fade]');
    if (reduce) return;
    if (media && !first) animate(media, { clipPath: ['inset(0 0 0 100%)', 'inset(0 0 0 0%)'] }, { duration: 1.2, ease: EASE });
    if (img) animate(img, { transform: ['scale(1.18)', 'scale(1.04)'] }, { duration: DURATION + 1.5, ease: [0.16, 1, 0.3, 1] });
    animate(Array.from(lines), { transform: ['translateY(110%)', 'translateY(0%)'] }, { duration: 1.05, ease: EASE, delay: stagger(0.09, { startDelay: 0.35 }) });
    animate(Array.from(fades), { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0px)'] }, { duration: 0.8, ease: EASE, delay: stagger(0.08, { startDelay: 0.55 }) });
  };

  const go = (to: number, reason: 'auto' | 'user' = 'user') => {
    const next = (to + slides.length) % slides.length;
    if (next === index) return;
    const prev = slides[index];
    const incoming = slides[next];
    prev.style.zIndex = '1';
    incoming.style.zIndex = '2';
    incoming.setAttribute('data-active', '');
    incoming.removeAttribute('aria-hidden');
    incoming.inert = false;
    prev.setAttribute('aria-hidden', 'true');
    prev.inert = true;
    setDot(index, 0);
    dots[index]?.setAttribute('aria-current', 'false');
    index = next;
    dots[index]?.setAttribute('aria-current', 'true');
    if (counter) counter.textContent = String(index + 1).padStart(2, '0');
    if (live && reason === 'user') live.textContent = `Slide ${index + 1} of ${slides.length}: ${incoming.dataset.label || ''}`;
    enter(incoming);
    // The outgoing slide stays visible underneath until the wipe finishes.
    window.setTimeout(() => { if (slides[index] !== prev) { prev.removeAttribute('data-active'); prev.style.zIndex = ''; } }, reduce ? 0 : 1250);
    runTimer();
  };

  const hold = (key: string, on: boolean) => {
    on ? holds.add(key) : holds.delete(key);
    if (!timer) return;
    if (holds.size || userPaused) timer.pause();
    else timer.play();
  };

  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  pauseBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
    pauseBtn.setAttribute('aria-label', userPaused ? 'Play slideshow' : 'Pause slideshow');
    pauseBtn.querySelector('[data-icon-pause]')?.toggleAttribute('hidden', userPaused);
    pauseBtn.querySelector('[data-icon-play]')?.toggleAttribute('hidden', !userPaused);
    hold('user', false);
  });
  // No pause on hover: the hero fills the first screen, so the pointer is nearly always over
  // it and the slideshow would never advance. Keyboard focus inside it does pause it (a
  // keyboard user is reading or about to activate a slide); a mouse click on a slide button
  // leaves focus there but is not :focus-visible, so it does not.
  root.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible')) hold('focus', true); });
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget as Node)) hold('focus', false); });
  root.addEventListener('pointerdown', () => hold('focus', false));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
  });
  document.addEventListener('visibilitychange', () => hold('tab', document.hidden));
  inView(root, () => { hold('offscreen', false); return () => hold('offscreen', true); });

  // Swipe.
  let startX = 0;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') startX = e.clientX; });
  root.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' || !startX) return;
    const dx = e.clientX - startX;
    startX = 0;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
  });

  slides.forEach((s, i) => { if (i !== 0) { s.setAttribute('aria-hidden', 'true'); s.inert = true; } });
  // The first slide's entrance and its seven seconds start when the page is uncovered.
  // (An arrow key pressed while the page was still covered may already have moved it on.)
  revealed.then(() => {
    enter(slides[index], true);
    if (!timer) runTimer();
  });
}
