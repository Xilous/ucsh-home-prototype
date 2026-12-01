/**
 * Entry point for every page. Page-specific modules load only where their markup exists.
 */
import { initMotion } from './motion';
import { initNav } from './nav';
import { initDialogs, openDialog } from './dialogs';
import { initSearch } from './search';
import { initForms } from './forms';

initMotion();
initNav();
initDialogs();
initSearch();
initForms();

const slider = document.querySelector<HTMLElement>('[data-hero-slider]');
if (slider) import('./hero-slider').then((m) => m.initHeroSlider(slider));

const finder = document.querySelector<HTMLElement>('[data-hardware-filter]');
if (finder) import('./hardware-filter').then((m) => m.initHardwareFilter(finder));

const galleries = document.querySelectorAll<HTMLElement>('[data-lightbox]');
if (galleries.length) import('./lightbox').then((m) => galleries.forEach((g) => m.initLightbox(g)));

// Site-wide notice (holiday hours and similar): once per visitor per notice id.
const notice = document.getElementById('site-notice') as HTMLDialogElement | null;
if (notice) {
  const key = `ucsh:notice:${notice.dataset.noticeId}`;
  let seen = false;
  try { seen = localStorage.getItem(key) === '1'; } catch { /* storage unavailable */ }
  if (!seen) {
    window.setTimeout(() => openDialog(notice), 1200);
    notice.addEventListener('dialog:closed', () => { try { localStorage.setItem(key, '1'); } catch { /* ignore */ } });
  }
}
