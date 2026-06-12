#!/usr/bin/env node
/**
 * Jane's Spa — zero-dependency static site build.
 *
 *   node build.js                    build full site to dist/
 *   node build.js --theme=spruce     build spruce theme to dist/spruce/
 *   node build.js --theme=cobalt     build cobalt theme to dist/cobalt/
 *   node build.js --theme=charcoal   build charcoal theme to dist/charcoal/
 *   node build.js --chooser          build chooser page to dist/index.html
 *   node build.js --base=/foo        override URL prefix for internal links
 *
 * Theme builds load a color/font overlay from themes/{name}.json on top of
 * site.config.json and output to dist/{name}/. The chooser page links all
 * three and writes only dist/index.html without touching the theme subdirs.
 *
 * How templates work:
 *   - src/pages/**.html may begin with <!--page {"title":"…"} --> front-matter.
 *   - {{> name}} includes src/partials/name.html (or src/content/name.html).
 *   - {{dotted.path}} tokens resolve against the merged config + computed values.
 *   - dist/css/tokens.css is generated from theme.colors/theme.fonts.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');

/* ----------------------------------------------------------------- CLI args */

const THEME = process.argv.find((a) => a.startsWith('--theme='))?.slice('--theme='.length) || null;
const CHOOSER_MODE = process.argv.includes('--chooser');

/* ------------------------------------------------------------ directories */

const ROOT_DIST = path.join(ROOT, 'dist');
const DIST = THEME ? path.join(ROOT_DIST, THEME) : ROOT_DIST;

/* --------------------------------------------------------------- config */

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

if (THEME) {
  const tp = path.join(ROOT, 'themes', `${THEME}.json`);
  if (!fs.existsSync(tp)) throw new Error(`Unknown theme "${THEME}" — create themes/${THEME}.json`);
  const overlay = JSON.parse(fs.readFileSync(tp, 'utf8'));
  config.theme.colors = { ...config.theme.colors, ...overlay.colors };
  if (overlay.fonts) config.theme.fonts = { ...config.theme.fonts, ...overlay.fonts };
}

/* ------------------------------------------------------------- URLs */

const RAW_BASE_URL = String(config.seo.baseUrl || '').replace(/\/+$/, '');
const BASE_URL = THEME ? `${RAW_BASE_URL}/${THEME}` : RAW_BASE_URL;

const baseArg = process.argv.find((a) => a.startsWith('--base='));
let BASE;
if (baseArg) {
  BASE = baseArg.slice('--base='.length).replace(/\/+$/, '');
} else {
  try {
    BASE = new URL(BASE_URL).pathname.replace(/\/+$/, '');
  } catch {
    BASE = '';
  }
}

const warnings = [];

/* ---------------------------------------------------------------- helpers */

function get(obj, dotted) {
  return dotted.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.cpSync(from, to, { recursive: true });
}

/* ----------------------------------------------------------------- hours */

function hoursHtml() {
  return config.hours
    .map((h) => {
      const time = h.close ? `${h.open} – ${h.close}` : h.open;
      return `        <div class="hours-row"><dt>${h.days}</dt><dd>${time}</dd></div>`;
    })
    .join('\n');
}

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function to24h(t) {
  const m = String(t).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = m[2] || '00';
  const ap = (m[3] || '').toLowerCase();
  if (ap === 'pm' && h !== 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}

function expandDays(label) {
  const parts = label.split(/\s*[–—-]\s*/).map((s) => s.trim());
  const norm = (s) => WEEK.find((d) => d.toLowerCase().startsWith(s.slice(0, 3).toLowerCase()));
  if (parts.length === 2) {
    const a = WEEK.indexOf(norm(parts[0]) || '');
    const b = WEEK.indexOf(norm(parts[1]) || '');
    if (a >= 0 && b >= a) return WEEK.slice(a, b + 1);
  }
  const single = norm(label);
  return single ? [single] : [];
}

function openingHoursSpec() {
  const spec = [];
  for (const h of config.hours) {
    if (/edit-me/i.test(`${h.open}${h.close}`)) continue;
    if (/closed/i.test(h.open)) continue;
    const opens = to24h(h.open);
    const closes = to24h(h.close);
    const days = expandDays(h.days);
    if (!opens || !closes || !days.length) continue;
    spec.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: days, opens, closes });
  }
  return spec;
}

/* ---------------------------------------------------------------- JSON-LD */

function jsonld() {
  const c = config.contact;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'DaySpa',
    name: config.brand.name,
    alternateName: config.brand.legalName,
    slogan: config.brand.tagline,
    url: BASE_URL ? BASE_URL + '/' : undefined,
    image: BASE_URL ? BASE_URL + '/assets/img/og-default.jpg' : undefined,
    logo: BASE_URL ? BASE_URL + config.brand.logoPath : undefined,
    telephone: c.phoneHref,
    email: c.email,
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: c.address.street,
      addressLocality: c.address.city,
      addressRegion: c.address.region,
      postalCode: c.address.postalCode,
      addressCountry: c.address.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: config.seo.geo.latitude,
      longitude: config.seo.geo.longitude,
    },
  };
  const spec = openingHoursSpec();
  if (spec.length) data.openingHoursSpecification = spec;
  const sameAs = [config.links.facebook, config.links.instagram].filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  Object.keys(data).forEach((k) => data[k] === undefined && delete data[k]);
  return JSON.stringify(data, null, 2);
}

/* -------------------------------------------------------------- templating */

function includePartials(html, file, depth = 0) {
  if (depth > 5) throw new Error(`Partial include depth exceeded in ${file}`);
  return html.replace(/\{\{>\s*([\w./-]+)\s*\}\}/g, (_, name) => {
    const rel = name.includes('/') ? name : `partials/${name}`;
    const partialPath = path.join(SRC, `${rel}.html`);
    if (!fs.existsSync(partialPath)) {
      warnings.push(`${file}: missing partial "${name}" (${partialPath})`);
      return '';
    }
    return includePartials(fs.readFileSync(partialPath, 'utf8'), partialPath, depth + 1);
  });
}

function replaceTokens(html, ctx, file) {
  return html.replace(/\{\{([\w.-]+)\}\}/g, (_, token) => {
    const value = get(ctx, token);
    if (value === undefined || value === null) {
      warnings.push(`${file}: unknown token {{${token}}}`);
      return '';
    }
    return String(value);
  });
}

/* ------------------------------------------------------------------ build */

function build() {
  if (CHOOSER_MODE) { buildChooser(); return; }

  rmrf(DIST);
  fs.mkdirSync(DIST, { recursive: true });

  // 1. tokens.css from theme config — the rebrand surface for color/type.
  const colors = Object.entries(config.theme.colors)
    .map(([k, v]) => `  --${k}: ${v};`)
    .join('\n');
  const tokensCss = `/* GENERATED by build.js from site.config.json — edit the config, not this file. */
:root {
${colors}
  --font-display: "${config.theme.fonts.display}", Georgia, serif;
  --font-body: "${config.theme.fonts.body}", system-ui, -apple-system, "Segoe UI", sans-serif;
}
`;
  fs.mkdirSync(path.join(DIST, 'css'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'css', 'tokens.css'), tokensCss);

  // 2. static assets
  copyDir(path.join(SRC, 'css'), path.join(DIST, 'css'));
  copyDir(path.join(SRC, 'js'), path.join(DIST, 'js'));
  copyDir(path.join(SRC, 'assets'), path.join(DIST, 'assets'));

  // 3. pages
  const pagesDir = path.join(SRC, 'pages');
  const pageFiles = walk(pagesDir).filter((f) => f.endsWith('.html'));
  const sitemapEntries = [];

  for (const file of pageFiles) {
    const rel = path.relative(pagesDir, file).split(path.sep).join('/');
    let html = fs.readFileSync(file, 'utf8');

    let page = {};
    const fm = html.match(/^<!--page\s+([\s\S]*?)-->\s*/);
    if (fm) {
      try {
        page = JSON.parse(fm[1]);
      } catch (e) {
        throw new Error(`Bad front-matter JSON in ${rel}: ${e.message}`);
      }
      html = html.slice(fm[0].length);
    }

    const urlPath = '/' + rel.replace(/index\.html$/, '');
    page.title = page.title || config.brand.name;
    page.description = page.description || config.seo.defaultDescription;
    page.url = BASE_URL + urlPath;
    page.ogImage = BASE_URL + (page.ogImage || '/assets/img/og-default.jpg');
    page.bodyClass = page.bodyClass || '';

    const ctx = {
      ...config,
      page,
      base: BASE,
      year: new Date().getFullYear(),
      hoursHtml: hoursHtml(),
      jsonld: jsonld(),
      robotsMeta:
        config.seo.preview || page.noindex
          ? '<meta name="robots" content="noindex, nofollow">'
          : '',
      reviewMeta: config.seo.preview
        ? `<meta name="review-feedback" content="${config.review.feedbackTo}|${config.review.feedbackCc}">`
        : '',
    };

    html = includePartials(html, rel);
    html = replaceTokens(html, ctx, rel);

    const outPath = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html);
    if (rel !== '404.html' && !page.noindex) sitemapEntries.push(page.url);
  }

  // 4. sitemap + robots
  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapEntries.map((u) => `  <url><loc>${u}</loc></url>`).join('\n') +
    `\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemap);
  fs.writeFileSync(
    path.join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${BASE_URL}/sitemap.xml\n`
  );

  // 5. report
  for (const w of warnings) console.warn('warn:', w);
  const dest = THEME ? `dist/${THEME}/` : 'dist/';
  console.log(`built ${pageFiles.length} pages -> ${dest} (base="${BASE}")`);
  if (warnings.length) process.exitCode = 0;
}

/* ------------------------------------------------------------ chooser page */

function loadThemeMeta(name) {
  const tp = path.join(ROOT, 'themes', `${name}.json`);
  if (!fs.existsSync(tp)) return null;
  return JSON.parse(fs.readFileSync(tp, 'utf8'));
}

function chooserCard(t, baseUrl) {
  const c = t.colors;
  const url = `${baseUrl}/${t._theme}/`;
  return `
    <div class="card">
      <div class="preview" style="background:${c['steam-50']}">
        <div class="preview__bar" style="background:${c['spruce-900']}">
          <div class="preview__dot" style="background:${c['sage-300']}"></div>
          <span class="preview__wordmark" style="color:${c['sage-300']}">Jane's</span>
        </div>
        <div class="preview__body">
          <div class="preview__eyebrow" style="background:${c['brass-500']}"></div>
          <div class="preview__h1" style="background:${c['spruce-900']};opacity:0.82"></div>
          <div class="preview__lede" style="background:${c['spruce-700']};opacity:0.38"></div>
          <div class="preview__btn" style="background:${c['spruce-900']}"></div>
        </div>
        <div class="preview__rule" style="background:linear-gradient(90deg,transparent,${c['brass-500']}99,transparent)"></div>
      </div>
      <div class="card__body">
        <div class="swatches">
          <div class="swatch" style="background:${c['spruce-900']}"></div>
          <div class="swatch" style="background:${c['brass-500']}"></div>
          <div class="swatch" style="background:${c['sage-300']}"></div>
          <div class="swatch" style="background:${c['steam-50']};border-color:${c['stone-200']}"></div>
        </div>
        <p class="card__name">${t._label}</p>
        <p class="card__desc">${t._description}</p>
        <a class="card__cta" href="${url}"
           style="background:${c['spruce-900']};color:${c['steam-50']}">
          View ${t._label} version →
        </a>
      </div>
    </div>`;
}

function buildChooser() {
  const themes = ['spruce', 'cobalt', 'charcoal'].map(loadThemeMeta).filter(Boolean);
  const cards = themes.map((t) => chooserCard(t, RAW_BASE_URL)).join('');
  const feedbackHref = `mailto:${config.review.feedbackTo}?cc=${encodeURIComponent(config.review.feedbackCc)}&subject=${encodeURIComponent("Jane's Spa — design feedback")}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Jane's Spa — Choose a design</title>
  <meta name="robots" content="noindex,nofollow">
  <meta name="theme-color" content="#16302B">
  <style>
    *,*::before,*::after{box-sizing:border-box}
    body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#ede9e0;color:#1a1a1a;min-height:100vh}
    .page{max-width:1100px;margin:0 auto;padding:clamp(40px,7vw,80px) clamp(20px,5vw,48px)}
    .masthead{text-align:center;margin-bottom:clamp(36px,6vw,56px)}
    .masthead__title{font-size:clamp(1.5rem,3.5vw,2.5rem);font-weight:300;letter-spacing:.04em;margin:0 0 12px;color:#16302b}
    .masthead__sub{font-size:1rem;color:#666;margin:0;max-width:48em;margin-inline:auto;line-height:1.6}
    .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:24px;margin-bottom:clamp(36px,6vw,56px)}
    .card{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.09);display:flex;flex-direction:column}
    .preview{height:210px;display:flex;flex-direction:column;overflow:hidden}
    .preview__bar{height:38px;display:flex;align-items:center;padding:0 18px;gap:10px;flex-shrink:0}
    .preview__dot{width:10px;height:10px;border-radius:50%;opacity:.5}
    .preview__wordmark{font-size:12px;font-weight:600;letter-spacing:.1em;font-family:Georgia,serif;font-style:italic}
    .preview__body{flex:1;padding:18px 22px 14px;display:flex;flex-direction:column;gap:9px}
    .preview__eyebrow{height:7px;width:52px;border-radius:2px}
    .preview__h1{height:20px;width:140px;border-radius:3px}
    .preview__lede{height:10px;width:185px;border-radius:2px}
    .preview__btn{height:30px;width:88px;border-radius:7px}
    .preview__rule{height:1.5px}
    .card__body{padding:22px;display:flex;flex-direction:column;gap:10px;flex:1}
    .swatches{display:flex;gap:7px}
    .swatch{width:22px;height:22px;border-radius:50%;border:1.5px solid rgba(0,0,0,.1)}
    .card__name{font-size:1rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin:0}
    .card__desc{font-size:.875rem;line-height:1.55;color:#555;margin:0;flex:1}
    .card__cta{display:block;text-align:center;padding:11px 20px;border-radius:8px;font-size:.875rem;font-weight:600;letter-spacing:.06em;text-decoration:none;margin-top:4px;transition:opacity .2s}
    .card__cta:hover{opacity:.87}
    .footer{display:flex;flex-direction:column;align-items:center;gap:16px}
    .feedback-btn{display:inline-block;padding:11px 28px;border:1.5px solid #555;border-radius:100px;font-size:.875rem;color:#333;text-decoration:none;font-weight:500;transition:background .18s}
    .feedback-btn:hover{background:rgba(0,0,0,.04)}
    .footer-note{font-size:.8125rem;color:#999;text-align:center;margin:0;max-width:44em}
  </style>
</head>
<body>
<div class="page">
  <header class="masthead">
    <h1 class="masthead__title">Jane's Spa — Design Review</h1>
    <p class="masthead__sub">Three colour directions, one codebase, identical content and copy. Pick the palette that feels most like Jane's — promoting the winner takes about two minutes.</p>
  </header>
  <div class="cards">${cards}
  </div>
  <footer class="footer">
    <a class="feedback-btn" href="${feedbackHref}">Send feedback →</a>
    <p class="footer-note">All three builds are identical in content — services, prices, hours, copy. Only colours and logo rendering differ.</p>
  </footer>
</div>
</body>
</html>`;

  fs.mkdirSync(ROOT_DIST, { recursive: true });
  fs.writeFileSync(path.join(ROOT_DIST, 'index.html'), html);
  console.log(`built chooser -> dist/index.html`);
}

build();
