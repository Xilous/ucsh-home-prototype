/**
 * Project rail: on wide screens, the section pins and vertical scroll drives a horizontal
 * track of projects (Motion's scroll-pinning pattern: a tall runway, a sticky viewport and a
 * scroll-linked transform, hardware-accelerated by ScrollTimeline where supported).
 *
 * On top of the pattern:
 *  - each image drifts inside its frame while its own panel crosses the screen
 *  - the panel in view is brought into focus and the counter follows it
 *  - keyboard focus moving into a panel scrolls the page to that panel
 *  - #project-N links (and the legacy /page/2/ URL, which redirects to #project-7) land on it
 *
 * Below 900px or under prefers-reduced-motion nothing pins; the markup is a stacked list
 * and the scope's cleanup removes every inline style. On phones (700px and below) the list is
 * a native sideways swipe row instead (global.css, .rail.is-swipe), and the counter and bar
 * follow the row's own scroll.
 */
import { animate, scroll, scopeMotion } from 'motion';

const pad = (n: number) => String(n).padStart(2, '0');
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function initProjectRail(rail: HTMLElement) {
  const runway = rail.querySelector<HTMLElement>('[data-rail-runway]')!;
  const track = rail.querySelector<HTMLElement>('[data-rail-track]')!;
  const panels = Array.from(rail.querySelectorAll<HTMLElement>('[data-rail-panel]'));
  const projectCount = rail.querySelectorAll('[data-rail-project]').length;
  const count = rail.querySelector<HTMLElement>('[data-rail-count]');
  const bar = rail.querySelector<HTMLElement>('[data-rail-progress]');
  let distance = 0;

  /** Page scroll position at which the track has travelled `x` pixels. */
  const scrollYFor = (x: number) => {
    const top = runway.getBoundingClientRect().top + window.scrollY;
    return top + clamp01(x / distance) * (runway.offsetHeight - window.innerHeight);
  };
  const gutter = () => parseFloat(getComputedStyle(track).paddingLeft) || 0;
  const scrollToPanel = (panel: HTMLElement) => {
    window.scrollTo({ top: scrollYFor(panel.offsetLeft - gutter()), behavior: 'instant' as ScrollBehavior });
  };

  const scope = scopeMotion(() => {
    rail.classList.add('is-pinned');
    // Travel exactly as far sideways as the page scrolls down: a 1:1 feel.
    distance = Math.max(0, track.scrollWidth - window.innerWidth);
    rail.style.setProperty('--rail-height', `${distance + window.innerHeight}px`);

    scroll(animate(track, { transform: ['translateX(0px)', `translateX(-${distance}px)`] }, { ease: 'linear' }), { target: runway });
    if (bar) scroll(animate(bar, { transform: ['scaleX(0)', 'scaleX(1)'] }, { ease: 'linear' }), { target: runway });

    // Each image drifts while its own panel is on screen, not across the whole runway.
    const vw = window.innerWidth;
    for (const panel of panels) {
      const img = panel.querySelector<HTMLElement>('.rail__media img');
      if (!img || !distance) continue;
      const start = clamp01((panel.offsetLeft - vw) / distance);
      const end = clamp01((panel.offsetLeft + panel.offsetWidth) / distance);
      if (end <= start) continue;
      const from = 'translateX(7%) scale(1.16)';
      const to = 'translateX(-7%) scale(1.16)';
      scroll(animate(img, { transform: [from, from, to, to] }, { ease: 'linear', times: [0, start, end, 1] }), { target: runway });
    }

    // Focus the panel whose left edge has crossed the first third of the screen.
    let active = -1;
    scroll((progress: number) => {
      const x = progress * distance + window.innerWidth * 0.34;
      let index = 0;
      for (let i = 0; i < panels.length; i++) if (panels[i].offsetLeft <= x) index = i;
      // The closing panel is narrower than the rest and never reaches the focal point.
      if (progress > 0.97) index = panels.length - 1;
      if (index === active) return;
      if (active >= 0) panels[active].removeAttribute('data-active');
      panels[index].setAttribute('data-active', '');
      active = index;
      if (count) count.textContent = pad(Math.min(index + 1, projectCount));
    }, { target: runway });

    const fromHash = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const panel = id ? rail.querySelector<HTMLElement>(`#${CSS.escape(id)}[data-rail-panel]`) : null;
      if (panel) requestAnimationFrame(() => scrollToPanel(panel));
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);

    // Tabbing into an off-screen panel brings it into view.
    const onFocus = (e: FocusEvent) => {
      const panel = (e.target as HTMLElement).closest<HTMLElement>('[data-rail-panel]');
      if (panel) scrollToPanel(panel);
    };
    rail.addEventListener('focusin', onFocus);

    return () => {
      window.removeEventListener('hashchange', fromHash);
      rail.removeEventListener('focusin', onFocus);
      rail.classList.remove('is-pinned');
      rail.style.removeProperty('--rail-height');
      for (const p of panels) p.removeAttribute('data-active');
    };
  }, { matchMedia: '>=900 motion' });

  // Phones: swipe through the projects sideways; the meter follows the row.
  scopeMotion(() => {
    rail.classList.add('is-swipe');
    const hint = rail.querySelector<HTMLElement>('.rail__hint');
    const hintText = hint?.textContent ?? '';
    if (hint) hint.textContent = 'Swipe to browse';
    const share = 1 / panels.length;
    scroll((progress: number) => {
      const index = Math.round(progress * (panels.length - 1));
      if (count) count.textContent = pad(Math.min(index + 1, projectCount));
      if (bar) bar.style.transform = `scaleX(${share + (1 - share) * progress})`;
    }, { container: track, axis: 'x' });
    // #project-N (and the legacy /page/2/ redirect) lands on that card.
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id ? rail.querySelector<HTMLElement>(`#${CSS.escape(id)}[data-rail-panel]`) : null;
    if (target) track.scrollLeft = target.offsetLeft - track.offsetLeft - gutter();
    return () => {
      rail.classList.remove('is-swipe');
      if (hint) hint.textContent = hintText;
      bar?.style.removeProperty('transform');
    };
  }, { matchMedia: '<=700' });

  // Panel widths follow the viewport, so a resize re-measures the travel.
  let timer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { if (scope.state === 'active') scope.refresh(); }, 180);
  });
}
