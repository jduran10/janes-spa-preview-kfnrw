#!/usr/bin/env node
/* Link & asset integrity crawler for janesspa-site dist build. Read-only. TEMP review script. */
const fs = require('fs');
const path = require('path');

const DIST = 'C:/SaaSStudio/janesspa-site/dist';
const BASE = '/janesspa-site';
const issues = [];
const passes = [];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const allFiles = walk(DIST);
const htmlFiles = allFiles.filter(f => f.endsWith('.html'));
const cssFiles = allFiles.filter(f => f.endsWith('.css'));

function rel(p) { return '/' + path.relative(DIST, p).split(path.sep).join('/'); }

// ---- collect ids per html file ----
const idsByFile = {};
for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const ids = new Set();
  for (const m of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) ids.add(m[1]);
  for (const m of html.matchAll(/<a\b[^>]*\bname\s*=\s*["']([^"']+)["']/g)) ids.add(m[1]);
  idsByFile[f] = ids;
}

// resolve an internal URL path (no query/hash) to a dist file, or null
function resolveInternal(urlPath) {
  if (!urlPath.startsWith(BASE + '/') && urlPath !== BASE) return { err: 'outside-base' };
  let sub = urlPath === BASE ? '/' : urlPath.slice(BASE.length);
  sub = decodeURIComponent(sub);
  const fsPath = path.join(DIST, sub.replace(/^\//, ''));
  if (sub.endsWith('/')) {
    const idx = path.join(fsPath, 'index.html');
    return fs.existsSync(idx) ? { file: idx } : { err: 'missing' };
  }
  if (fs.existsSync(fsPath) && fs.statSync(fsPath).isFile()) return { file: fsPath };
  const idx = path.join(fsPath, 'index.html');
  if (fs.existsSync(idx)) return { file: idx, note: 'no-trailing-slash' };
  return { err: 'missing' };
}

const URL_ATTR_RE = /<(a|link|script|img|source|iframe|form|video|audio|use)\b([^>]*)>/gi;
function attrs(tagBody) {
  const out = {};
  for (const m of tagBody.matchAll(/([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
    out[m[1].toLowerCase()] = m[3] !== undefined ? m[3] : m[4];
  }
  return out;
}

let externalLinks = [];
let checkedLinks = 0, checkedAnchors = 0, checkedAssets = 0;

for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const page = rel(f);

  for (const m of html.matchAll(/\{\{[^}]*\}\}/g)) {
    issues.push(`[token] ${page}: leftover template token ${JSON.stringify(m[0].slice(0, 80))}`);
  }
  for (const m of html.matchAll(/<!--\s*(partial|include)[^>]*-->/gi)) {
    issues.push(`[partial] ${page}: unresolved partial marker ${JSON.stringify(m[0].slice(0, 100))}`);
  }

  for (const tag of html.matchAll(URL_ATTR_RE)) {
    const a = attrs(tag[2]);
    const urls = [];
    if (a.href !== undefined) urls.push(['href', a.href]);
    if (a.src !== undefined) urls.push(['src', a.src]);
    if (a['xlink:href'] !== undefined) urls.push(['xlink:href', a['xlink:href']]);
    if (a.srcset) {
      for (const part of a.srcset.split(',')) {
        const u = part.trim().split(/\s+/)[0];
        if (u) urls.push(['srcset', u]);
      }
    }
    if (a.action !== undefined) urls.push(['action', a.action]);

    for (const [attr, raw] of urls) {
      const url = raw.trim();
      if (url === '') { issues.push(`[empty] ${page}: <${tag[1]} ${attr}=""> empty URL`); continue; }
      if (/^(mailto:|tel:|sms:|javascript:|data:)/i.test(url)) continue;
      if (/^https?:\/\//i.test(url) || url.startsWith('//')) {
        externalLinks.push({ page, tag: tag[1], attr, url, tagAttrs: a });
        continue;
      }
      if (url.startsWith('#')) {
        checkedAnchors++;
        const id = decodeURIComponent(url.slice(1));
        if (id && !idsByFile[f].has(id)) issues.push(`[anchor] ${page}: href="${url}" — no element with id="${id}" on this page`);
        continue;
      }
      const hashIdx = url.indexOf('#');
      const frag = hashIdx >= 0 ? url.slice(hashIdx + 1) : null;
      let pathPart = (hashIdx >= 0 ? url.slice(0, hashIdx) : url).split('?')[0];
      if (!pathPart.startsWith('/')) {
        issues.push(`[relative] ${page}: <${tag[1]} ${attr}="${url}"> relative URL (build uses absolute ${BASE}/ paths) — verify it resolves`);
        continue;
      }
      if (!pathPart.startsWith(BASE)) {
        issues.push(`[base] ${page}: <${tag[1]} ${attr}="${url}"> root-relative URL missing ${BASE} prefix — will 404 on GitHub Pages project site`);
        continue;
      }
      const res = resolveInternal(pathPart);
      const isAsset = tag[1] !== 'a';
      if (res.err === 'missing') {
        issues.push(`[${isAsset ? 'asset' : 'link'}] ${page}: <${tag[1]} ${attr}="${url}"> target not found in dist`);
        continue;
      }
      if (res.note === 'no-trailing-slash') {
        issues.push(`[slash] ${page}: <${tag[1]} ${attr}="${url}"> resolves only via /index.html — should end with "/"`);
      }
      isAsset ? checkedAssets++ : checkedLinks++;
      if (frag !== null && frag !== '' && res.file && res.file.endsWith('.html')) {
        checkedAnchors++;
        if (!idsByFile[res.file].has(decodeURIComponent(frag))) {
          issues.push(`[anchor] ${page}: href="${url}" — id="${frag}" not found in ${rel(res.file)}`);
        }
      }
    }
  }

  for (const m of html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const u = m[1].trim();
    if (/^(data:|https?:)/i.test(u)) continue;
    if (u.startsWith('/')) {
      if (!u.startsWith(BASE)) { issues.push(`[base] ${page}: inline url(${u}) missing ${BASE} prefix`); continue; }
      if (resolveInternal(u.split('?')[0].split('#')[0]).err) issues.push(`[asset] ${page}: inline url(${u}) not found`);
      else checkedAssets++;
    }
  }
}

// ---- CSS url() refs ----
for (const cf of cssFiles) {
  const css = fs.readFileSync(cf, 'utf8');
  const cssRel = rel(cf);
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    let u = m[1].trim();
    if (/^(data:|https?:|#)/i.test(u)) continue;
    u = u.split('?')[0].split('#')[0];
    let target;
    if (u.startsWith('/')) {
      if (!u.startsWith(BASE)) { issues.push(`[base] ${cssRel}: url(${m[1]}) missing ${BASE} prefix`); continue; }
      const r = resolveInternal(u);
      if (r.err) { issues.push(`[asset] ${cssRel}: url(${m[1]}) not found in dist`); continue; }
      target = r.file;
    } else {
      target = path.resolve(path.dirname(cf), u);
      if (!fs.existsSync(target)) { issues.push(`[asset] ${cssRel}: url(${m[1]}) not found (resolved relative to CSS)`); continue; }
    }
    checkedAssets++;
  }
  for (const m of css.matchAll(/\{\{[^}]*\}\}/g)) {
    issues.push(`[token] ${cssRel}: leftover template token ${JSON.stringify(m[0].slice(0, 80))}`);
  }
}

// ---- JS files: leftover tokens ----
for (const jf of allFiles.filter(f => f.endsWith('.js'))) {
  const js = fs.readFileSync(jf, 'utf8');
  for (const m of js.matchAll(/\{\{[a-zA-Z0-9_. -]+\}\}/g)) {
    issues.push(`[token] ${rel(jf)}: leftover template token ${JSON.stringify(m[0])}`);
  }
}

// ---- webmanifest icon refs ----
const manifest = path.join(DIST, 'assets/img/site.webmanifest');
if (fs.existsSync(manifest)) {
  try {
    const mj = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    for (const icon of (mj.icons || [])) {
      const src = icon.src || '';
      if (src.startsWith('/')) {
        if (!src.startsWith(BASE)) issues.push(`[base] /assets/img/site.webmanifest: icon src "${src}" missing ${BASE} prefix`);
        else if (resolveInternal(src).err) issues.push(`[asset] /assets/img/site.webmanifest: icon src "${src}" not found`);
        else checkedAssets++;
      } else {
        const t = path.resolve(path.dirname(manifest), src);
        if (!fs.existsSync(t)) issues.push(`[asset] /assets/img/site.webmanifest: icon src "${src}" not found relative to manifest`);
        else checkedAssets++;
      }
    }
  } catch (e) { issues.push(`[manifest] site.webmanifest invalid JSON: ${e.message}`); }
}

// ---- external link policy ----
const extSet = new Set();
for (const e of externalLinks) {
  if (e.url.startsWith('http://') || e.url.startsWith('//')) {
    issues.push(`[https] ${e.page}: <${e.tag} ${e.attr}="${e.url}"> external link not https`);
  }
  if (e.tag === 'a') {
    const relAttr = (e.tagAttrs.rel || '').toLowerCase();
    const blank = (e.tagAttrs.target || '') === '_blank';
    const commerce = /anycard\.ca/i.test(e.url);
    if (blank && !/noopener/.test(relAttr)) {
      issues.push(`[noopener] ${e.page}: <a href="${e.url}" target="_blank"> missing rel="noopener"${commerce ? ' (external commerce: anycard.ca)' : ''}`);
    }
    if (commerce && !blank) {
      issues.push(`[info-commerce] ${e.page}: anycard.ca link opens in SAME tab (no target="_blank"): href="${e.url}" rel="${relAttr}"`);
    }
  }
  extSet.add(`${e.url} [tag=${e.tag} rel=${e.tagAttrs.rel || '-'} target=${e.tagAttrs.target || '-'}]`);
}

if (fs.existsSync(path.join(DIST, '404.html'))) passes.push('404.html exists at dist root');
else issues.push('[404] dist/404.html missing');

console.log('=== STATS ===');
console.log(`html pages: ${htmlFiles.length}, css: ${cssFiles.length}`);
console.log(`internal links ok: ${checkedLinks}, anchors checked: ${checkedAnchors}, asset refs ok: ${checkedAssets}`);
console.log('\n=== EXTERNAL URLS (' + extSet.size + ') ===');
for (const k of [...extSet].sort()) console.log('  ' + k);
console.log('\n=== ISSUES (' + issues.length + ') ===');
for (const i of issues) console.log(i);
console.log('\n=== PASSES ===');
for (const p of passes) console.log(p);
