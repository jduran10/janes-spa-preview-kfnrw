#!/usr/bin/env node
/**
 * Tiny local preview server (no dependencies).
 *   node build.js && node serve.js     -> http://localhost:5173
 * Serves dist/ and transparently strips the deploy base path, so the same
 * build works locally and on GitHub Pages.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const PORT = process.env.PORT || 5173;

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
let BASE = '';
try {
  BASE = new URL(config.seo.baseUrl).pathname.replace(/\/+$/, '');
} catch {}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webmanifest': 'application/manifest+json',
};

http
  .createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(new URL(req.url, `http://localhost:${PORT}`).pathname);
    } catch {
      res.writeHead(400).end('bad request');
      return;
    }
    if (BASE && urlPath.startsWith(BASE)) urlPath = urlPath.slice(BASE.length) || '/';
    if (urlPath.endsWith('/')) urlPath += 'index.html';

    const file = path.join(DIST, urlPath);
    if (!file.startsWith(DIST)) {
      res.writeHead(403).end('forbidden');
      return;
    }

    let target = file;
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      if (fs.existsSync(path.join(target, 'index.html'))) {
        target = path.join(target, 'index.html');
      } else {
        target = path.join(DIST, '404.html');
        if (!fs.existsSync(target)) {
          res.writeHead(404).end('not found');
          return;
        }
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync(target));
        return;
      }
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(fs.readFileSync(target));
  })
  .listen(PORT, () => console.log(`serving dist/ at http://localhost:${PORT}${BASE || ''}/ (base "${BASE}")`));
