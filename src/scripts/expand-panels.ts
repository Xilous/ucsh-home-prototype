/**
 * Expanding panels: the hovered or focused panel springs open, its siblings narrow.
 * Motion animates each panel's flex-grow with a spring, so an interrupted hover settles
 * naturally. Wide screens with motion allowed only; otherwise panels are a stacked list
 * with everything visible.
 */
import { animate, scopeMotion } from 'motion';

export function initExpandPanels(root: HTMLElement) {
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-panel]'));
  scopeMotion(() => {
    root.classList.add('is-interactive');
    let active = -1;
    const open = (index: number) => {
      if (index === active) return;
      active = index;
      panels.forEach((p, i) => {
        p.toggleAttribute('data-open', i === index);
        animate(p, { flexGrow: i === index ? 3.2 : 1 }, { type: 'spring', visualDuration: 0.6, bounce: 0 });
      });
    };
    panels.forEach((p, i) => {
      p.addEventListener('pointerenter', () => open(i));
      p.addEventListener('focusin', () => open(i));
    });
    open(0);
    return () => {
      root.classList.remove('is-interactive');
      for (const p of panels) p.removeAttribute('data-open');
    };
  }, { matchMedia: '>=900 motion' });
}
