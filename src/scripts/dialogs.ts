/**
 * Native <dialog> with Motion enter/exit. Replaces the legacy Popup Builder and Divi Areas
 * popups (product info request, security details, job postings, notices).
 *
 *   <button data-dialog-open="product-info" data-dialog-context="Emtek">…</button>
 *   <dialog id="product-info" class="dialog">
 *     <div class="dialog__panel">… <button data-dialog-close>…</button></div>
 *   </dialog>
 *
 * The browser provides the focus trap, Escape and top layer; this module adds the
 * animation, backdrop clicks, focus return, deep links (#id opens the dialog that declares
 * data-dialog-hash="id") and a "dialog:open" event carrying the trigger's context.
 */
import { animate } from 'motion';
import { EASE } from './motion';

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const openers = new WeakMap<HTMLDialogElement, HTMLElement | null>();
const closing = new WeakSet<HTMLDialogElement>();
const exits = new WeakMap<HTMLDialogElement, () => Promise<unknown> | undefined>();

/**
 * Lets a dialog animate its own exit (the lightbox zooms its image back into the thumbnail).
 * The function returns a promise to wait for, or undefined to fall back to the standard exit.
 * A dialog with data-dialog-animate="custom" also animates its own entrance.
 */
export function setDialogExit(dialog: HTMLDialogElement, exit: () => Promise<unknown> | undefined) {
  exits.set(dialog, exit);
}

export function openDialog(dialog: HTMLDialogElement, opener: HTMLElement | null = null, context: Record<string, string> = {}) {
  if (dialog.open) return;
  openers.set(dialog, opener ?? (document.activeElement as HTMLElement | null));
  dialog.dispatchEvent(new CustomEvent('dialog:open', { detail: context }));
  dialog.showModal();
  const panel = dialog.querySelector<HTMLElement>('.dialog__panel');
  if (panel && !reduce() && dialog.dataset.dialogAnimate !== 'custom') {
    animate(panel, { opacity: [0, 1], transform: ['translateY(28px) scale(0.985)', 'translateY(0px) scale(1)'] }, { type: 'spring', visualDuration: 0.5, bounce: 0 });
    const items = panel.querySelectorAll<HTMLElement>('[data-dialog-stagger] > *');
    if (items.length) animate(Array.from(items), { opacity: [0, 1], transform: ['translateY(12px)', 'translateY(0px)'] }, { duration: 0.5, ease: EASE, delay: (i: number) => 0.08 + i * 0.04 });
  }
}

export async function closeDialog(dialog: HTMLDialogElement) {
  if (!dialog.open || closing.has(dialog)) return;
  closing.add(dialog);
  const panel = dialog.querySelector<HTMLElement>('.dialog__panel');
  const custom = reduce() ? undefined : exits.get(dialog)?.();
  if (custom) await custom;
  else if (panel && !reduce()) {
    await animate(panel, { opacity: 0, transform: 'translateY(16px) scale(0.985)' }, { duration: 0.22, ease: [0.4, 0, 1, 1] });
  }
  dialog.close();
  if (panel) { panel.style.opacity = ''; panel.style.transform = ''; }
  closing.delete(dialog);
  dialog.dispatchEvent(new CustomEvent('dialog:closed'));
  const opener = openers.get(dialog);
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  if (dialog.dataset.dialogHash && location.hash === '#' + dialog.dataset.dialogHash) {
    history.replaceState(null, '', location.pathname + location.search);
  }
}

export function initDialogs() {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const trigger = target.closest<HTMLElement>('[data-dialog-open]');
    if (trigger) {
      const dialog = document.getElementById(trigger.dataset.dialogOpen!) as HTMLDialogElement | null;
      if (dialog) {
        e.preventDefault();
        const context: Record<string, string> = {};
        for (const [k, v] of Object.entries(trigger.dataset)) if (k.startsWith('context')) context[k.slice(7).toLowerCase() || 'value'] = v ?? '';
        if (dialog.dataset.dialogHash) history.replaceState(null, '', '#' + dialog.dataset.dialogHash);
        openDialog(dialog, trigger, context);
      }
      return;
    }
    const closer = target.closest<HTMLElement>('[data-dialog-close]');
    if (closer) {
      const dialog = closer.closest('dialog');
      if (dialog) { e.preventDefault(); closeDialog(dialog); }
      return;
    }
    // The panel fills the dialog box, so a click whose target is the <dialog> itself
    // landed on the backdrop.
    if (target instanceof HTMLDialogElement && target.classList.contains('dialog')) closeDialog(target);
  });

  // Escape: animate out instead of the instant native close.
  document.addEventListener('cancel', (e) => {
    const dialog = e.target as HTMLDialogElement;
    if (dialog instanceof HTMLDialogElement && dialog.classList.contains('dialog')) {
      e.preventDefault();
      closeDialog(dialog);
    }
  }, true);

  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const dialog = document.querySelector<HTMLDialogElement>(`dialog[data-dialog-hash="${CSS.escape(id)}"]`);
    if (dialog) openDialog(dialog);
  };
  fromHash();
  window.addEventListener('hashchange', fromHash);
}
