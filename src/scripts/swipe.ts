/**
 * Swipe rows on phones. CSS turns a .rail-m grid into a sideways scroll-snap row with the next
 * card peeking in (global.css); this fills the progress line under it as the row scrolls, using
 * Motion's scroll() on the row as its own container. Above 700px the row is an ordinary grid
 * and does not scroll, so the line never moves (and is hidden).
 */
import { scroll } from 'motion';

export function initSwipeRows() {
  for (const row of Array.from(document.querySelectorAll<HTMLElement>('.rail-m'))) {
    const bar = row.nextElementSibling?.matches('.rail-m__progress') ? row.nextElementSibling.querySelector<HTMLElement>('i') : null;
    if (!bar) continue;
    // The line starts at one card's share, so it reads as "1 of n" before any swipe.
    const share = 1 / Math.max(row.children.length, 1);
    scroll((progress: number) => {
      bar.style.transform = `scaleX(${share + (1 - share) * progress})`;
    }, { container: row, axis: 'x' });
  }
}
