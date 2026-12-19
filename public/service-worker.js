const CACHE = 'pool-shed-v1.175.0-supplier-ranges';
const CORE = ["./","./index.html","./commercial-audits/index.html","./commercial-audits/embedded.css?v=1.175.0","./assets/img/pb-logo.png","./assets/css/app.css?v=1.175.0","./project-reporting.js?v=1.175.0","./project-labour.js?v=1.175.0","./config.js?v=1.175.0","./error-reports.js?v=1.175.0","./identity-authority.js?v=1.175.0","./audit-authority.js?v=1.175.0","./assets/js/01-legacy-01.js?v=1.175.0","./shared-one-truth-authority.js?v=1.175.0","./assets/js/02-legacy-02.js?v=1.175.0","./assets/js/03-pb-import-governance-v192.js?v=1.175.0","./assets/js/04-pb-product-profile-v196-fix.js?v=1.175.0","./assets/js/05-pb-v1100-inventory-product-hub.js?v=1.175.0","./business-media.js?v=1.175.0","./product-images.js?v=1.175.0","./sales-order-search.js?v=1.175.0","./catalogue-intelligence.js?v=1.175.0","./partial-fulfilment.js?v=1.175.0","./assets/js/06-pb-product-title-persistence-v115-fix.js?v=1.175.0","./bundle-engine.js?v=1.175.0","./bundle-system.js?v=1.175.0","./bundle-studio.js?v=1.175.0","./pool-shed-overhaul.js?v=1.175.0","./sales-order-customer-picker.js?v=1.175.0","./professional-workspace.js?v=1.175.0","./accounting-workspace.js?v=1.175.0","./finance-command-engine.js?v=1.175.0","./fleet-workspace.js?v=1.175.0","./van-stock.js?v=1.175.0","./purchases-ledger-workspace.js?v=1.175.0","./sales-invoicing-workspace.js?v=1.175.0","./customer-account.js?v=1.175.0","./accounts-home.js?v=1.175.0","./finance-command-workspace.js?v=1.175.0","./analytics-command-engine.js?v=1.175.0","./analytics-command-workspace.js?v=1.175.0","./settings-permissions-engine.js?v=1.175.0","./ps-icons.js?v=1.175.0","./ps-dialog.js?v=1.175.0","./ps-shortcuts.js?v=1.175.0","./back-office-frame.js?v=1.175.0","./jump-to.js?v=1.175.0","./saved-views.js?v=1.175.0","./record-router.js?v=1.175.0","./notifications-command-engine.js?v=1.175.0","./action-authority.js?v=1.175.0","./approval-authority.js?v=1.175.0","./action-approval-integrations.js?v=1.175.0","./action-source-adapters.js?v=1.175.0","./my-work-workspace.js?v=1.175.0","./notifications-command-workspace.js?v=1.175.0","./automation-command-engine.js?v=1.175.0","./automation-command-workspace.js?v=1.175.0","./azzy-guide.js?v=1.175.0","./azzy-jarvis-host.js?v=1.175.0","./azzy-jarvis.css?v=1.175.0-startup-v1","./assets/img/azzy-jarvis-64.png","./assets/img/azzy-jarvis-192.png","./production-readiness-engine.js?v=1.175.0","./settings-command-workspace.js?v=1.175.0","./project-engine.js?v=1.175.0","./project-documents.js?v=1.175.0","./project-billing.js?v=1.175.0","./project-workspace.js?v=1.175.0","./project-design-parity.js?v=1.175.0","./project-setup-tools.js?v=1.175.0","./sales-workspace.js?v=1.175.0","./sales-order-flow.js?v=1.175.0","./sales-uninvoice.js?v=1.175.0","./stock-flow.js?v=1.175.0","./fulfilment-tab.js?v=1.175.0","./warehouse-workspace.js?v=1.175.0","./purchase-workspace.js?v=1.175.0","./purchase-order-flow.js?v=1.175.0","./supplier-command-engine.js?v=1.175.0","./supplier-command-workspace.js?v=1.175.0","./product-hub-engine.js?v=1.175.0","./product-hub-workspace.js?v=1.175.0","./core-stock.js?v=1.175.0","./catalogue-list.js?v=1.175.0","./product-editor.js?v=1.175.0","./po-receive.js?v=1.175.0","./bundles.js?v=1.175.0","./stock-import.js?v=1.175.0","./product-data.js?v=1.175.0","./smart-search.js?v=1.175.0","./customer-search.js?v=1.175.0","./supplier-account.js?v=1.175.0","./suppliers.js?v=1.175.0","./order-start.js?v=1.175.0","./bulk-fulfilment.js?v=1.175.0","./stock-insights.js?v=1.175.0","./customer-credit.js?v=1.175.0","./po-paste-lines.js?v=1.175.0","./list-columns.js?v=1.175.0","./customer-plus.js?v=1.175.0","./order-plus.js?v=1.175.0","./warehouse-plus.js?v=1.175.0","./ops-plus.js?v=1.175.0","./supplier-portal.js?v=1.175.0","./market-prices.js?v=1.175.0","./xlsx-reader.js?v=1.175.0","./price-list-engine.js?v=1.175.0","./price-lists.js?v=1.175.0","./update-notice.js?v=1.175.0","./stock-costing.js?v=1.175.0","./profit-report.js?v=1.175.0","./contracts.js?v=1.175.0","./monthly-pack.js?v=1.175.0","./web-shop.js?v=1.175.0","./inventory-control-engine.js?v=1.175.0","./inventory-workspace.js?v=1.175.0","./fulfilment-control-engine.js?v=1.175.0","./fulfilment-workspace.js?v=1.175.0","./customer-emails.js?v=1.175.0","./dashboard-review-engine.js?v=1.175.0","./business-review.js?v=1.175.0","./home-today.js?v=1.175.0","./tenders.js?v=1.175.0","./quarterly-review.js?v=1.175.0","./quote-html-safe.js?v=1.175.0","./quote-looks.js?v=1.175.0","./quote-starter-templates.js?v=1.175.0","./quote-studio-engine.js?v=1.175.0","./quote-studio-workspace.js?v=1.175.0","./quote-brochure-editor.js?v=1.175.0","./proposal.html","./quote-customer-portal.css?v=1.175.0","./quote-pool-life.js?v=1.175.0","./quote-pool-sketch.js?v=1.175.0","./quote-customer-portal.js?v=1.175.0","./quote-customer-motion.js?v=1.175.0"];
const BOOT_CORE = [
  './',
  './index.html',
  './assets/img/pb-logo.png',
  './assets/css/app.css?v=1.175.0',
  './config.js?v=1.175.0',
  './identity-authority.js?v=1.175.0',
  './settings-permissions-engine.js?v=1.175.0',
  './azzy-jarvis-host.js?v=1.175.0',
  './azzy-jarvis.css?v=1.175.0-startup-v1',
  './assets/img/azzy-jarvis-192.png'
];
CORE.push('./audit-offline-media.js?v=1.175.0');
CORE.push(...[
  './commercial-audits/assets/pb-logo.png',
  './commercial-audits/assets/pool-bros-logo.png',
  './commercial-audits/assets/pool-bros-logo-small.png',
  './commercial-audits/src/theme.css',
  './commercial-audits/src/system-skin.css',
  './commercial-audits/src/report-guidance.js',
  './commercial-audits/src/report-evidence.js',
  './commercial-audits/src/report-studio.js',
  './commercial-audits/src/report-explain.js',
  './commercial-audits/src/domestic-survey.js',
  './commercial-audits/src/domestic-survey-pdf.js',
  './commercial-audits/src/domestic-survey-ui.jsx',
  './commercial-audits/src/visit-extras.js',
  './commercial-audits/src/report-kit.js',
  './commercial-audits/src/audit-pages-ui.jsx',
  './commercial-audits/src/asset-report.js',
  './commercial-audits/src/brand.js',
  './commercial-audits/src/audit-model.js',
  './commercial-audits/vendor/react.production.min.js',
  './commercial-audits/vendor/react-dom.production.min.js',
  './commercial-audits/vendor/babel.min.js',
  './commercial-audits/vendor/tailwindcss.js',
  './commercial-audits/vendor/jspdf.umd.min.js',
  './commercial-audits/vendor/jspdf.plugin.autotable.min.js'
]);
const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

self.addEventListener('install', event => {
  // Cold start stays intentionally small. The old installer fetched the whole
  // application while the page was fetching the same files, doubling network
  // contention on a first visit. Runtime assets are warmed after the app opens.
  event.waitUntil(
    caches.open(CACHE)
      .then(async cache => {
        await cache.addAll(BOOT_CORE.map(url => new Request(url, { cache: 'reload' })));
        try { await cache.add(SUPABASE_CDN); } catch (_) {}
      })
      .then(() => self.skipWaiting())
  );
});

let runtimeWarmPromise = null;
async function warmRuntimeCache() {
  if (runtimeWarmPromise) return runtimeWarmPromise;
  runtimeWarmPromise = (async () => {
    const cache = await caches.open(CACHE);
    const remaining = CORE.filter(url => !BOOT_CORE.includes(url));
    const concurrency = 3;
    let cursor = 0;
    async function worker() {
      while (cursor < remaining.length) {
        const url = remaining[cursor++];
        try {
          const request = new Request(url, { cache: 'reload' });
          const existing = await cache.match(request);
          if (existing) continue;
          const response = await fetch(request);
          if (response && response.ok) await cache.put(request, response.clone());
        } catch (_) {}
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    return true;
  })().finally(() => { runtimeWarmPromise = null; });
  return runtimeWarmPromise;
}

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'POOL_SHED_PREPARE_OFFLINE') {
    event.waitUntil((async () => {
      const missing = [];
      try {
        await warmRuntimeCache();
        const cache = await caches.open(CACHE);
        for (const url of CORE) if (!await cache.match(url)) missing.push(url);
        if (!await cache.match(SUPABASE_CDN)) missing.push('sign-in library');
      } catch (error) { missing.push(error.message || 'Offline cache failed'); }
      event.ports[0]?.postMessage({ ok: missing.length === 0, missing });
    })());
    return;
  }
  if (!event.data || event.data.type !== 'POOL_SHED_WARM_RUNTIME') return;
  event.waitUntil(warmRuntimeCache());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const request = event.request;
  const url = new URL(request.url);
  // Financial and authenticated responses must never enter the offline cache.
  if (url.pathname.startsWith('/api/') || request.headers.has('Authorization')) return;
  // v1.158 Audio streams straight from the network: browsers ask for it in ranges, which a cache copy cannot answer.
  if (request.destination === 'audio' || request.destination === 'video' || request.headers.has('range') || /\.(?:mp3|m4a|mp4|webm|ogg)$/i.test(url.pathname)) return;
  const isNavigation = request.mode === 'navigate' || request.destination === 'document';
  const isVersionedRuntimeAsset = url.origin === location.origin &&
    url.searchParams.has('v') &&
    (request.destination === 'style' || request.destination === 'script' || /\.(?:css|js)$/.test(url.pathname));

  if (isNavigation) {
    // v1.109: the supplier portal page, like customer proposals, always comes from the network, never the app shell
    const isCustomerProposal = url.pathname.endsWith('/proposal.html') || url.pathname.endsWith('/proposal') || url.pathname.endsWith('/supplier.html') || url.pathname.endsWith('/supplier');
    const isCommercialAudit = /^\/commercial-audits(?:\/|\/index\.html)?$/.test(url.pathname);
    if (!isCustomerProposal) {
      // The signed-in shell and survey must open from the prepared cache even
      // when a browser refuses to start a navigation request while offline.
      // Vercel redirects clean .html URLs. A redirected cached Response cannot
      // be returned for a service-worker navigation, so clear its redirect flag.
      event.respondWith((async () => {
        const key = isCommercialAudit ? './commercial-audits/index.html' : './index.html';
        const cached = await caches.match(key);
        if (cached) return cached.redirected
          ? new Response(await cached.blob(), { status:cached.status, statusText:cached.statusText, headers:cached.headers })
          : cached;
        try {
          const response = await fetch(request);
          if (response.ok) event.waitUntil(caches.open(CACHE).then(cache => cache.put(key, response.clone())));
          return response;
        } catch (_) { return Response.error(); }
      })());
      return;
    }
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then(cache => cache.put(isCustomerProposal ? request : (isCommercialAudit ? './commercial-audits/index.html' : './index.html'), copy)));
          }
          return response;
        })
        .catch(() => isCustomerProposal
          ? caches.match(request).then(match => match || Response.error())
          : isCommercialAudit
            ? caches.match('./commercial-audits/index.html').then(match => match || Response.error())
            : caches.match('./index.html').then(match => match || caches.match('./')))
    );
    return;
  }

  // v1.126: versioned runtime CSS/JS is cache-first. Every release changes the ?v= on every file and the cache name, and
  // the old cache is deleted when the new worker takes over, so a stored copy can never be from another release.
  // (Before v1.126 these were network-first with no-store: every app open downloaded all 116 files again.)
  if (isVersionedRuntimeAsset) {
    event.respondWith(
      caches.open(CACHE).then(cache => cache.match(request).then(cached => cached || fetch(request).then(response => {
        if (response.ok) event.waitUntil(cache.put(request, response.clone()));
        return response;
      })))
    );
    return;
  }

  if (url.origin === location.origin || url.href.startsWith(SUPABASE_CDN)) {
    event.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
        }
        return response;
      }))
    );
  }
});
