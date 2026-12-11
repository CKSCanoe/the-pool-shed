/* Pool Shed v1.150.0 — Motion for the customer's proposal page.
   A branded opening (the Pool Bros logo floating on pool water, like Pool Shed's own opening screen) that dissolves
   into the proposal; sections rise in as they scroll into view; the price counts to its new figure when a choice
   changes; the chosen card gives a small pop. Runs after each render of the page without changing what it shows.
   Nothing moves when the device asks for reduced motion, while staff are editing, or when printing. */
(function(){
  'use strict';
  var app = document.getElementById('proposalApp');
  var opening = document.getElementById('pcOpening');
  if (!app) return;
  // v1.149: inside Quote Studio's editor (or any frame) the page is a working preview: no opening screen, no motion.
  var embedded = false;
  try { embedded = /(?:^|[?&])edit=1(?:&|$)/.test(location.search) || window.self !== window.top; } catch (_) { embedded = true; }
  if (embedded) { if (opening && opening.parentNode) opening.parentNode.removeChild(opening); document.documentElement.classList.remove('pc-opening'); return; }
  var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var started = Date.now(), first = true, revealed = new Set(), lastTotals = {}, lastSelected = null, observer = null, firstRender = true;
  try { first = !sessionStorage.getItem('pcOpeningSeen'); sessionStorage.setItem('pcOpeningSeen', '1'); } catch (_) {}

  function money(text){ var m = String(text || '').replace(/[^0-9.\-]/g, ''); return m ? Number(m) : NaN; }
  function cash(v){ return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(v); }
  function editing(){ return !!app.querySelector('.pc-editing'); }

  // ---------- Opening ----------
  function setStatus(text){ var el = opening && opening.querySelector('[data-pc-opening-status]'); if (el && el.textContent !== text) { el.classList.add('is-changing'); setTimeout(function(){ el.textContent = text; el.classList.remove('is-changing'); }, 200); } }
  var statusTimer = opening ? setTimeout(function(){ setStatus('Laying out your choices'); }, 900) : 0;
  function dismissOpening(){
    if (!opening || opening.dataset.leaving) return; opening.dataset.leaving = '1'; clearTimeout(statusTimer);
    var name = (app.querySelector('.pc-private') || {}).textContent || '';
    var wait = first && !still ? Math.max(0, 1500 - (Date.now() - started)) : 0;
    setTimeout(function(){
      opening.classList.add('is-done'); if (/Private for/.test(name)) setStatus('Welcome'); else setStatus('Ready');
      setTimeout(function(){ opening.classList.add('is-ready'); document.documentElement.classList.remove('pc-opening'); setTimeout(function(){ if (opening.parentNode) opening.remove(); }, still ? 30 : 620); }, still || !first ? 0 : 280);
    }, wait);
  }

  // ---------- After each render ----------
  function reveal(){
    var targets = app.querySelectorAll('.pc-section, .pc-hero');
    if (still || editing() || !('IntersectionObserver' in window)) { targets.forEach(function(t){ t.classList.add('pc-in', 'pc-in-now'); }); return; }
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(function(entries){
      entries.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('pc-in'); revealed.add(e.target.id || e.target.className); observer.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    targets.forEach(function(t){
      var key = t.id || t.className;
      if (revealed.has(key)) t.classList.add('pc-in', 'pc-in-now');
      else { t.classList.add('pc-reveal'); observer.observe(t); }
    });
  }
  function countUp(){
    ['#pcGross', '.pc-project-bar .total strong'].forEach(function(sel){
      var el = app.querySelector(sel); if (!el) return;
      var to = money(el.textContent), from = lastTotals[sel];
      lastTotals[sel] = to;
      if (still || !isFinite(to) || !isFinite(from) || from === to) return;
      var t0 = performance.now(), dur = 700;
      el.classList.add('pc-counting');
      (function step(now){
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = cash(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step); else { el.textContent = cash(to); el.classList.remove('pc-counting'); }
      })(t0);
    });
  }
  function pop(){
    var now = new Set(Array.prototype.map.call(app.querySelectorAll('.pc-option.selected[data-option-card]'), function(el){ return el.getAttribute('data-option-card'); }));
    if (lastSelected && !still) now.forEach(function(id){ if (!lastSelected.has(id)) { var el = app.querySelector('.pc-option[data-option-card="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (el) el.classList.add('pc-pop'); } });
    lastSelected = now;
  }
  function heroWords(){
    if (!firstRender || still || editing()) return;
    var h = app.querySelector('.pc-hero h1');
    if (!h || h.children.length || h.isContentEditable) return;
    var words = h.textContent.split(/(\s+)/);
    h.setAttribute('aria-label', h.textContent);
    h.innerHTML = words.map(function(w, i){ return /^\s+$/.test(w) ? w : '<span class="pc-word" aria-hidden="true" style="--pc-i:' + i + '">' + w.replace(/[&<>]/g, function(c){ return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }) + '</span>'; }).join('');
  }
  // v1.150: when a choice changes, paint in only what is new on the watercolour pool and its key.
  var lastSketch = null;
  function sketchChanges(){
    var wrap = app.querySelector('.pc-sketch-wrap'); if (!wrap) return;
    var keys = (wrap.getAttribute('data-sketch-keys') || '').split(' ').filter(Boolean);
    if (lastSketch && !still) keys.forEach(function(k){ if (lastSketch.indexOf(k) < 0) wrap.querySelectorAll('[data-sketch-key="' + k + '"]').forEach(function(el){ el.classList.add('pc-sketch-new'); }); });
    lastSketch = keys;
  }
  function afterRender(){
    if (app.querySelector('.pc-loading')) return; // still loading
    heroWords(); reveal(); countUp(); pop(); sketchChanges();
    firstRender = false;
    dismissOpening();
  }
  new MutationObserver(function(){ afterRender(); }).observe(app, { childList: true });
  if (!app.querySelector('.pc-loading')) afterRender();
  // Never leave the opening up: if the proposal has not drawn after 12 s, show whatever is there.
  setTimeout(dismissOpening, 12000);
  window.addEventListener('beforeprint', function(){ app.querySelectorAll('.pc-reveal').forEach(function(t){ t.classList.add('pc-in', 'pc-in-now'); }); });
})();
