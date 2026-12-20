/* Anteena installable app shell. Dynamic antenna data and all external services stay online-only. */
'use strict';

const CACHE_PREFIX = 'anteena-pwa-shell-';
const CACHE_NAME = `${CACHE_PREFIX}v10`;
const APP_SHELL = [
  './',
  './index.html',
  './guide.html',
  './login.html',
  './login.css',
  './login.js',
  './app.js',
  './ai-config.js',
  './firebase-ai.bundle.js',
  './style.css',
  './clean-theme.css',
  './reference_curves.js',
  './touchstone.js',
  './pwa.js',
  './manifest.webmanifest',
  './icons/anteena-192.png',
  './icons/anteena-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          const fallback = url.pathname.endsWith('/login.html') ? './login.html' : './index.html';
          return caches.match(fallback);
        })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
