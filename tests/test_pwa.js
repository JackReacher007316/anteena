'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', 'dashboard');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.name, 'Anteena Antenna Workstation');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.scope, './');
assert.equal(manifest.start_url, './?source=installed-app');
for (const icon of manifest.icons) {
  const file = path.join(root, icon.src.replace(/^\.\//, ''));
  assert.ok(fs.existsSync(file), `missing PWA icon: ${file}`);
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
}
for (const file of ['index.html', 'guide.html', 'app.js', 'style.css', 'reference_curves.js', 'touchstone.js', 'pwa.js', 'service-worker.js']) {
  assert.ok(fs.existsSync(path.join(root, file)), `missing app file ${file}`);
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
assert.match(html, /Anteena AI/);
assert.ok(html.indexOf('aria-label="Anteena AI antenna review"') < html.indexOf('id="review-summary"'));
assert.match(html, /The shared OpenAI key is stored server-side/);
const aiConfig = fs.readFileSync(path.join(root, 'ai-config.js'), 'utf8');
assert.match(aiConfig, /sharedVisionEndpoint/);
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
assert.match(app, /fetch\(sharedVisionEndpointUrl/);
assert.match(app, /Shared OpenAI configuration error/);
const serviceWorker = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
assert.match(serviceWorker, /const CACHE_NAME = `\$\{CACHE_PREFIX\}v12`;/);
assert.match(serviceWorker, /'\.\/guide\.html'/);
assert.match(html, /id="btn-install-app"/);
assert.match(html, /src="pwa\.js"/);
console.log('PWA manifest, icons, and shell tests passed.');
