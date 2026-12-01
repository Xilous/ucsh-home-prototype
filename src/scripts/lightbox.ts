/**
 * Project galleries: a click opens the image full-screen with a shared-element zoom. The photo
 * flies from its thumbnail into place, its square crop opening out to the whole picture, while
 * the dark stage fades up behind it; closing flies it back into whichever thumbnail is current.
 * Arrows, keys and swipe move between images.
 *
 * The zoom is a FLIP: the image is laid out at its final size first, then animated from a
 * transform that puts it over the thumbnail. The thumbnail shows the picture cover-cropped, so
 * the flight starts at the cover scale with a clip-path inset to the thumbnail's window.
 */
import { animate } from 'motion';
import { openDialog, setDialogExit } from './dialogs';
import { EASE } from './motion';

const ZOOM_IN = { type: 'spring', visualDuration: 0.55, bounce: 0.1 } as const;
const ZOOM_OUT = { type: 'spring', visualDuration: 0.42, bounce: 0 } as const;
const PANEL_CLEAR = 'rgba(10, 10, 9, 0)';
const PANEL_DARK = 'rgba(10, 10, 9, 0.97)';
const AT_REST = { transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px round 2px)' };

export function initLightbox(gallery: HTMLElement) {
  const dialog = document.getElementById(gallery.dataset.lightbox!) as HTMLDialogElement | null;
  if (!dialog) return;
  dialog.dataset.dialogAnimate = 'custom';
  const items = Array.from(gallery.querySelectorAll<HTMLButtonElement>('[data-lightbox-item]'));
  const panel = dialog.querySelector<HTMLElement>('.dialog__panel')!;
  const stage = dialog.querySelector<HTMLElement>('.lightbox__stage')!;
  const img = dialog.querySelector<HTMLImageElement>('[data-lightbox-img]')!;
  const caption = dialog.querySelector<HTMLElement>('[data-lightbox-caption]')!;
  const chrome = Array.from(dialog.querySelectorAll<HTMLElement>('.lightbox__nav, .lightbox__caption, [data-dialog-close]'));
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;
  let token = 0;

  const thumbOf = (i: number) => items[i]?.querySelector('img') ?? null;

  /** Sizes the image to fit the stage at its aspect ratio, so its box is final before the full file loads. */
  const fit = () => {
    const thumb = thumbOf(index);
    const cs = getComputedStyle(stage);
    const w = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const ratio = thumb?.naturalWidth ? thumb.naturalWidth / thumb.naturalHeight : 3 / 2;
    const width = Math.max(0, Math.min(w, h * ratio));
    img.style.width = `${width}px`;
    img.style.height = `${width / ratio}px`;
  };

  /** Shows the thumbnail's file at once (already loaded), then swaps in the full one when decoded. */
  const load = (item: HTMLElement, thumb: HTMLImageElement | null) => {
    const mine = ++token;
    img.src = thumb?.currentSrc || item.dataset.full || '';
    img.alt = thumb?.alt || '';
    const full = new Image();
    full.sizes = '100vw';
    if (item.dataset.srcset) full.srcset = item.dataset.srcset;
    full.src = item.dataset.full || '';
    full.decode().then(() => { if (mine === token) img.src = full.currentSrc || full.src; }).catch(() => undefined);
  };

  /** The transform and clip that lay the full-size image exactly over a thumbnail. */
  const overThumbnail = (i: number) => {
    const item = items[i];
    const thumb = thumbOf(i);
    if (!item || !thumb?.naturalWidth) return null;
    const s = item.getBoundingClientRect();
    const t = img.getBoundingClientRect();
    if (!t.width || s.bottom < 0 || s.top > window.innerHeight) return null;
    const ratio = thumb.naturalWidth / thumb.naturalHeight;
    // The whole picture's width as the thumbnail draws it (object-fit: cover).
    const k = Math.max(s.width, s.height * ratio) / t.width;
    const dx = s.left + s.width / 2 - (t.left + t.width / 2);
    const dy = s.top + s.height / 2 - (t.top + t.height / 2);
    // The thumbnail's window onto the picture, in the image's own unscaled box.
    const insetX = Math.max(0, (t.width - s.width / k) / 2);
    const insetY = Math.max(0, (t.height - s.height / k) / 2);
    const radius = (parseFloat(getComputedStyle(item).borderTopLeftRadius) || 0) / k;
    return {
      transform: `translate(${dx}px, ${dy}px) scale(${k})`,
      clipPath: `inset(${insetY}px ${insetX}px round ${radius}px)`,
    };
  };

  const present = (i: number) => {
    thumbOf(index)?.style.removeProperty('visibility');
    index = (i + items.length) % items.length;
    const item = items[index];
    const thumb = thumbOf(index);
    // The thumbnail is "in flight" while the lightbox is open; hide it so the image returns to an empty slot.
    thumb?.style.setProperty('visibility', 'hidden');
    load(item, thumb);
    fit();
    caption.textContent = `${index + 1} / ${items.length}${item.dataset.caption ? ' — ' + item.dataset.caption : ''}`;
  };

  const step = async (dir: 1 | -1) => {
    if (reduce()) return present(index + dir);
    await animate(img, { opacity: 0, transform: `translateX(${dir * -24}px)` }, { duration: 0.16 });
    present(index + dir);
    animate(img, { opacity: [0, 1], transform: [`translateX(${dir * 24}px)`, 'translateX(0px)'] }, { duration: 0.45, ease: EASE });
  };

  /** Clears what the flights leave inline (Motion commits an animation's last frame to style). */
  const clearStyles = () => {
    for (const el of [img, panel, ...chrome]) {
      el.getAnimations().forEach((a) => a.cancel());
      el.style.removeProperty('transform');
      el.style.removeProperty('clip-path');
      el.style.removeProperty('opacity');
      el.style.removeProperty('background-color');
    }
  };

  items.forEach((item, i) => item.addEventListener('click', () => {
    clearStyles();
    openDialog(dialog, item);
    present(i);
    if (reduce()) return;
    const from = overThumbnail(i);
    animate(panel, { backgroundColor: [PANEL_CLEAR, PANEL_DARK] }, { duration: 0.45, ease: 'easeOut' });
    animate(chrome, { opacity: [0, 1] }, { duration: 0.35, delay: 0.18 });
    if (from) animate(img, { opacity: 1, transform: [from.transform, AT_REST.transform], clipPath: [from.clipPath, AT_REST.clipPath] }, ZOOM_IN);
    else animate(img, { opacity: [0, 1], transform: ['scale(0.96)', 'scale(1)'] }, { duration: 0.45, ease: EASE });
  }));

  // Closing flies the image back into its thumbnail when that is on screen; otherwise the
  // standard dialog exit runs.
  setDialogExit(dialog, () => {
    const to = overThumbnail(index);
    if (!to) return undefined;
    animate(chrome, { opacity: 0 }, { duration: 0.15 });
    animate(panel, { backgroundColor: PANEL_CLEAR }, { duration: 0.32, ease: 'easeIn' });
    return animate(img, to, ZOOM_OUT);
  });
  dialog.addEventListener('dialog:closed', () => {
    token++;
    thumbOf(index)?.style.removeProperty('visibility');
    // After the frame in which Motion commits the flight's final values.
    requestAnimationFrame(() => { if (!dialog.open) clearStyles(); });
  });

  window.addEventListener('resize', () => { if (dialog.open) fit(); });
  dialog.querySelector('[data-lightbox-prev]')?.addEventListener('click', () => step(-1));
  dialog.querySelector('[data-lightbox-next]')?.addEventListener('click', () => step(1));
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  let startX = 0;
  dialog.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  dialog.addEventListener('pointerup', (e) => {
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 60 && e.pointerType !== 'mouse') step(dx < 0 ? 1 : -1);
  });
}
