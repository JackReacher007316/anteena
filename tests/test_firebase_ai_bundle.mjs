import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const bundle = readFileSync(new URL('../dashboard/firebase-ai.bundle.js', import.meta.url), 'utf8');

function loadBundle(firebaseConfig) {
  const window = { ANTEENA_AI_CONFIG: { firebase: firebaseConfig } };
  const context = {
    window,
    console,
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    fetch,
    AbortController,
    TextEncoder,
    TextDecoder,
    crypto: globalThis.crypto,
  };
  context.globalThis = context;
  vm.runInNewContext(bundle, context);
  return window.anteenaFirebaseAI;
}

test('reports Firebase Web and App Check placeholders as incomplete', () => {
  const ai = loadBundle({
    apiKey: 'YOUR_FIREBASE_WEB_API_KEY',
    authDomain: 'anteena-6860b.firebaseapp.com',
    projectId: 'anteena-6860b',
    appId: 'YOUR_FIREBASE_WEB_APP_ID',
    appCheckSiteKey: 'YOUR_RECAPTCHA_V3_SITE_KEY',
  });
  const status = ai.status();
  assert.equal(status.configured, false);
  assert.match(status.message, /apiKey, appId, appCheckSiteKey/);
});

test('fails closed before generating if Firebase/App Check config is missing', async () => {
  const ai = loadBundle({ projectId: 'anteena-6860b' });
  await assert.rejects(
    ai.generateContent('test prompt'),
    /Firebase AI Logic setup is incomplete/,
  );
});

test('recognizes a complete public client configuration without exposing secrets', () => {
  const ai = loadBundle({
    apiKey: 'public-web-api-key',
    authDomain: 'anteena-6860b.firebaseapp.com',
    projectId: 'anteena-6860b',
    storageBucket: 'anteena-6860b.firebasestorage.app',
    messagingSenderId: '931271770915',
    appId: 'web-app-id',
    appCheckSiteKey: 'recaptcha-site-key',
  });
  const status = ai.status();
  assert.equal(status.configured, true);
  assert.equal(status.model, 'gemini-3.5-flash-lite');
  assert.equal(JSON.stringify(status).includes('public-web-api-key'), false);
});
