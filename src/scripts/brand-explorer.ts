/**
 * Brand explorer filtering, built on Motion's animateLayout:
 *  1. brands leaving the selection fade out,
 *  2. animateLayout re-flows the grid so the remaining cards glide to their new places and
 *     the filter pill (data-layout-id="brand-pill") slides to the chosen button,
 *  3. brands joining the selection fade in.
 * Under prefers-reduced-motion the grid and pill update instantly.
 */
import { animate, animateLayout } from 'motion';

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initBrandExplorer(root: HTMLElement) {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-filter]'));
  const grid = root.querySelector<HTMLElement>('[data-brand-grid]')!;
  const cards = Array.from(grid.querySelectorAll<HTMLElement>('.brand-card'));
  const status = root.querySelector<HTMLElement>('[data-brand-status]');
  let current = 'all';
  let busy: Promise<unknown> = Promise.resolve();

  const matches = (card: HTMLElement, filter: string) => filter === 'all' || (card.dataset.cats || '').split(' ').includes(filter);

  const movePill = (to: HTMLButtonElement) => {
    root.querySelector('[data-layout-id="brand-pill"]')?.remove();
    const pill = document.createElement('span');
    pill.className = 'brand-filter__pill';
    pill.setAttribute('data-layout-id', 'brand-pill');
    pill.setAttribute('aria-hidden', 'true');
    to.appendChild(pill);
  };

  const apply = async (filter: string, button: HTMLButtonElement) => {
    if (filter === current) return;
    current = filter;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    const leaving = cards.filter((c) => !c.hidden && !matches(c, filter));
    const entering = cards.filter((c) => c.hidden && matches(c, filter));
    const shown = cards.filter((c) => matches(c, filter)).length;
    if (status) status.textContent = `${shown} brand${shown === 1 ? '' : 's'} shown`;

    const update = () => {
      for (const c of cards) c.hidden = !matches(c, filter);
      movePill(button);
    };
    if (reduce()) { update(); return; }

    if (leaving.length) await animate(leaving, { opacity: 0 }, { duration: 0.16, ease: 'easeIn' });
    for (const c of entering) c.style.opacity = '0';
    await animateLayout(grid.parentElement!, update, { type: 'spring', visualDuration: 0.5, bounce: 0.12 });
    for (const c of leaving) c.style.opacity = '';
    if (entering.length) animate(entering, { opacity: [0, 1] }, { duration: 0.35, delay: (i: number) => i * 0.025 });
  };

  for (const b of buttons) {
    b.addEventListener('click', () => {
      // On phones the filters are one sideways row: bring the chosen one fully into view.
      const row = b.parentElement!;
      if (row.scrollWidth > row.clientWidth) {
        const left = b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
        row.scrollTo({ left, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
      // Queue clicks so a quick second click waits for the first re-flow.
      busy = busy.then(() => apply(b.dataset.filter!, b));
    });
  }
}
