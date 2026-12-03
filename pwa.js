(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const toast = (key) => window.PriceApp && window.PriceApp.toast(window.PriceApp.t(key));

  // ---------- Offline indicator ----------
  const offlinePill = $('offlinePill');
  function syncOnline() { offlinePill.hidden = navigator.onLine; }
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);
  syncOnline();

  // ---------- Install button ----------
  const installBtn = $('installBtn');
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => {});
    deferredPrompt = null;
    installBtn.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    installBtn.hidden = true;
    toast('appInstalled');
  });

  // ---------- Service worker + update prompt ----------
  if (!('serviceWorker' in navigator)) return;

  const updateBar = $('updateBar');
  const hadController = !!navigator.serviceWorker.controller;
  let reloadRequested = false;
  let reloading = false;

  function showUpdate(worker) {
    updateBar.hidden = false;
    $('updateBtn').onclick = () => {
      reloadRequested = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
    $('updateDismiss').onclick = () => { updateBar.hidden = true; };
  }

  // Reload once the new worker has taken over, but only if the user asked for it
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloadRequested || reloading) return;
    reloading = true;
    location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);

      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdate(worker);
          } else if (worker.state === 'activated' && !hadController) {
            toast('readyOffline');
          }
        });
      });

      // Installed PWAs can stay open for days: look for updates now and then
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      setInterval(check, 60 * 60 * 1000);
    }).catch((err) => console.warn('Service worker registration failed:', err));
  });
})();
