/**
 * Desktop mega menus (hover intent, click and keyboard) and the full-screen mobile menu.
 */
import { animate, stagger } from 'motion';
import { EASE } from './motion';

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initMega(header: HTMLElement) {
  const triggers = Array.from(header.querySelectorAll<HTMLButtonElement>('[data-mega-trigger]'));
  const backdrop = document.querySelector<HTMLElement>('.mega-backdrop');
  let current: HTMLButtonElement | null = null;
  let openTimer = 0;
  let closeTimer = 0;
  const panelOf = (t: HTMLButtonElement) => document.getElementById(t.getAttribute('aria-controls')!)!;

  const open = (t: HTMLButtonElement) => {
    window.clearTimeout(closeTimer);
    if (current === t) return;
    const switching = !!current;
    if (current) close(current, true);
    current = t;
    const panel = panelOf(t);
    t.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    header.dataset.menuOpen = 'true';
    if (backdrop) { backdrop.hidden = false; if (!switching && !reduce()) animate(backdrop, { opacity: [0, 1] }, { duration: 0.3 }); }
    if (!reduce()) {
      animate(panel, { opacity: [switching ? 0.6 : 0, 1], transform: ['translateY(-6px)', 'translateY(0px)'] }, { duration: 0.35, ease: EASE });
      const items = panel.querySelectorAll<HTMLElement>('[data-mega-item]');
      animate(Array.from(items), { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)'] }, { duration: 0.45, ease: EASE, delay: stagger(0.025, { startDelay: 0.04 }) });
    }
  };
  const close = (t: HTMLButtonElement, instant = false) => {
    const panel = panelOf(t);
    t.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    if (current === t) current = null;
    if (!instant) {
      header.dataset.menuOpen = 'false';
      if (backdrop) backdrop.hidden = true;
    }
  };
  const closeAll = () => { if (current) close(current); };

  for (const t of triggers) {
    const li = t.closest('li')!;
    t.addEventListener('click', () => (current === t ? close(t) : open(t)));
    // Hover intent: a short delay so passing over the bar does not flash menus.
    li.addEventListener('pointerenter', (e) => {
      if ((e as PointerEvent).pointerType !== 'mouse') return;
      window.clearTimeout(openTimer);
      openTimer = window.setTimeout(() => open(t), current ? 0 : 90);
    });
    li.addEventListener('pointerleave', (e) => {
      if ((e as PointerEvent).pointerType !== 'mouse') return;
      window.clearTimeout(openTimer);
      closeTimer = window.setTimeout(() => { if (current === t) close(t); }, 220);
    });
    const panel = panelOf(t);
    panel.addEventListener('pointerenter', () => window.clearTimeout(closeTimer));
    panel.addEventListener('pointerleave', (e) => {
      if ((e as PointerEvent).pointerType !== 'mouse') return;
      closeTimer = window.setTimeout(() => { if (current === t) close(t); }, 220);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) { const t = current; close(t); t.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (current && !(e.target as HTMLElement).closest('.site-header')) closeAll();
  });
  // Moving keyboard focus out of an open menu closes it.
  header.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as HTMLElement | null;
    if (current && next && !header.contains(next)) closeAll();
  });
  backdrop?.addEventListener('click', closeAll);
}

function initMobile() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-mobile-open]');
  const nav = document.getElementById('mobile-nav');
  if (!toggle || !nav) return;
  const closeBtn = nav.querySelector<HTMLButtonElement>('[data-mobile-close]');

  const open = () => {
    nav.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.dataset.menuOpen = '';
    closeBtn?.focus();
    if (reduce()) return;
    const r = toggle.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    animate(nav, { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(150% at ${cx}px ${cy}px)`] }, { duration: 0.7, ease: EASE });
    animate(Array.from(nav.querySelectorAll<HTMLElement>('.mobile-nav__list > li, .mobile-nav__foot > *')), { opacity: [0, 1], transform: ['translateY(18px)', 'translateY(0px)'] }, { duration: 0.6, ease: EASE, delay: stagger(0.045, { startDelay: 0.15 }) });
  };
  const close = async () => {
    toggle.setAttribute('aria-expanded', 'false');
    if (!reduce()) {
      const r = toggle.getBoundingClientRect();
      await animate(nav, { clipPath: `circle(0px at ${r.left + r.width / 2}px ${r.top + r.height / 2}px)` }, { duration: 0.45, ease: [0.4, 0, 0.2, 1] });
    }
    nav.hidden = true;
    nav.style.clipPath = '';
    document.documentElement.style.overflow = '';
    delete document.documentElement.dataset.menuOpen;
    toggle.focus();
  };
  toggle.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);
  nav.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  nav.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (a && a.getAttribute('href')?.includes('#')) close();
  });

  for (const btn of Array.from(nav.querySelectorAll<HTMLButtonElement>('[data-accordion]'))) {
    const panel = document.getElementById(btn.getAttribute('aria-controls')!)!;
    btn.addEventListener('click', async () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      if (reduce()) { panel.hidden = expanded; return; }
      if (expanded) {
        await animate(panel, { height: [panel.scrollHeight + 'px', '0px'], opacity: [1, 0] }, { duration: 0.35, ease: EASE });
        panel.hidden = true;
      } else {
        panel.hidden = false;
        await animate(panel, { height: ['0px', panel.scrollHeight + 'px'], opacity: [0, 1] }, { duration: 0.45, ease: EASE });
      }
      panel.style.height = '';
    });
  }
}

export function initNav() {
  const header = document.querySelector<HTMLElement>('.site-header');
  if (header) initMega(header);
  initMobile();
}
