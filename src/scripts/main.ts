/**
 * Entry point for every page. Page-specific modules load only where their markup exists.
 */
import { initLoader } from './loader';
import { initMotion } from './motion';
import { initNav } from './nav';
import { initDialogs, openDialog } from './dialogs';
import { initSearch } from './search';
import { initForms } from './forms';
import { initSwipeRows } from './swipe';

// First, so it measures the first screen and starts waiting before anything else runs.
initLoader();
initMotion();
initNav();
initDialogs();
initSearch();
initForms();
initSwipeRows();

const slider = document.querySelector<HTMLElement>('[data-hero-slider]');
if (slider) import('./hero-slider').then((m) => m.initHeroSlider(slider));

const finder = document.querySelector<HTMLElement>('[data-hardware-filter]');
if (finder) import('./hardware-filter').then((m) => m.initHardwareFilter(finder));

const explorer = document.querySelector<HTMLElement>('[data-brand-explorer]');
if (explorer) import('./brand-explorer').then((m) => m.initBrandExplorer(explorer));

const steps = document.querySelectorAll<HTMLElement>('[data-sticky-steps]');
if (steps.length) import('./sticky-steps').then((m) => steps.forEach((s) => m.initStickySteps(s)));

const panels = document.querySelectorAll<HTMLElement>('[data-expand-panels]');
if (panels.length) import('./expand-panels').then((m) => panels.forEach((p) => m.initExpandPanels(p)));

const typers = document.querySelectorAll<HTMLElement>('[data-typer]');
if (typers.length) import('./typer').then((m) => typers.forEach((t) => m.initTyper(t)));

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
