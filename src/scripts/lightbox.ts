/**
 * Project galleries: a click opens the image full-screen; arrows, keys and swipe move
 * between images.
 */
import { animate } from 'motion';
import { openDialog } from './dialogs';
import { EASE } from './motion';

export function initLightbox(gallery: HTMLElement) {
  const dialog = document.getElementById(gallery.dataset.lightbox!) as HTMLDialogElement | null;
  if (!dialog) return;
  const items = Array.from(gallery.querySelectorAll<HTMLButtonElement>('[data-lightbox-item]'));
  const img = dialog.querySelector<HTMLImageElement>('[data-lightbox-img]')!;
  const caption = dialog.querySelector<HTMLElement>('[data-lightbox-caption]')!;
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;

  const show = async (i: number, dir = 0) => {
    index = (i + items.length) % items.length;
    const item = items[index];
    const thumb = item.querySelector('img');
    if (dir && !reduce()) await animate(img, { opacity: 0, transform: `translateX(${dir * -24}px)` }, { duration: 0.16 });
    img.src = item.dataset.full || thumb?.currentSrc || '';
    img.srcset = item.dataset.srcset || '';
    img.alt = thumb?.alt || '';
    caption.textContent = `${index + 1} / ${items.length}${item.dataset.caption ? ' — ' + item.dataset.caption : ''}`;
    if (!reduce()) animate(img, { opacity: [0, 1], transform: [`translateX(${dir * 24}px)`, 'translateX(0px)'] }, { duration: 0.45, ease: EASE });
  };

  items.forEach((item, i) => item.addEventListener('click', () => { show(i); openDialog(dialog, item); }));
  dialog.querySelector('[data-lightbox-prev]')?.addEventListener('click', () => show(index - 1, -1));
  dialog.querySelector('[data-lightbox-next]')?.addEventListener('click', () => show(index + 1, 1));
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(index + 1, 1);
    if (e.key === 'ArrowLeft') show(index - 1, -1);
  });
  let startX = 0;
  dialog.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  dialog.addEventListener('pointerup', (e) => {
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 60 && e.pointerType !== 'mouse') show(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
}
