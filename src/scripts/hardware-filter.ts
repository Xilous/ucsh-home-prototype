/**
 * Hardware finder on /residential-hardware/hardware/. The legacy page had a "Filter by"
 * form whose Category, Item Type and Item Material selects were never populated; this one
 * filters every brand offering by category, item type and brand.
 *
 * It reads and writes the legacy query parameters (brand_category, item_type) plus brand,
 * so shared filter links keep working.
 */
import { animate, stagger } from 'motion';
import { EASE } from './motion';

export function initHardwareFilter(root: HTMLElement) {
  const form = root.querySelector<HTMLFormElement>('form')!;
  const cat = form.querySelector<HTMLSelectElement>('[name="brand_category"]')!;
  const type = form.querySelector<HTMLSelectElement>('[name="item_type"]')!;
  const brand = form.querySelector<HTMLSelectElement>('[name="brand"]')!;
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-offering]'));
  const count = root.querySelector<HTMLElement>('[data-filter-count]');
  const empty = root.querySelector<HTMLElement>('[data-filter-empty]');
  const reset = root.querySelector<HTMLButtonElement>('[data-filter-reset]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const params = new URLSearchParams(location.search);
  const pick = (sel: HTMLSelectElement, v: string | null) => { if (v && Array.from(sel.options).some((o) => o.value === v)) sel.value = v; };
  pick(cat, params.get('brand_category'));
  pick(type, params.get('item_type'));
  pick(brand, params.get('brand'));

  /** Shows only the options that can still match given the other two selects. */
  const narrow = () => {
    const c = cat.value, t = type.value, b = brand.value;
    const possible = (field: 'category' | 'type' | 'brand', value: string) =>
      items.some((it) =>
        it.dataset[field] === value &&
        (field === 'category' || !c || it.dataset.category === c) &&
        (field === 'type' || !t || it.dataset.type === t) &&
        (field === 'brand' || !b || it.dataset.brand === b));
    for (const o of Array.from(type.options)) if (o.value) o.hidden = o.disabled = !possible('type', o.value);
    for (const o of Array.from(brand.options)) if (o.value) o.hidden = o.disabled = !possible('brand', o.value);
    if (type.selectedOptions[0]?.disabled) type.value = '';
    if (brand.selectedOptions[0]?.disabled) brand.value = '';
  };

  const apply = (animateIn: boolean) => {
    narrow();
    const c = cat.value, t = type.value, b = brand.value;
    const shown: HTMLElement[] = [];
    for (const it of items) {
      const ok = (!c || it.dataset.category === c) && (!t || it.dataset.type === t) && (!b || it.dataset.brand === b);
      it.hidden = !ok;
      if (ok) shown.push(it);
    }
    if (count) count.textContent = `${shown.length} of ${items.length} offerings`;
    if (empty) empty.hidden = shown.length > 0;
    if (reset) reset.hidden = !(c || t || b);
    if (animateIn && !reduce) {
      animate(shown.slice(0, 24), { opacity: [0, 1], transform: ['translateY(16px) scale(0.98)', 'translateY(0px) scale(1)'] }, { duration: 0.5, ease: EASE, delay: stagger(0.025) });
    }
    const url = new URL(location.href);
    for (const [k, v] of [['brand_category', c], ['item_type', t], ['brand', b]] as const) v ? url.searchParams.set(k, v) : url.searchParams.delete(k);
    url.searchParams.delete('submit');
    url.searchParams.delete('item_meterial');
    history.replaceState(null, '', url);
  };

  form.addEventListener('change', () => apply(true));
  form.addEventListener('submit', (e) => { e.preventDefault(); apply(true); });
  reset?.addEventListener('click', () => { cat.value = type.value = brand.value = ''; apply(true); });
  apply(false);
}
