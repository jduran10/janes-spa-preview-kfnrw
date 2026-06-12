// Link & asset integrity audit for dist/ — run: node tools/audit-links.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const BASE = '/janesspa-site';

const problems = [];
const notes = [];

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

function rel(f) { return path.relative(ROOT, f).replace(/\\/g, '/'); }

// --- collect ids per html file ---
const idsByFile = new Map();
for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const ids = new Set();
  for (const m of html.matchAll(/\bid\s*=\s*"([^"]+)"/g)) ids.add(m[1]);
  for (const m of html.matchAll(/\bid\s*=\s*'([^']+)'/g)) ids.add(m[1]);
  for (const m of html.matchAll(/<a[^>]*\bname\s*=\s*"([^"]+)"/g)) ids.add(m[1]);
  idsByFile.set(f, ids);
}

// Map an internal URL path (starting with BASE) to a dist file.
// Returns { file, exists } — file is best-guess target.
function resolveInternal(urlPath) {
  let p = urlPath;
  if (p === BASE) p = BASE + '/';
  if (!p.startsWith(BASE + '/')) return { file: null, exists: false };
  let sub = p.slice(BASE.length); // begins with /
  sub = decodeURIComponent(sub);
  if (sub.endsWith('/')) sub += 'index.html';
  let candidate = path.join(DIST, sub);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return { file: candidate, exists: true };
  // extensionless: try dir/index.html
  if (!path.extname(sub)) {
    const c2 = path.join(DIST, sub, 'index.html');
    if (fs.existsSync(c2)) return { file: c2, exists: true, slashMissing: true };
  }
  return { file: candidate, exists: false };
}

// --- scan HTML files ---
for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const here = rel(f);

  // leftover template tokens / unresolved partials
  for (const m of html.matchAll(/\{\{[^}]*\}\}|\{%[^%]*%\}|<!--\s*(?:partial|include)[^>]*-->|@@include/gi)) {
    problems.push(`[token] ${here}: leftover template token "${m[0].slice(0, 80)}"`);
  }

  // every tag with href/src/srcset/poster/data-src + detect target/rel on anchors
  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
  for (const tm of html.matchAll(tagRe)) {
    const [, tag, attrs] = tm;
    const get = (name) => {
      const r = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i');
      const m2 = attrs.match(r);
      return m2 ? (m2[2] ?? m2[3]) : null;
    };
    const urls = [];
    const href = get('href');
    const src = get('src');
    const poster = get('poster');
    const srcset = get('srcset');
    if (href != null) urls.push(href);
    if (src != null) urls.push(src);
    if (poster != null) urls.push(poster);
    if (srcset) for (const part of srcset.split(',')) {
      const u = part.trim().split(/\s+/)[0];
      if (u) urls.push(u);
    }

    for (const raw of urls) {
      const url = raw.trim();
      if (url === '') { problems.push(`[empty] ${here}: <${tag}> has empty href/src`); continue; }
      if (/^(mailto:|tel:|sms:|javascript:|data:)/i.test(url)) continue;

      if (/^https?:\/\//i.test(url)) {
        if (/^http:\/\//i.test(url)) problems.push(`[http] ${here}: insecure http link ${url}`);
        const target = get('target');
        const relAttr = (get('rel') || '').toLowerCase();
        if (/anycard\.ca/i.test(url)) {
          if (target === '_blank' && !/\bnoopener\b/.test(relAttr) && !/\bnoreferrer\b/.test(relAttr)) {
            problems.push(`[noopener] ${here}: anycard.ca link with target=_blank missing rel=noopener: ${url}`);
          }
          if (target !== '_blank') notes.push(`[info] ${here}: anycard.ca link opens in same tab (no target=_blank): ${url}`);
        } else if (target === '_blank' && !/\bnoopener\b/.test(relAttr) && !/\bnoreferrer\b/.test(relAttr)) {
          problems.push(`[noopener] ${here}: external target=_blank missing rel=noopener: ${url}`);
        }
        if (/EDIT-ME/i.test(url)) notes.push(`[placeholder] ${here}: EDIT-ME placeholder URL: ${url}`);
        continue;
      }
      if (/^\/\//.test(url)) { problems.push(`[proto-rel] ${here}: protocol-relative URL ${url}`); continue; }

      // split fragment
      const hashIdx = url.indexOf('#');
      const frag = hashIdx >= 0 ? url.slice(hashIdx + 1) : null;
      const pathPart = hashIdx >= 0 ? url.slice(0, hashIdx) : url;

      let targetFile = null;
      if (pathPart === '') {
        targetFile = f; // same-page anchor
      } else if (pathPart.startsWith(BASE + '/') || pathPart === BASE) {
        const r = resolveInternal(pathPart.split('?')[0]);
        if (!r.exists) { problems.push(`[broken-link] ${here}: ${url} -> no file at dist${pathPart.slice(BASE.length) || '/'}`); continue; }
        if (r.slashMissing) notes.push(`[slash] ${here}: ${url} resolves only via appended /index.html (missing trailing slash)`);
        targetFile = r.file;
      } else if (pathPart.startsWith('/')) {
        problems.push(`[base-path] ${here}: root-relative link missing ${BASE} prefix: ${url}`);
        continue;
      } else {
        // relative URL — resolve against current page dir
        const resolved = path.resolve(path.dirname(f), pathPart.split('?')[0]);
        let cand = resolved;
        if (pathPart.endsWith('/')) cand = path.join(resolved, 'index.html');
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) targetFile = cand;
        else if (!path.extname(cand) && fs.existsSync(path.join(cand, 'index.html'))) targetFile = path.join(cand, 'index.html');
        else { problems.push(`[broken-rel] ${here}: relative URL ${url} does not resolve in dist`); continue; }
        notes.push(`[info] ${here}: relative (not ${BASE}-prefixed) URL used: ${url}`);
      }

      if (frag !== null && frag !== '') {
        if (!targetFile.endsWith('.html')) continue;
        const ids = idsByFile.get(targetFile);
        if (!ids || !ids.has(frag)) {
          problems.push(`[broken-anchor] ${here}: ${url} -> id "${frag}" not found in ${rel(targetFile)}`);
        }
      }
    }
  }

  // inline style url() refs
  for (const m of html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const u = m[1].trim();
    if (/^(data:|https?:)/i.test(u)) continue;
    let cand;
    if (u.startsWith(BASE + '/')) cand = path.join(DIST, u.slice(BASE.length));
    else if (u.startsWith('/')) { problems.push(`[base-path] ${here}: inline css url() missing ${BASE}: ${u}`); continue; }
    else cand = path.resolve(path.dirname(f), u);
    if (!fs.existsSync(cand)) problems.push(`[asset] ${here}: inline css url(${u}) missing`);
  }
}

// --- scan CSS files for url() assets ---
for (const f of cssFiles) {
  const css = fs.readFileSync(f, 'utf8');
  const here = rel(f);
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g)) {
    const u = m[1].trim().split('#')[0].split('?')[0];
    if (/^(data:|https?:|\/\/)/i.test(u)) {
      if (/^http:\/\//i.test(u)) problems.push(`[http] ${here}: insecure css url ${u}`);
      continue;
    }
    let cand;
    if (u.startsWith(BASE + '/')) cand = path.join(DIST, u.slice(BASE.length));
    else if (u.startsWith('/')) { problems.push(`[base-path] ${here}: css url() missing ${BASE} prefix: ${u}`); continue; }
    else cand = path.resolve(path.dirname(f), u);
    if (!fs.existsSync(cand)) problems.push(`[asset] ${here}: css url(${m[1]}) -> missing file`);
  }
  for (const m of css.matchAll(/\{\{[^}]*\}\}/g)) problems.push(`[token] ${here}: leftover token ${m[0]}`);
}

// --- 404.html at dist root ---
if (!fs.existsSync(path.join(DIST, '404.html'))) problems.push('[404] dist/404.html missing');
else notes.push('[ok] dist/404.html present');

// --- summary ---
console.log(`Scanned ${htmlFiles.length} HTML files, ${cssFiles.length} CSS files.`);
console.log(`\n=== PROBLEMS (${problems.length}) ===`);
for (const p of [...new Set(problems)]) console.log(p);
console.log(`\n=== NOTES (${[...new Set(notes)].length}) ===`);
for (const n of [...new Set(notes)]) console.log(n);
