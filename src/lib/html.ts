/**
 * Prepares a migrated HTML body (posts, case studies, policies) for rendering:
 *  - `src="media:/2026/11/x.webp"` becomes a responsive WebP image from the media manifest
 *  - root-relative links get the site's base path
 *  - tables are wrapped so they scroll on small screens
 *  - embeds load lazily
 * The bodies are HTML the migration generated itself, so these targeted replacements are safe.
 */
import { resolveMedia } from './media';
import { href } from './url';

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export function transformHtml(source: string, sizes = '(min-width: 900px) 760px, 100vw'): string {
  // Drop frontmatter if the raw file was passed in.
  let html = source.replace(/^---[\s\S]*?---\s*/, '');
  html = html.replace(/<img src="media:([^"]+)"([^>]*)>/g, (_, key: string, rest: string) => {
    const m = resolveMedia(key);
    if (!m) return '';
    const alt = rest.match(/alt="([^"]*)"/)?.[1] ?? '';
    const size = m.width ? ` width="${m.width}" height="${m.height}"` : '';
    const set = m.srcset ? ` srcset="${attr(m.srcset)}" sizes="${sizes}"` : '';
    return `<img src="${m.src}"${set}${size} alt="${alt}" loading="lazy" decoding="async">`;
  });
  html = html.replace(/href="(\/[^"]*)"/g, (_, p: string) => `href="${href(p)}"`);
  html = html.replace(/<table>/g, '<div class="table-scroll"><table>').replace(/<\/table>/g, '</table></div>');
  html = html.replace(/<iframe /g, '<iframe loading="lazy" ');
  return html;
}
