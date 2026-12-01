/* Pool Shed update notice (from v1.112). Pool Shed opens from its saved (offline) copy straight away and downloads a
   new version in the background, so a release only shows after the next reload. This shows a small bar as soon as the
   new version is ready: "A new version of Pool Shed is ready – Reload". It never reloads on its own (someone may be
   half way through an order). It also checks for a new version every 30 minutes and when you come back to the tab. */
(function(global){
'use strict';
if (typeof document === 'undefined' || !global.navigator || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
var sw = navigator.serviceWorker, hadController = !!sw.controller, shown = false, lastCheck = 0;
var me = document.currentScript && document.currentScript.src || '', PAGE = (me.match(/[?&]v=(\d+\.\d+\.\d+)/) || [])[1] || '';
// the saved copy is newer than this page (the new version arrived before this page finished opening)
function newer(a, b){ var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; }
function compare(){ if (!PAGE || !global.caches || !sw.controller) return;
  caches.keys().then(function(keys){ var v = keys.map(function(k){ return (String(k).match(/^pool-shed-v(\d+\.\d+\.\d+)/) || [])[1]; }).filter(Boolean);
    if (v.length === 1 && newer(v[0], PAGE)) bar(); }).catch(function(){}); }
function bar(){
  if (shown || !document.body) return; shown = true;
  var el = document.createElement('div'); el.className = 'pu-bar'; el.setAttribute('role', 'status');
  el.innerHTML = '<span><b>A new version of Pool Shed is ready.</b> Save anything you are working on, then reload.</span><span class="pu-acts"><button type="button" data-pu-reload>Reload</button><button type="button" class="secondary" data-pu-later>Later</button></span>';
  document.body.appendChild(el);
}
// a new version took over this page (the old one was here before): offer the reload
sw.addEventListener('controllerchange', function(){ if (hadController) bar(); hadController = true; });
function check(){ var now = Date.now(); if (now - lastCheck < 60000 || !navigator.onLine) return; lastCheck = now;
  sw.getRegistration().then(function(reg){ if (reg) return reg.update(); }).catch(function(){}).then(function(){ setTimeout(compare, 5000); }); }
setInterval(check, 30 * 60 * 1000);
global.addEventListener('load', function(){ setTimeout(compare, 8000); });
document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') check(); });
document.addEventListener('click', function(e){
  var t = e.target.closest && e.target.closest('[data-pu-reload],[data-pu-later]'); if (!t) return;
  e.preventDefault();
  if (t.hasAttribute('data-pu-reload')) return location.reload();
  var b = t.closest('.pu-bar'); if (b) b.remove(); // asked again at the next update or reload
}, true);
global.PoolShedUpdateNotice = { show: bar, check: check, compare: compare, newer: newer, page: PAGE };
})(typeof window !== 'undefined' ? window : globalThis);
