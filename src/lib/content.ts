import { getCollection, type CollectionEntry } from 'astro:content';

export const POSTS_PER_PAGE = 9;

export const authors = {
  donr: { name: 'Don Roberton', path: '/author/donr/' },
  rayadmin: { name: 'rayadmin', path: '/author/rayadmin/' },
} as const;

export const postCategories = {
  'door-hardware': { name: 'Door Hardware', path: '/category/door-hardware/' },
  'cabinet-hardware': { name: 'Cabinet Hardware', path: '/category/cabinet-hardware/' },
} as const;

export async function allPosts(): Promise<CollectionEntry<'posts'>[]> {
  const posts = await getCollection('posts', (p) => !p.data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id));
}

/** The legacy site's order for featured projects (the Commercial page's list). */
const PROJECT_ORDER = [
  'oc-transpo-lrt-stations',
  'new-department-of-national-defence-headquarters-carling-campus-ottawa',
  'maple-leaf-square-toronto',
  'xyz-school-toronto',
  'humber-river-hospital-toronto',
  'oakville-trafalgar-memorial-hospital-oakville',
  'bank-of-canada-headquarters-ottawa',
  'parliament-hill-west-block-restoration-ottawa',
  'rebecca-hay-designs-north-york',
];

export async function allCaseStudies(): Promise<CollectionEntry<'caseStudies'>[]> {
  const items = await getCollection('caseStudies');
  const rank = (id: string) => (PROJECT_ORDER.includes(id) ? PROJECT_ORDER.indexOf(id) : PROJECT_ORDER.length);
  return items.sort((a, b) => rank(a.id) - rank(b.id) || a.data.title.localeCompare(b.data.title));
}

/** Splits a list into pages: page 1 lives at `base`, page n at `base/page/n/`. */
export function paginate<T>(items: T[], perPage: number) {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages.length ? pages : [[]];
}

export function pageHref(base: string, n: number): string {
  return n <= 1 ? base : `${base}page/${n}/`;
}

export const formatDate = (d: Date) => d.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Rough reading time for an HTML body. */
export function readingTime(html: string | undefined): number {
  const words = (html || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
