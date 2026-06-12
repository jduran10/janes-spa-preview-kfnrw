# EDIT-ME.md — remaining items for the owner

Status: the owner reviewed the original list on **June 12, 2026** and confirmed
everything except the three items below. Closed that day: laser shoulders is
**$105** (the old site's "$9105" was a typo — footnote removed), **"Linea"**
spelling is correct, **no hair services** are offered (nothing on the new site
mentions them), plus the price-typo fixes and policy defaults as written.

Launch steps (the `seo.preview` flag, real domain, 301 redirects from the old
service URLs) live in [README.md](README.md) under "Deploying".

## 1. Hours — still from the Feb 2021 image
The only hours anywhere on the old site live inside the image
`New-Spa-Hours-Feb-2021.jpg` (the newer 2025 "Spa Info" graphic has no hours).
They're in `site.config.json` as: Mon closed · Tue 9:30–5 · Wed–Thu 9:30–8 ·
Fri–Sat 9:30–5 · Sun closed · "or until last client" · closed stat holidays.
**Confirm they're still current** — they feed the footer, homepage,
appointments page and the Google-readable schema.

## 2. Laser — sideburns price ($270?)
The old site lists Sideburns at **$270**, but full face is $150, so it reads
like a typo (perhaps $70). It's kept at $270 with a † "please confirm when
booking" footnote on the medi-services page. Once confirmed, set the real
price and delete the † from `src/pages/services/medi/index.html`.

## 3. Homepage fact-check
Claims migrated from the old site's About page, worth a once-over since they
now headline the homepage and About page:
- "Regina's original day spa — **40 years** running"
- Regina Chamber of Commerce **Paragon Award** for Customer Service Excellence
- **Liquor licensed** (group parties section)
- **Dermalogica-certified** skin therapists; **certified doctor** for Botox;
  **certified laser technician**
