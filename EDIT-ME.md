# EDIT-ME.md — things the owner must verify

Everything below was either taken from the old site (which had errors and
stale spots) or is a sensible default I wrote. Confirm each one, fix where
needed, then delete the line.

## Hours — taken from a Feb 2021 image
The only hours anywhere on the old site live inside the image
`New-Spa-Hours-Feb-2021.jpg` (the newer 2025 "Spa Info" graphic has no hours).
I used them as-is — **confirm they're still right** in `site.config.json`:
Mon closed · Tue 9:30–5 · Wed–Thu 9:30–8 · Fri–Sat 9:30–5 · Sun closed ·
"or until last client" · closed stat holidays.

## Prices that look wrong on the CURRENT site (flagged with † on the new one)
- **Laser — Shoulders:** old site prints "$9105". I listed **$105**. Confirm.
- **Laser — Upper leg:** old site prints "$210.000". I listed **$210**. Confirm.
- **Laser — Sideburns: $270** — as listed on the old site, but full face is
  $150, so this looks like a typo for $70. I kept $270 with a confirm-when-
  booking footnote. **Please confirm.**
- **Lash classic fills:** the old site lists "3 Week Fill" twice ($70, then
  "$80 and up"). I treated the second as the 4-week fill. Confirm.
- **Spa packages page header** says "2.00–4.75 hrs" but the longest package is
  4.5 hrs. I used 4.5. Confirm.

## Defaults I wrote (no source on the old site)
- **Gift card partial redemption** ("use it toward a larger service, settle
  the difference") — gift-cards page FAQ. Confirm policy.
- **Gift tier amounts** Treat $85 / Retreat $185 / Ultimate $375 — my curation
  of real prices. Adjust freely in `src/pages/gift-cards/index.html`.
- **"Add 15–20% to cover gratuity"** suggestion on the gift page — matches the
  10–20% gratuity note from Spa Etiquette. Remove if it reads pushy.
- **Postal code S4P 2P7** — from the old site's map widget and the 2025
  Spa-Info graphic (the public-facing text never shows one). Confirm.
- **Map pin coordinates** (`seo.geo` in config: 50.4426, -104.6128) are
  approximate for 2323 Smith St. Worth verifying in Google Search Console.
- **"Family-run" claim does NOT appear** anywhere — I avoided inventing it.
  The About page says only what the old site said (40 years, Paragon Award,
  Dermalogica certified). Add owner story if wanted — it would help.

## Carried over from the old site — sanity-check
- **40 years running** (About Us page said 40; the brief said 30+. I used 40.)
- **Dr. Dash** is named on the Botox Days special graphic; the Botox page
  itself only says "certified doctor on staff". I used both accordingly.
- **Henna brows "only with Ingrid"** — confirm Ingrid still does these.
- **June 2026 specials** in `src/content/specials.html` came from the current
  promo graphics. They expire end of June — edit that file monthly.
- **Body Worker $10 discount** on massage — confirm still offered.
- **Bridal special** (bride+4 = 50% off; bride+6 = free) — confirm.
- **Piercing price range** — old page headline says $60–$100 but items run
  $45–$90; I show the real item prices and dropped the wrong headline.

## Old-site content I deliberately did NOT migrate
- The **Gallery** page (mostly tiny 275px thumbnails — replaced by the photo
  shot-list in README.md).
- The **Reservation** widget page (it was unconfigured on the old site — no
  services or staff in its dropdowns; replaced by the request form + booking
  engine slot).
- The hair salon references in the old Appointments sidebar ("Hair Cuts,
  Colours, Perms & Styling") — **no hair pages exist on the old site** and no
  hair pricing anywhere. If Jane's still does hair, it needs its own page —
  tell me and it's a 20-minute add.
- Social links: the old site has none (only share buttons). `site.config.json`
  has empty `facebook`/`instagram` slots — fill them and rebuild to add icons
  to the schema.

## Technical, after first deploy
- **`seo.preview` is `true`** — the preview is deliberately invisible to
  Google. At real launch set it to `false` (and `seo.baseUrl` to the real
  domain) or the live site will never be indexed.
- When the real janesspa.com domain cuts over: set up 301 redirects from the
  18 old `/catalog_entries/…` and `/dt_catalog/…` URLs (list in README).
- Email: the new site shows contact@janesspa.com properly (the old site
  rendered corrupted text like "n6a2b2d"). Confirm that inbox is monitored —
  the appointment and corporate forms compose mail to it.
