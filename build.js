#!/usr/bin/env node
/**
 * Jane's Spa — zero-dependency static site build.
 *
 *   node build.js              build to dist/ using site.config.json
 *   node build.js --base=/foo  override the URL prefix for internal links
 *
 * How it works:
 *   - src/pages/**.html are templates. Each may start with a front-matter
 *     comment:  <!--page {"title": "...", "description": "..."} -->
 *   - {{> name}} includes src/partials/name.html ({{> content/specials}}
 *     includes src/content/specials.html — that file is the one the front
 *     desk edits for specials).
 *   - {{dotted.path}} tokens resolve against site.config.json plus the
 *     computed values: base, year, hoursHtml, jsonld, page.*
 *   - dist/css/tokens.css is generated from theme.colors/theme.fonts, so a
 *     rebrand (name, tagline, logo, palette) is a one-file edit.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

const BASE_URL = String(config.seo.baseUrl || '').replace(/\/+$/, '');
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
      // preview builds are kept out of search indexes and carry the
      // review-mode routing meta; production builds get neither.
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
  console.log(`built ${pageFiles.length} pages -> dist/ (base="${BASE}")`);
  if (warnings.length) {
    console.warn(`${warnings.length} warning(s)`);
    process.exitCode = 0; // warnings are non-fatal; missing tokens render empty
  }
}

build();
