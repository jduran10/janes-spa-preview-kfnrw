# Jane's Spa — website

A fast, dependency-free static site for Jane's Skin Care & Day Spa
(janesspa.com), Regina's original day spa. Vanilla HTML/CSS/JS with a
~250-line zero-dependency Node build script. No WordPress, no frameworks,
no database — hostable anywhere for free.

## Theme chooser — live preview URLs

The site builds in three colour directions from one codebase. The owner can
compare them at the chooser page and pick the palette that feels right.

| URL | What it is |
| --- | --- |
| `https://jduran10.github.io/janes-spa-preview-kfnrw/` | **Chooser page** — three cards, one per theme |
| `https://jduran10.github.io/janes-spa-preview-kfnrw/spruce/` | Spruce (green + brass, current direction) |
| `https://jduran10.github.io/janes-spa-preview-kfnrw/cobalt/` | Cobalt (cobalt blue + silver) |
| `https://jduran10.github.io/janes-spa-preview-kfnrw/charcoal/` | Charcoal (near-black + champagne silver) |

### Promoting the winning theme

Once the owner picks a theme, two steps:

1. **Copy the winning theme's tokens into `site.config.json → theme.colors`.**
   Open `themes/{winner}.json`, copy the `colors` block verbatim into
   `site.config.json → theme.colors`, then delete the two losing theme files.

2. **Update the workflow.** In `.github/workflows/pages.yml`, replace the four
   theme build commands with a single `node build.js`. This makes the site build
   to `dist/` (root) instead of `dist/{theme}/`. The chooser page disappears —
   the root is the real site.

3. **Set `seo.preview` to `false` and `seo.baseUrl` to `https://janesspa.com`**
   when the domain is ready. Everything else in EDIT-ME.md under "Deploying"
   applies unchanged.

### Archiving the losing themes

Delete `themes/spruce.json`, `themes/cobalt.json`, `themes/charcoal.json` (except
the winner's, which was already merged into `site.config.json`). Commit and push.

### Text for the operator to send the owner

> I've put up a design review page for your new website —
> https://jduran10.github.io/janes-spa-preview-kfnrw/
> Three colour directions, all with the same content. Have a scroll through
> each and let me know which one feels most like Jane's. No rush — they'll all
> stay up until you decide.

---

## Quick start

```
node build.js                   # builds all three themes + chooser (run all four below)
node build.js --theme=spruce    # spruce theme only → dist/spruce/
node build.js --theme=cobalt    # cobalt theme only → dist/cobalt/
node build.js --theme=charcoal  # charcoal theme only → dist/charcoal/
node build.js --chooser         # chooser page only → dist/index.html
node serve.js                   # preview at http://localhost:5173/janesspa-site/
```

Requires Node 18+. Nothing to install — there is no `node_modules`.

## How the site is put together

| Path | What it is |
| --- | --- |
| `site.config.json` | **The rebrand file.** Brand name, tagline, logo, descriptor, colors, fonts, phone, address, hours, gift-card link. Edit this, rebuild, done. |
| `themes/` | Three color-only overrides (`spruce.json`, `cobalt.json`, `charcoal.json`). Each is merged over `site.config.json → theme.colors` at build time. |
| `src/pages/` | One HTML template per page. Front-matter comment at the top sets title/description. |
| `src/partials/` | Shared header (`head.html`), footer, steam-rule divider, CTA band. |
| `src/content/specials.html` | **The specials file** — see below. |
| `src/css/main.css` | The whole design system. `css/tokens.css` is generated from the config. |
| `src/js/main.js` | Scroll reveals, mobile nav, filters, forms, review mode. Site works with JS off. |
| `build.js` | Token replacement, partials, sitemap.xml, robots.txt, JSON-LD, year stamping. Supports `--theme` and `--chooser` flags. |
| `tools/make-icons.ps1` | Regenerates favicons + the social-share card from brand colors (Windows). |

### How the theme system works

`build.js --theme=name` merges `themes/name.json → colors` on top of
`site.config.json → theme.colors`, then builds the full site to `dist/{name}/`
with `BASE` set to `/{repo}/{name}` so all internal links point to the right
subpath. CSS never changes — only `tokens.css` is regenerated with the new
color values. The logo SVGs use `currentColor` so they recolor automatically.

The `brand.descriptor` token in `site.config.json` controls the small caps line
beneath the wordmark (`SPA & WELLNESS CENTER`). Changing it to `WELLNESS COLLECTIVE`
requires editing one field; no SVGs need to be touched.

## Routine edits (front desk / owner)

### Update the monthly specials
Edit **one file**: `src/content/specials.html`. Each special is a small
`<article class="card">…</article>` block — copy an existing one, change the
words, delete expired ones. Then either run `node build.js` locally, or simply
edit the file on GitHub.com and commit — **the site rebuilds and republishes
itself automatically** (GitHub Actions). The specials appear on both the
homepage and the Specials page.

### Change hours, phone, or the gift-card link
Edit `site.config.json`. Hours appear in the footer, homepage, appointments
page, and the Google-readable schema all from this one place.

### Change a price
Prices live in the page templates under `src/pages/services/`. Find the number
(Ctrl-F works fine), change it, rebuild. Every price on the site is written
exactly once.

### Rebrand (future name change)
`site.config.json` holds the name, legal name, tagline, logo path and palette.
Change them, rebuild — every page, the schema, social cards and footer update.

## Deploying

The repo ships with `.github/workflows/pages.yml`. On every push to `main`,
GitHub builds the site and deploys it to GitHub Pages. One-time setup: repo
**Settings → Pages → Source: GitHub Actions**. After the first deploy, put the
real URL in `site.config.json → seo.baseUrl` and push again (fixes canonical
URLs and the sitemap).

**Preview vs. launch:** `site.config.json → seo.preview` is `true` right now,
which (a) keeps every page out of search indexes (`noindex`) so the preview
URL can't compete with the real janesspa.com, and (b) enables the `?review=1`
feedback button. At launch: set it to `false`, set `seo.baseUrl` to the real
domain, rebuild, push.

Moving to the real domain later: point `janesspa.com` DNS at GitHub Pages (or
any static host — Cloudflare Pages, Netlify), set `seo.baseUrl` to
`https://janesspa.com`, rebuild. **Important:** the old WordPress site has 18
service URLs under `/catalog_entries/…` and `/dt_catalog/…`; when the domain
cuts over, add redirects from those to the four new category pages so Google
rankings carry across (a `_redirects` file on Netlify/Cloudflare, or meta
refresh pages on GitHub Pages).

## Photo shot-list (replace the placeholders)

Every slot is marked in the HTML with `<!-- REPLACE: … -->`. Shots needed,
in priority order — natural light, no flash, portrait orientation works best:

1. **Hero/ambience video or photo** — steam, towels, the quiet room
   (homepage "Why Jane's", currently an abstract green texture).
2. **Reception / front room** — for the About page video slot.
3. **Massage room** — table dressed, warm light (homepage door + massage page).
4. **A facial in progress** — hands, steam, client relaxed (homepage door + skin page).
5. **The pedicure room** — the six-seat room, ideally mid-party (homepage door,
   esthetics page, group parties).
6. **Medi-services room or practitioner portrait** (homepage door + medi page).
7. **Bridal/makeup station** (skin page).
8. **Lash work close-up** (esthetics page — currently no photo).
9. **Gift cards / retail shelf styled shot** (gift page — currently text only).
10. **Team photo** — would strengthen the About page enormously.

Current images reused from the old site are 600×600 and acceptable at card
size, but new photography at 1600px+ would lift every page.

## Gift cards: stay on AnyCard, or move? (memo)

**Today:** cards sell at anycard.ca/store/Janes. AnyCard handles payment,
delivery by email/text, and balances. The new gift page does the *selling*
(occasions, amounts mapped to treatments, FAQ) and hands off to AnyCard only
for checkout — best of both with zero new payment liability.

**Stay on AnyCard when:** you want zero PCI/payment risk, no monthly software
cost, and gift cards remain a side channel. Cost is AnyCard's cut per card;
the buyer relationship (names, emails) largely stays with AnyCard, not you.

**Move gift cards into a booking platform (Square, Vagaro, Mindbody) when:**
you adopt online booking anyway. Then cards, bookings, reminders and the
customer list live in one system you own; redemption is automatic at checkout
instead of manual at the desk. Square Appointments: no monthly fee on the base
tier, ~2.9% + 30¢ per online sale, gift cards included, and you own the
customer data — the strongest candidate if/when booking goes online. Vagaro
(~$30+/mo) and Mindbody ($$$) add marketing suites the spa may not need yet.

**Recommendation:** keep AnyCard for now (the new page already lifts the
experience), and fold gift cards into whichever booking platform is chosen
later — the link lives in one line of `site.config.json`, so the swap is
five minutes of work. The booking-engine embed slot is already marked in
`src/pages/appointments/index.html`.

## Review mode (for approving the preview)

Open any page with `?review=1` appended to the URL. A floating **"Feedback on
this page"** button follows you around the site; tapping it opens a pre-filled
email (to the spa, cc the operator) with the page name already in the subject.
The flag persists while browsing and stays out of normal visitors' way.

## Quality

Lighthouse (live site, homepage): **Performance 100 · Accessibility 100 ·
Best Practices 100 · SEO 100.** Responsive to 360px, visible keyboard focus,
`prefers-reduced-motion` honored, semantic HTML throughout, DaySpa JSON-LD
with NAP + geo + hours.
