# DESIGN.md — Jane's Spa rebuild

## Thesis

**What is this?** Regina's original day spa — 30+ years of skin care expertise
under one roof: facials, massage, esthetics, and medi-services.
**Who is it for?** Regina locals — women and men — who want expert, customized
skin care and a genuinely relaxing spa visit; plus gift-givers and groups.
**Why believe it?** Longevity (Regina's original day spa), certified
practitioners (RMTs, a certified doctor for Botox), customized treatments, and
a service range no local competitor matches.
**What should they do?** Book an appointment, or buy a gift card. Those two
actions own the header, the hero, and the footer.

The tagline "Beauty is our Passion ~ Service is our Obsession" has 30 years of
client equity. It stays, lightly modernized in casing and punctuation:
*"Beauty is our passion. Service is our obsession."* The thesis line pairs it
with the proof: *"Regina's original day spa."*

## The scene sentence

> Six o'clock prairie winter light through a steamed-up window — deep spruce
> shadow, warm cedar, towels still warm from the dryer, and a brass kettle
> catching the last of the gold.

## Palette (tokens live in `site.config.json` → generated `css/tokens.css`)

| Token | Hex | Role |
| --- | --- | --- |
| `spruce-900` | `#16302B` | deep spruce shadow — dark sections, primary buttons, footer |
| `spruce-700` | `#2C4A42` | softer spruce — secondary text, hovers |
| `sage-300` | `#C9D4C5` | eucalyptus tint — section washes, muted text on dark |
| `steam-50` | `#F6F4EF` | warm paper — page background, text on dark |
| `stone-200` | `#E3DDD1` | warm stone — borders, hairlines, media placeholders |
| `brass-500` | `#A8842C` | the kettle — eyebrows, steam rule, focus rings. Accent ONLY, never large fills |
| `ink-900` | `#1F2B27` | body text |

Deliberately rejected: cream + serif + terracotta (the AI-default spa look),
near-black + acid green, and broadsheet hairline-everything. This palette is
green-and-brass with warm paper: premium, feminine-but-not-exclusionary, and it
reads Saskatchewan winter-warmth rather than Tulum.

## Type

- **Display: Gloock** (self-hosted, 26 KB) — a high-contrast display serif
  with real personality; gives headlines an editorial, almost engraved beauty
  without falling into the broadsheet cliché because it's paired with warm
  color and round geometry, not hairlines.
- **Body: Albert Sans** (variable, 300–900 + italic, self-hosted) — quiet,
  geometric-humanist, disappears behind the content. Italic carries the
  tagline.
- Scale: `clamp()`-fluid; h1 2.5–4.25 rem, lede 1.125–1.31 rem, body 1.0625 rem.

## Signature element (the one justified risk)

**The steam line.** A single hand-drawn vapor path (inline SVG, brass, 1.6 px)
that recurs as the section divider across the whole site, and in the favicon
as three rising curls. With motion enabled it drifts very slowly
(`stroke-dashoffset`, 14 s linear loop) — like steam off a warm towel. Under
`prefers-reduced-motion` it is a still, solid line. It is the only animated
ornament on the site; everything else stays disciplined.

## Scroll style

Exhale, not tech demo:

- The hero **settles**: one 1.1 s opacity/translate/scale-1.012→1 animation on
  load, easing `cubic-bezier(0.22, 1, 0.36, 1)` (fast start, long soft landing).
- Sections **reveal on scroll** with the same easing: 16 px rise + fade over
  0.8 s, children staggered 90 ms via `[data-stagger]`. IntersectionObserver,
  one-shot, unobserved after reveal.
- Section transitions read as moving between treatment rooms: alternating
  paper / sage-wash / deep-spruce bands separated by steam rules, with
  generous `clamp(64px, 11vh, 128px)` vertical padding.
- **No parallax, no scroll-jacking, no pinned scenes.**
- `prefers-reduced-motion: reduce` ⇒ everything visible, all transitions and
  the steam drift off. A calm static page.

## Rejected as too templated

- Hero carousel (the current site's pattern) — replaced by one settled hero
  with two clear actions.
- Cream/terracotta "boutique template" look; acid-green "modern studio" look.
- Stock-photo lifestyle collage — only the spa's own photography or abstract
  ambient texture (CSS gradient washes), each marked `<!-- REPLACE -->` where a
  real photo should go.
- Three-icon "Why choose us" rows with generic line icons — proof is written
  in words (years, certifications, customization), not iconography.
- Instagram-wall embed (external calls, weight) — a photo strip slot exists
  instead.

## Chanel rule (final pass)

After assembly, accessories removed (logged from the multi-agent critique):
- `door__count` pill badges ("12 services") on the homepage category doors —
  four floating pills competed with the steam rule for ornament status.
- The steam rule inside the closing CTA band — it appeared on every page and
  was turning the signature into wallpaper. The ornament now marks true
  section thresholds only.
- The visible placeholder captions inside the two ambient video slots — the
  slots remain (documented in HTML comments + README shot-list) but read as
  quiet texture, not as a production note.
- The about page's one templated paragraph ("latest procedures and
  technology… body, mind and spirit") — rewritten in the site's plain
  register with claims the business actually owns.

## Rebrand readiness

`site.config.json` holds brand name, legal name, tagline, thesis, logo path,
colors, and fonts. `build.js` regenerates `tokens.css` and re-stamps every
page from it. Renaming the business (e.g. to a future wellness-collective
brand) is a one-file edit plus `node build.js`.
