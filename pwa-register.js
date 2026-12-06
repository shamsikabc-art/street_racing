(() => {
  if (!window.isSecureContext || !('serviceWorker' in navigator) ||
      !/^https?:$/.test(location.protocol)) return;
  const script = document.currentScript;
  const workerURL = new URL('./sw.js', script.src);
  const scope = new URL('./', script.src);
  function register() {
    navigator.serviceWorker.register(workerURL.href, {
      scope: scope.href, updateViaCache: 'none'
    }).catch(error => console.warn('7VIK PWA:', error));
  }
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
})();
