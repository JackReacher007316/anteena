'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.equal(pkg.version, '1.1.0');
assert.equal(pkg.build.productName, 'Anteena');
assert.equal(pkg.build.appId, 'com.anteena.workstation');
assert.equal(pkg.build.nsis.oneClick, false);
assert.equal(pkg.build.nsis.createDesktopShortcut, true);
assert.ok(pkg.build.extraResources.some(item => item.to === 'runtime/AnteenaBridge.exe'));
for (const file of ['desktop/main.js', 'desktop/preload.js', 'desktop/assets/anteena.ico', '.github/workflows/desktop-installer.yml']) {
  assert.ok(fs.existsSync(path.join(root, file)), `missing desktop component: ${file}`);
}
const main = fs.readFileSync(path.join(root, 'desktop/main.js'), 'utf8');
assert.match(main, /safeStorage\.encryptString/);
assert.match(main, /ANTENNA_USER_DATA_DIR|ANTEENA_USER_DATA_DIR/);
assert.match(main, /127\.0\.0\.1/);
assert.match(main, /contextIsolation: true/);
assert.match(main, /nodeIntegration: false/);
assert.match(main, /Engineering AI Copilot/);
const html = fs.readFileSync(path.join(root, 'dashboard/index.html'), 'utf8');
assert.match(html, /Download Windows software/);
assert.match(html, /releases\/latest\/download\/Anteena-Setup-1\.1\.0-x64\.exe/);
assert.match(html, /desktop-setup-banner/);
assert.match(html, /Connect MATLAB in 3 steps/);
assert.match(html, /CONNECT MATLAB \(LIVE\)/);
assert.match(html, /MATLAB_EXE/);
assert.match(html, /id="btn-open-ai-copilot"/);
assert.match(html, /ai-copilot-modal/);
assert.match(html, /I agree to send my question and recent chat messages/);
assert.match(html, /CST \+ MATLAB field guide/);
const bridge = fs.readFileSync(path.join(root, 'dashboard/bridge_server.py'), 'utf8');
assert.match(bridge, /\/api\/ai\/engineering-chat/);
const guide = fs.readFileSync(path.join(root, 'dashboard/guide.html'), 'utf8');
for (const topic of ['Anteena Engineering Field Guide', 'Connect MATLAB', 'CST Studio Suite workflow', 'RF plots and practical design tips', 'Anteena Engineering AI Copilot', 'placeholder formula', 'hard-coded output paths']) {
  assert.ok(guide.includes(topic), `guide is missing topic: ${topic}`);
}
console.log('Desktop installer, MATLAB setup, and engineering guide tests passed.');
