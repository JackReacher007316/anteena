/* Install prompt and service-worker registration for the Anteena PWA. */
(() => {
  'use strict';
  let installPrompt = null;
  const installButton = document.getElementById('btn-install-app');
  const status = document.getElementById('pwa-status');
  const show = message => {
    if (!status) return;
    status.textContent = message;
    status.classList.add('visible');
    clearTimeout(show.timer);
    show.timer = setTimeout(() => status.classList.remove('visible'), 7000);
  };

  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const syncButton = () => {
    if (!installButton) return;
    if (window.anteenaDesktop?.isDesktop) {
      installButton.textContent = '✓ Anteena Desktop';
      installButton.setAttribute('aria-disabled', 'true');
      installButton.classList.add('is-installed');
      return;
    }
    installButton.textContent = isInstalled() ? '✓ Anteena app installed' : '⬇ Install Anteena software';
    installButton.setAttribute('aria-disabled', String(isInstalled()));
    installButton.classList.toggle('is-installed', isInstalled());
  };

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    syncButton();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    syncButton();
    show('Anteena is installed. Open it from your desktop, Start menu, or app launcher.');
  });
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', syncButton);

  installButton?.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      installButton.click();
    }
  });
  installButton?.addEventListener('click', async () => {
    if (isInstalled()) {
      show('Anteena is already installed on this device.');
      return;
    }
    if (!installPrompt) {
      show('To install: use your browser menu → Install Anteena app (Chrome/Edge), or Add to Home Screen (mobile Safari).');
      return;
    }
    installButton.setAttribute('aria-disabled', 'true');
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    installPrompt = null;
    syncButton();
    show(choice?.outcome === 'accepted' ? 'Installing Anteena…' : 'Install cancelled. You can install later from your browser menu.');
  });

  const openShortcut = () => {
    if (location.hash === '#review') document.getElementById('btn-open-review')?.click();
    if (location.hash === '#matlab') document.getElementById('btn-open-matlab')?.click();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openShortcut, { once: true });
  else openShortcut();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js', { scope: './' })
        .then(registration => {
          registration.update().catch(() => {});
          if (registration.waiting) registration.waiting.postMessage('SKIP_WAITING');
          registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            worker?.addEventListener('statechange', () => {
              if (worker.state === 'installed' && navigator.serviceWorker.controller) show('Anteena app updated. Reload to use the latest version.');
            });
          });
        })
        .catch(() => show('Offline app-shell setup failed. The website can still be used online.'));
    }, { once: true });
  }
  syncButton();
})();
