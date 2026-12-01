# UCSH Home Prototype

A re-envisioned marketing site for Upper Canada Specialty Hardware, rebuilt from the legacy WordPress + Divi site at ucsh.com. Every legacy URL, page and feature is carried over; the design, motion, performance and structure are new.

- **Astro 7**, fully static: 125 pages plus 76 redirect pages, built in seconds, zero JavaScript by default.
- **Motion** (`motion`, vanilla JS) for all animation, scoped so it switches off under `prefers-reduced-motion`.
- Content migrated by script from a capture of the live site (`legacy/`), so nothing was retyped by hand.
- `npm run verify` proves parity on every build: all 214 legacy URLs, every internal link and anchor, every image, and each legacy feature.

## Quick start

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/, plus search index, sitemap and robots.txt
npm run verify    # legacy parity check against dist/
```

Node 22.23 or newer. The WebP images in `public/media` are committed; `npm run media` is only needed to regenerate them from the legacy originals.

## Legacy feature parity

| Legacy (WordPress) | Here |
| --- | --- |
| Every page URL, including `/home/…` paths | Same URLs (`trailingSlash: always`) |
| WordPress redirects (`/home/residential/*`, `/home/contact-us/`, `/home/about/careers/`, slug typos) | Static redirect pages that keep `?query` and `#anchor` (`src/pages/[...legacy].astro`); the 404 page also recovers mixed-case and unlisted `/home/residential/…` paths |
| Primary menu with Residential mega menu and section anchors (`#entry-sets`, `#knobs-pulls`…) | Each label still goes to its landing page; mega menus for every division (on hover, or from the chevron) are built from the catalogue data, and every legacy anchor exists on its page |
| Divi hero slider (3 slides) | Motion carousel with progress bars, pause, keys, swipe, and no autoplay under reduced motion |
| Site search (Ivory Search, `/?s=`) | Header search (⌘K, Ctrl+K or /) and `/search/`, from an index of every built page; `/?s=` forwards |
| "What can we help you find?" search forms | Search band component feeding site search |
| Product Info Request popup (Popup Builder + Gravity Form 2) | Native dialog with the same fields on the hardware, category, brand and sale pages; deep link `#product-info-request` |
| Hardware "Filter by" form (Category / Item Type / Item Material, never populated) | Working finder over 96 brand offerings, using the legacy `brand_category` and `item_type` parameters |
| Security tiles opening Divi Area popups (`#access_control_systems`…) | Detail dialogs with the same ids as deep links; legacy `/#id` links forward to the right page |
| Careers job popup with "Apply now" email | Job dialogs from `jobs` in `src/config/site.ts`, same `careers@ucsh.com` subject format; the legacy site listed none, nor does this |
| "Special notice" popup (holiday hours, switched off) | `notice` in `src/config/site.ts`, shown once per visitor per id |
| Holiday giveaway survey (Gravity Form 3) | Same questions and choices, including "Other" |
| LeadConnector contact form (`api.ucsh.ca`) | Same embed; the legacy `?inquiry=service` link is forwarded to it |
| LeadConnector chat widget | Same widget, loaded once the page is idle |
| Google Tag Manager ×2, Google tags, Meta Pixel | Same ids, loaded only on `ucsh.com` so previews don't count as traffic |
| Google Maps for six locations | Same embeds |
| Matterport showroom tour | Embedded in a dialog, loaded on first open, with a link out |
| Featured video (ICO segment) | Native player streaming from the legacy media library |
| Project galleries | Galleries with a full-screen lightbox (keys and swipe) |
| Blog: index, categories, authors, pagination (`/blogs/page/2/`) | Same URLs; 33 posts with FAQ accordions, tables and images |
| Case studies and case study categories (with `page/2`) | Same URLs; a category shows every project in one scroll-pinned rail (`page/2/` lands on project 7), and each case study also shows its project photos |
| FSC certificate PDF, policies, sitemap (`/sitemap_index.xml`) | All kept; plus an HTML site map at `/sitemap/` |
| Yoast titles and descriptions | Kept per page (`src/data/seo.json`), plus Organization, BreadcrumbList, BlogPosting and Product schema |

Not carried over: Burst Statistics (server-side WordPress analytics; the Google tags cover it) and reCAPTCHA on the Gravity Forms (bound to the WordPress domain; the new forms use a honeypot field instead).

Fixed along the way: legacy links to `/residential-hardware/hardware/ewis-dolin/` and `/Deltana/`, the "Appliance Pulls" menu link that pointed at door accessories, `/brand/lewis-dolin/` (which showed "No Results Found"), and three blog links that were already 404s on the legacy site (now plain text).

## Forms

**Contact form (LeadConnector).** It stays the company's LeadConnector form: it is protected by Cloudflare Turnstile, whose tokens are bound to the form's own domain, so a form on this site could not submit to the CRM. It is embedded the official way (as on the legacy site), with `form_embed.js` sizing the iframe to the form so there is no inner scrollbar. Its look comes from `docs/leadconnector-form.css`: in LeadConnector, open Sites → Forms → "Website Form" → Styles → Custom CSS, paste the file, and save. That restyles the live form to match the site (labels, inputs, option cards, button) and also removes the empty space the builder's layout leaves between fields. Nothing on this site has to change.

The Product Info Request and the holiday survey POST to `PUBLIC_FORM_ENDPOINT` when it is set at build time (a CRM inbound webhook, Formspree, a serverless function; see `.env.example`). Without one, they open a pre-filled email to generalmail@ucsh.com, so they work on any static host. The contact form is the company's LeadConnector form and needs nothing.

## Where things live

```
legacy/                    capture of the live site (pages, rendered posts, popups, integrations)
scripts/migrate-legacy.mjs one-time migration: legacy/ -> src/data + src/content
scripts/fetch-media.mjs    downloads legacy images, writes WebP variants and src/data/media.json
scripts/postbuild.mjs      search index, sitemap_index.xml and robots.txt from the built pages
scripts/verify-legacy.mjs  the parity check
src/config/site.ts         company facts, locations, jobs, integrations, forms, notice
src/config/nav.ts          navigation (hardware menus come from src/data/hardware.json)
src/data/                  catalogue, brands, galleries, security, sale, partners, SEO
src/content/               posts, case studies and policies (Markdown files with HTML bodies)
src/scripts/               motion, dialogs, navigation, search, forms, slider, finder, lightbox
src/styles/global.css      the design system
```

After the migration, `src/data` and `src/content` are the source of truth: edit them directly. New posts can be plain Markdown. Re-running `npm run migrate` overwrites them from `legacy/`.

Images are referenced by their legacy uploads path (for example `/2021/02/res.jpg`) and rendered by `<Media>` as responsive WebP. To add one, put the original in `.media-cache/<path>`, add the path to `legacy/media-manifest.json`, and run `npm run media -- --offline`.

## Motion

All decorative animation is set up in `src/scripts/motion.ts` inside one `scopeMotion(…, { matchMedia: 'motion' })`, so it only runs without a reduced-motion preference, and Motion restores inline styles if that preference changes. Content is only hidden for an entrance when the `motion` class is on `<html>`, set by an inline script that also un-hides everything after 3.2 s if the motion script never runs.

- `data-reveal="up"` or `data-reveal="mask"` (curtain plus image settle), `data-reveal-group` (staggered children), `data-split` (headline words rise from a mask), `data-parallax="12"` (scroll-linked with `scroll()`, hardware-accelerated where ScrollTimeline is supported), `data-count="1987"` (counts up in view)
- The project rail (`src/scripts/project-rail.ts`) follows Motion's scroll-pinning pattern: a tall runway, a sticky viewport and a scroll-linked transform move the projects sideways as the page scrolls, with each image drifting while its own panel crosses the screen. It runs from 900px up without a reduced-motion preference, in its own `scopeMotion`; otherwise it is a stacked list
- The brand explorer (`src/scripts/brand-explorer.ts`) filters suppliers with `animateLayout`: leaving brands fade, the grid re-flows on a spring, and the filter pill moves as a shared `data-layout-id` element
- The Security page uses expanding panels (`src/scripts/expand-panels.ts`, a spring on `flex-grow`) and a sticky scroll story (`src/scripts/sticky-steps.ts`: `inView` picks the current step, its image wipes in with a clip-path, `scroll()` fills the progress rail)
- The home slideshow does not pause on hover (the hero fills the screen); it pauses on its pause button, with keyboard focus inside, off-screen and in a background tab
- Springs for tactile presses and dialogs; eased tweens with no overshoot elsewhere, which suits a serious trade brand
- Native `<dialog>` for every popup, so the browser handles the focus trap, Escape and the top layer

## Deployment

The prototype runs on Railway at **https://home.ucsh.cloud** (project `ucsh-home-prototype`, service `site`), deployed on every push to `main`.

- `Dockerfile` builds the site, runs `npm run verify` (a failing parity check fails the deploy), and serves `dist/` with Caddy on port 8080.
- `Caddyfile` serves directory URLs with trailing slashes like the legacy site, returns the site's 404 page for unknown paths, and caches fingerprinted assets for a year.
- Railway variables: `SITE_URL=https://home.ucsh.cloud`, `PUBLIC_NOINDEX=true` (keeps the prototype out of search results so it never competes with ucsh.com), `PORT=8080`, and optionally `PUBLIC_FORM_ENDPOINT`.
- DNS: `home.ucsh.cloud` is a CNAME at Name.com to the target Railway shows for the custom domain.
- `.github/workflows/ci.yml` builds and verifies every pull request and every push to `main`.

`SITE_URL` and `BASE_PATH` also let the same build serve from a sub-path (for example a GitHub Pages project site) or, without `PUBLIC_NOINDEX`, from ucsh.com itself.
