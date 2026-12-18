/* Pool Shed v1.173.0 — The customer's pool, painted as a watercolour garden plan seen from above.
   Turns a quote's pool layout and the customer's current choices into an artist's watercolour impression on paper:
   the pool's own shape and size with water tinted by the chosen finish, coping and a stone or porcelain terrace,
   loosely painted planting, boulders and loungers, and each chosen feature (steps, sun ledge, bench, cover, lights, heating, plant
   room, jets, cleaner, alarm, water feature) drawn in place with a numbered key. The garden is seeded by the quote, so
   each customer's plan is its own and stays the same between visits; it changes only where their choices change.
   Pure string output (no DOM, no network, no inline script), so it runs on the customer page under its security policy,
   in the staff preview and in tests. */
(function(root){
  'use strict';
  var INK = '#4a3f35';

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function hash(s){ var h = 2166136261; s = String(s || 'pool'); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed){ var a = seed >>> 0; return function(){ a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function n1(v){ return Math.round(v * 10) / 10; }
  function num(v, d){ var x = Number(v); return isFinite(x) && x > 0 ? x : d; }
  function metres(v){ var x = Number(v); return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '') + ' m'; }

  // ---------- pen lines ----------
  function densify(pts, closed, step){
    var out = [], n = pts.length, last = closed ? n : n - 1;
    for (var i = 0; i < last; i++) {
      var a = pts[i], b = pts[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / step));
      for (var j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    if (!closed) out.push(pts[n - 1]);
    return out;
  }
  function smooth(pts, closed){
    var n = pts.length; if (n < 2) return '';
    var d = 'M' + n1(pts[0][0]) + ' ' + n1(pts[0][1]), end = closed ? n : n - 1;
    for (var i = 0; i < end; i++) {
      var p0 = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
      d += 'C' + n1(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + n1(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + n1(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + n1(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + n1(p2[0]) + ' ' + n1(p2[1]);
    }
    return d + (closed ? 'Z' : '');
  }
  function wobble(pts, amt, r){ return pts.map(function(p){ return [p[0] + (r() - .5) * 2 * amt, p[1] + (r() - .5) * 2 * amt]; }); }
  // A pen line with a slight wobble; two passes (the second lighter and slightly off the first) unless asked for one.
  function ink(pts, closed, r, o){
    o = o || {};
    var step = o.step || 22, amt = o.amt == null ? 1.6 : o.amt, base = densify(pts, closed, step);
    var w = o.width || 2, col = o.color || INK, extra = (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '');
    var a = '<path class="pc-ink" pathLength="1" d="' + smooth(wobble(base, amt, r), closed) + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + extra + '/>';
    if (o.single) return a;
    var b = '<path class="pc-ink pc-ink-2" pathLength="1" d="' + smooth(wobble(base, amt * 1.4, r), closed) + '" fill="none" stroke="' + col + '" stroke-width="' + n1(w * .6) + '" stroke-opacity=".5" stroke-linecap="round" stroke-linejoin="round"' + extra + '/>';
    return a + b;
  }
  function line(x1, y1, x2, y2, r, o){ return ink([[x1, y1], [x2, y2]], false, r, Object.assign({ step: 30, amt: 1 }, o || {})); }
  function circlePts(cx, cy, rx, ry, a0, a1, steps){ var out = []; steps = steps || 28; for (var i = 0; i <= steps; i++) { var t = a0 + (a1 - a0) * i / steps; out.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return out; }
  function box(x, y, w, h, r, o){ return ink([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, r, Object.assign({ step: 18, amt: 1.1 }, o || {})); }

  // ---------- the pool's outline, in a unit box ----------
  function cubic(p0, p1, p2, p3, t){ var u = 1 - t; return [u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]]; }
  function unitOutline(layout){
    var shape = String(layout.shape || 'rectangle').toLowerCase();
    if (shape === 'oval') return circlePts(.5, .5, .5, .5, 0, Math.PI * 2, 48).slice(0, -1);
    if (shape === 'roman') { var arc = circlePts(.12, .5, .12, .3, Math.PI / 2, Math.PI * 1.5, 16); return [[.12, 0], [1, 0], [1, 1], [.12, 1], [.12, .8]].concat(arc).concat([[.12, .2]]); }
    if (shape === 'lshape' || shape === 'l-shape') return [[0, 0], [1, 0], [1, .49], [.64, .49], [.64, 1], [0, 1]];
    if (shape === 'kidney') {
      var segs = [[[160,105],[310,30],[390,140],[510,95]], [[510,95],[650,40],[730,145],[680,270]], [[680,270],[620,400],[500,325],[390,365]], [[390,365],[245,420],[105,325],[135,205]], [[135,205],[145,155],[150,125],[160,105]]];
      var pts = []; segs.forEach(function(s){ for (var i = 0; i < 12; i++) pts.push(cubic(s[0], s[1], s[2], s[3], i / 12)); });
      return normalise(pts);
    }
    if (shape === 'custom' && Array.isArray(layout.customPoints)) {
      // Damaged or missing points are skipped; with fewer than three good ones the pool is painted as a rectangle.
      var cp = layout.customPoints.map(function(p){ var x = Array.isArray(p) ? p[0] : p && p.x, y = Array.isArray(p) ? p[1] : p && p.y; return [Number(x), Number(y)]; })
        .filter(function(p){ return isFinite(p[0]) && isFinite(p[1]); });
      if (cp.length >= 3) return normalise(cp);
    }
    return [[0, 0], [1, 0], [1, 1], [0, 1]];
  }
  function normalise(pts){
    var xs = pts.map(function(p){ return p[0]; }), ys = pts.map(function(p){ return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    return pts.map(function(p){ return [(p[0] - x0) / ((x1 - x0) || 1), (p[1] - y0) / ((y1 - y0) || 1)]; });
  }
  function signedArea(pts){ var a = 0; for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }

  // ---------- what the customer has chosen ----------
  var FEATURES = [
    { key: 'steps-full',   group: 'steps',   re: /(full[- ]?width|roman|walk[- ]?in|wedding[- ]?cake)\b.*step|step.*(full[- ]?width)/ },
    { key: 'steps-corner', group: 'steps',   re: /step/ },
    { key: 'sun-ledge',    group: 'ledge',   re: /sun ?ledge|tanning ledge|baja|beach entry/ },
    { key: 'bench',        group: 'bench',   re: /bench|\bseat/ },
    { key: 'cover-pit',    group: 'cover',   re: /cover.*(pit|hidden|submerged|recessed|below)|(pit|hidden|submerged|recessed).*cover/ },
    { key: 'cover-slatted',group: 'cover',   re: /slat/ },
    { key: 'cover-roller', group: 'cover',   re: /cover/ },
    { key: 'lights-colour',group: 'lights',  re: /(colou?r|rgb|multi).*(light|led)|(light|led).*(colou?r|rgb)/ },
    { key: 'lights-white', group: 'lights',  re: /\blights?\b(?! ?(blue|grey|gray|green|sand|beige|stone|turquoise|teal|cream|ivory))|\bled\b/ }, // "Light grey" slats are a colour, not lights
    { key: 'heat-pump',    group: 'heat',    re: /heat ?pump/ },
    { key: 'heat-boiler',  group: 'heat',    re: /boiler|gas heat/ },
    { key: 'heat-solar',   group: 'heat',    re: /solar/ },
    { key: 'filter-uv',    group: 'filter',  re: /\buv\b|ultraviolet|ozone/ },
    { key: 'filter-glass', group: 'filter',  re: /glass media|glass filter|salt/ },
    { key: 'filter-sand',  group: 'filter',  re: /filter|filtration|chlorin/ },
    { key: 'automation',   group: 'auto',    re: /app[- ]controlled|automation|smart control|wi-?fi/ },
    { key: 'swim-jet',     group: 'swim',    re: /swim jet|counter[- ]?current|swim current|endless swim/ },
    { key: 'massage',      group: 'massage', re: /massage|hydrotherapy|spa jet/ },
    { key: 'cleaner',      group: 'cleaner', re: /cleaner|robot/ },
    { key: 'alarm',        group: 'alarm',   re: /alarm/ },
    { key: 'water-feature',group: 'feature', re: /fountain|waterfall|cascade|water feature|deck jet/ },
    { key: 'plant-room',   group: 'plant',   re: /plant ?room|pipework/ }
  ];
  function interpret(choices){
    var picked = {}, finish = 'liner', coping = 'stone', heatNone = false;
    (choices || []).forEach(function(c){
      var title = typeof c === 'string' ? c : (c && c.title) || '', t = title.toLowerCase();
      if (!t) return;
      if (/mosaic|\btil(e|ed|es)\b|glass tile/.test(t) && !/coping|paving/.test(t)) finish = 'mosaic';
      else if (/quartz|aggregate|pebble|marbelite|marble/.test(t) && finish !== 'mosaic') finish = 'quartz';
      if (/porcelain/.test(t)) coping = 'porcelain';
      if (/no heating|without heating/.test(t)) { heatNone = true; return; }
      for (var i = 0; i < FEATURES.length; i++) {
        var f = FEATURES[i];
        if (f.re.test(t)) { if (!picked[f.group]) picked[f.group] = { key: f.key, label: title }; if (f.group !== 'filter' || /uv|glass|salt|sand|filter/.test(t)) break; }
      }
    });
    if (heatNone) delete picked.heat;
    return { picked: picked, finish: finish, coping: coping };
  }

  // ---------- the drawing: a watercolour garden plan on paper ----------
  // Colour is laid as transparent washes so overlaps deepen like glazes; one watercolour filter softens and wobbles the
  // edges, pools pigment at them and adds paper granulation; a fine sepia pen line goes over the top; the garden fades
  // out into the paper at the edges, and the title is lettered in the margin like a signed sheet.
  var WC = {
    paper: '#f8f3e7', ink: '#4a3f35', shadow: '#7d78a6',
    lawn: ['#b4d69a', '#8cc07a', '#c6e0a6'], greens: ['#78b45c', '#4f9a4f', '#9ccc6e', '#3f8150', '#86c27d', '#5ea86a', '#a8d06b'],
    blooms: ['#e0569f', '#a46fe0', '#f2845f', '#f2c64a', '#fffbf2', '#d9406a', '#7f98ec'], sage: ['#86ab92', '#a3c084', '#7a9e9a'],
    stone: '#f1e0bd', stoneGlaze: '#dcbf8c', coping: '#f7efdf', porcelain: '#f6f1e7',
    water: { liner: ['#9fdcef', '#2f86cc'], mosaic: ['#7fcbef', '#1b62b0'], quartz: ['#a2e8da', '#20a0a0'] }
  };
  function op(v){ return ' fill-opacity="' + String(Math.round(v * 100) / 100).replace(/^0\./, '.') + '"'; }
  // Loose painted shapes: whole-number coordinates keep a garden of a few hundred plants light enough to repaint on every choice.
  function blob(x, y, rx, ry, r, jag){
    var pts = [], n = 8;
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; pts.push([x + Math.cos(a) * rx * (1 - jag + r() * jag * 2), y + Math.sin(a) * ry * (1 - jag + r() * jag * 2)]); }
    // Catmull-Rom handles are symmetric at each point, so every segment after the first is a short relative 's'.
    var R = Math.round, q = pts.map(function(p){ return [R(p[0]), R(p[1])]; }), d = 'M' + q[0][0] + ' ' + q[0][1];
    function nb(v){ return (v < 0 ? '' : ' ') + v; }
    for (var j = 0; j < n; j++) {
      var p0 = q[(j - 1 + n) % n], p1 = q[j], p2 = q[(j + 1) % n], p3 = q[(j + 2) % n];
      var c2x = R(p2[0] - (p3[0] - p1[0]) / 6) - p1[0], c2y = R(p2[1] - (p3[1] - p1[1]) / 6) - p1[1], ex = p2[0] - p1[0], ey = p2[1] - p1[1];
      if (j === 0) d += 'c' + (R(p1[0] + (p2[0] - p0[0]) / 6) - p1[0]) + nb(R(p1[1] + (p2[1] - p0[1]) / 6) - p1[1]) + nb(c2x) + nb(c2y) + nb(ex) + nb(ey);
      else d += 's' + c2x + nb(c2y) + nb(ex) + nb(ey);
    }
    return d + 'Z';
  }
  function wcPlant(x, y, s, kind, r){
    var out = '<path d="' + blob(x + s * .28, y + s * .32, s * 1.05, s * .95, r, .18) + '" fill="' + WC.shadow + '"' + op(.2) + '/>';
    var n = 2 + Math.floor(r() * 3);
    for (var i = 0; i < n; i++) { var a = r() * Math.PI * 2, d = s * .35 * r(); out += '<path d="' + blob(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (.55 + r() * .3), s * (.5 + r() * .3), r, .2) + '" fill="' + WC.greens[Math.floor(r() * WC.greens.length)] + '"' + op(n1(.55 + r() * .25)) + '/>'; }
    if (kind === 'bloom') { var c = WC.blooms[Math.floor(r() * WC.blooms.length)]; for (var j = 0; j < 9; j++) { var b = r() * Math.PI * 2, e = Math.sqrt(r()) * s * .8; out += '<circle cx="' + n1(x + Math.cos(b) * e) + '" cy="' + n1(y + Math.sin(b) * e) + '" r="' + n1(s * (.1 + r() * .1)) + '" fill="' + c + '"' + op(n1(.7 + r() * .25)) + '/>'; } }
    if (kind === 'spiky') { var g = WC.sage[Math.floor(r() * WC.sage.length)], m = 9 + Math.floor(r() * 4); for (var k = 0; k < m; k++) { var t = k / m * Math.PI * 2 + r() * .3, L2 = s * (.8 + r() * .35); out += '<path d="M' + n1(x) + ' ' + n1(y) + ' Q' + n1(x + Math.cos(t + .15) * L2 * .5) + ' ' + n1(y + Math.sin(t + .15) * L2 * .5) + ' ' + n1(x + Math.cos(t) * L2) + ' ' + n1(y + Math.sin(t) * L2) + '" stroke="' + g + '" stroke-width="' + Math.round(2 + r() * 2) + '" stroke-linecap="round" fill="none" stroke-opacity=".8"/>'; } }
    return out;
  }
  function wcBoulder(x, y, s, r){ return '<path d="' + blob(x + s * .2, y + s * .25, s * 1.05, s * .85, r, .12) + '" fill="' + WC.shadow + '"' + op(.28) + '/><path d="' + blob(x, y, s * 1.1, s * .85, r, .14) + '" fill="#d4ab78"' + op(.75) + '/><path d="' + blob(x + s * .25, y + s * .2, s * .7, s * .5, r, .2) + '" fill="#a9784a"' + op(.35) + '/><path d="' + blob(x - s * .3, y - s * .25, s * .45, s * .3, r, .2) + '" fill="#fbf1dc"' + op(.55) + '/>'; }
  function wcShadowRect(x, y, w, h){ return '<rect x="' + n1(x + 5) + '" y="' + n1(y + 6) + '" width="' + n1(w) + '" height="' + n1(h) + '" rx="4" fill="' + WC.shadow + '"' + op(.3) + '/>'; }
  function wcLounger(x, y, vertical, cushion, r){
    var w = vertical ? 30 : 74, h = vertical ? 74 : 30;
    return wcShadowRect(x, y, w, h) + '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + w + '" height="' + h + '" rx="4" fill="#c89263"' + op(.75) + '/><rect x="' + n1(x + 3) + '" y="' + n1(y + 3) + '" width="' + (w - 6) + '" height="' + (h - 6) + '" rx="3" fill="#fffaf0"/>' + (vertical ? '<rect x="' + n1(x + 6) + '" y="' + n1(y + 7) + '" width="18" height="12" rx="3" fill="' + cushion + '"' + op(.7) + '/>' : '<rect x="' + n1(x + 55) + '" y="' + n1(y + 6) + '" width="12" height="18" rx="3" fill="' + cushion + '"' + op(.7) + '/>');
  }
  function wcLoungerInk(x, y, vertical, r){ var w = vertical ? 30 : 74, h = vertical ? 74 : 30; return box(x, y, w, h, r, { width: 1, amt: .5, color: WC.ink, single: true }) + (vertical ? line(x + 3, y + 24, x + 27, y + 24, r, { width: .8, color: WC.ink, single: true, amt: .3 }) : line(x + 50, y + 3, x + 50, y + 27, r, { width: .8, color: WC.ink, single: true, amt: .3 })); }

  // ---------- the customer's own garden, to scale ----------
  // A layout may carry site: { w, d (garden in metres), px, py (pool's top-left from the garden's top-left), surround
  // (paving round the pool), north, boundary { top, right, bottom, left }, items: [{ id, type, x, y, w, h, label }] }.
  var SITE_ITEMS = {
    plantroom: { label: 'Plant room', w: 2.5, h: 1.8 }, house: { label: 'House', w: 8, h: 5 }, garage: { label: 'Garage', w: 3, h: 5.5 },
    building: { label: 'Building', w: 4, h: 3 }, shed: { label: 'Shed', w: 2.4, h: 1.8 }, patio: { label: 'Patio', w: 4, h: 3 },
    decking: { label: 'Decking', w: 4, h: 3 }, path: { label: 'Path', w: 1, h: 5 }, bed: { label: 'Flower bed', w: 3, h: 1.2 },
    tree: { label: 'Tree', w: 3, h: 3 }, hedge: { label: 'Hedge', w: 4, h: 0.8 }, pergola: { label: 'Pergola', w: 3, h: 3 },
    hottub: { label: 'Hot tub', w: 2.2, h: 2.2 }, gate: { label: 'Gate', w: 1.2, h: 0.3 }, access: { label: 'Access route', w: 3, h: 1.2 },
    note: { label: 'Note', w: 2.5, h: 0.6 }
  };
  var BOUNDARIES = { fence: 'Fence', wall: 'Wall', hedge: 'Hedge', house: 'House', open: 'Open' };
  function clampN(v, lo, hi, d){ var x = Number(v); if (!isFinite(x)) x = d; return Math.max(lo, Math.min(hi, x)); }
  function siteOf(layout, L, Wd){
    var s = layout && layout.site; if (!s || typeof s !== 'object') return null;
    // EDGE keeps the coping (and a cover pit or roller) clear of the boundary line.
    var EDGE = .45, w = clampN(s.w, Math.max(4, L + EDGE * 2), 120, L + 8), d = clampN(s.d, Math.max(4, Wd + EDGE * 2), 120, Wd + 8), b = s.boundary || {};
    var side = function(k, def){ var v = String(b[k] || def); return BOUNDARIES[v] ? v : def; };
    var items = (Array.isArray(s.items) ? s.items : []).filter(function(it){ return it && SITE_ITEMS[it.type]; }).slice(0, 60).map(function(it){
      // Everything stays inside the boundaries, except a gate, which sits on the boundary line.
      var def = SITE_ITEMS[it.type], iw = clampN(it.w, .2, w, def.w), ih = clampN(it.h, .2, d, def.h), gate = it.type === 'gate';
      return { id: String(it.id || ''), type: it.type, w: iw, h: ih, x: clampN(it.x, gate ? -iw / 2 : 0, gate ? w - iw / 2 : w - iw, 0), y: clampN(it.y, gate ? -ih / 2 : 0, gate ? d - ih / 2 : d - ih, 0), label: String(it.label == null ? def.label : it.label).slice(0, 40) };
    });
    // The pool, its coping and the paving round it always sit inside the garden: paving narrows if the garden is tight.
    var wantSur = clampN(s.surround, 0, 6, .9), sur = Math.max(0, Math.min(wantSur, (w - L) / 2 - EDGE, (d - Wd) / 2 - EDGE));
    var pxMin = EDGE + sur, pxMax = w - L - EDGE - sur, pyMin = EDGE + sur, pyMax = d - Wd - EDGE - sur;
    var px = clampN(s.px, pxMin, pxMax, (w - L) / 2), py = clampN(s.py, pyMin, pyMax, (d - Wd) / 2);
    var fitted = sur < wantSur - 1e-9 || (s.px != null && Math.abs(px - Number(s.px)) > .05) || (s.py != null && Math.abs(py - Number(s.py)) > .05) || (s.w != null && Math.abs(w - Number(s.w)) > .05) || (s.d != null && Math.abs(d - Number(s.d)) > .05);
    return { w: w, d: d, px: px, py: py, surround: sur, pxMin: pxMin, pxMax: pxMax, pyMin: pyMin, pyMax: pyMax, fitted: fitted,
      north: ['up', 'right', 'down', 'left'].indexOf(s.north) >= 0 ? s.north : 'up',
      boundary: { top: side('top', 'fence'), right: side('right', 'fence'), bottom: side('bottom', 'house'), left: side('left', 'fence') }, items: items };
  }

  // v1.158 Scaling the garden plan. resizeSite moves one or two edges of the garden: everything in it stays where it really
  // is, so dragging the left or top edge shifts the measurements to match. scaleSite grows or shrinks the whole design
  // together (the garden, where the pool sits and everything in it, about the garden's own proportions); the pool and
  // its paving keep their quoted size unless asked to scale too. Both return plain values, normalised by siteOf.
  function r1v(v){ return Math.round(Number(v) * 10) / 10; }
  function siteRaw(n){ return { w: n.w, d: n.d, px: n.px, py: n.py, surround: n.surround, north: n.north, boundary: { top: n.boundary.top, right: n.boundary.right, bottom: n.boundary.bottom, left: n.boundary.left }, items: n.items.map(function(it){ return { id: it.id, type: it.type, x: it.x, y: it.y, w: it.w, h: it.h, label: it.label }; }) }; }
  function siteTidy(layout, raw){ var L = num(layout.length, 10), Wd = num(layout.width, 4), n = siteOf({ site: raw }, L, Wd), out = siteRaw(n); ['w', 'd', 'px', 'py', 'surround'].forEach(function(k){ out[k] = r1v(out[k]); }); out.items.forEach(function(it){ ['x', 'y', 'w', 'h'].forEach(function(k){ it[k] = r1v(it[k]); }); }); out.surround = r1v(clampN(raw.surround, 0, 6, out.surround)); return out; }
  function resizeSite(layout, edge, dx, dy){
    layout = layout || {}; var L = num(layout.length, 10), Wd = num(layout.width, 4), n = siteOf(layout, L, Wd); if (!n) return null;
    edge = String(edge || ''); dx = Number(dx) || 0; dy = Number(dy) || 0;
    var minW = Math.max(4, L + .9 + 0), minD = Math.max(4, Wd + .9), raw = siteRaw(n), shiftX = 0, shiftY = 0;
    if (edge.indexOf('r') >= 0) raw.w = clampN(n.w + dx, minW, 120, n.w);
    if (edge.indexOf('b') >= 0) raw.d = clampN(n.d + dy, minD, 120, n.d);
    if (edge.indexOf('l') >= 0) { raw.w = clampN(n.w - dx, minW, 120, n.w); shiftX = n.w - raw.w; }
    if (edge.indexOf('t') >= 0) { raw.d = clampN(n.d - dy, minD, 120, n.d); shiftY = n.d - raw.d; }
    raw.px = n.px - shiftX; raw.py = n.py - shiftY;
    raw.items.forEach(function(it){ it.x -= shiftX; it.y -= shiftY; });
    // Keep the paving width that was asked for, so a garden made roomier gives it back.
    if (layout.site && layout.site.surround != null) raw.surround = clampN(layout.site.surround, 0, 6, n.surround);
    return siteTidy(layout, raw);
  }
  function scaleSite(layout, k, opts){
    layout = layout || {}; opts = opts || {}; var L = num(layout.length, 10), Wd = num(layout.width, 4), n = siteOf(layout, L, Wd); if (!n) return null;
    var pool = !!opts.pool, want = clampN(k, .25, 4, 1);
    // The garden stays between 4 and 120 m each way and big enough for the pool.
    var lo = pool ? Math.max(4 / n.w, 4 / n.d) : Math.max((L + .9) / n.w, (Wd + .9) / n.d, 4 / n.w, 4 / n.d), hi = Math.min(120 / n.w, 120 / n.d);
    k = Math.max(lo, Math.min(hi, want));
    var L2 = pool ? r1v(L * k) : L, W2 = pool ? r1v(Wd * k) : Wd, raw = siteRaw(n);
    raw.w = n.w * k; raw.d = n.d * k;
    raw.px = (n.px + L / 2) * k - L2 / 2; raw.py = (n.py + Wd / 2) * k - W2 / 2;
    raw.surround = pool ? n.surround * k : (layout.site && layout.site.surround != null ? clampN(layout.site.surround, 0, 6, n.surround) : n.surround);
    raw.items.forEach(function(it){ it.x *= k; it.y *= k; it.w *= k; it.h *= k; });
    var outLayout = { length: L2, width: W2 }, site = siteTidy(outLayout, raw), res = { site: site, k: Math.round(k * 1000) / 1000, limited: Math.abs(k - want) > .001 };
    if (pool) {
      res.length = L2; res.width = W2;
      ['shallowLength', 'slopeLength'].forEach(function(f){ var v = Number(layout[f]); if (layout[f] !== '' && layout[f] != null && isFinite(v)) res[f] = r1v(v * k); });
      var h = layout.hopper && typeof layout.hopper === 'object' ? layout.hopper : null;
      if (h) { res.hopper = {}; Object.keys(h).forEach(function(f){ var v = Number(h[f]); res.hopper[f] = ['from', 'len', 'wid', 'off'].indexOf(f) >= 0 && h[f] !== '' && h[f] != null && isFinite(v) ? Math.round(v * k * 100) / 100 : h[f]; }); }
    }
    return res;
  }

  // ---- Pool finishes: the liner, tiles or render chosen on the Pool layout step set the colour of the water in the
  // painting (a sand liner reads turquoise, a dark one reads deep blue) and its pattern. Without one, the finish is read
  // from the quote's choices as before. family keeps the older liner / mosaic / quartz names for the customer page.
  var FINISHES = [
    ['liner-blue', 'Blue liner', 'liner', ['#9fdcef', '#2f86cc'], 'plain'], ['liner-lightblue', 'Light blue liner', 'liner', ['#bdeef6', '#4aa8d8'], 'plain'],
    ['liner-darkblue', 'Dark blue liner', 'liner', ['#7cc2e6', '#1b5a9c'], 'plain'], ['liner-white', 'White liner', 'liner', ['#d8f6fb', '#6cc6e3'], 'plain'],
    ['liner-sand', 'Sand liner', 'liner', ['#c6f1e7', '#43b0b4'], 'plain'], ['liner-grey', 'Grey liner', 'liner', ['#acd8de', '#3a7d91'], 'plain'],
    ['liner-green', 'Green liner', 'liner', ['#b5efd8', '#2c9c8c'], 'plain'], ['liner-black', 'Black liner', 'liner', ['#709fb0', '#173d51'], 'plain'],
    ['liner-mosaic', 'Mosaic-print liner', 'liner', ['#8fd3ee', '#2276be'], 'print'], ['liner-stone', 'Stone-effect liner', 'liner', ['#a5d2d7', '#3a7f8c'], 'stone'],
    ['tile-blue', 'Blue glass mosaic', 'mosaic', ['#7fcbef', '#1b62b0'], 'mosaic'], ['tile-turquoise', 'Turquoise mosaic', 'mosaic', ['#a4e8e8', '#1f9fb3'], 'mosaic'],
    ['tile-green', 'Green mosaic', 'mosaic', ['#abe9cf', '#22937f'], 'mosaic'], ['tile-white', 'White tiles', 'mosaic', ['#d6f5fb', '#5fc1e0'], 'tile'],
    ['tile-sand', 'Sand tiles', 'mosaic', ['#caf1e6', '#3fb0ae'], 'tile'], ['tile-grey', 'Grey porcelain tiles', 'mosaic', ['#a9d4da', '#3a7b8e'], 'tile'],
    ['tile-black', 'Black tiles', 'mosaic', ['#6c98a8', '#153a4c'], 'tile'],
    ['render-white', 'White quartz render', 'quartz', ['#a2e8da', '#20a0a0'], 'quartz'], ['render-blue', 'Blue quartz render', 'quartz', ['#9fd8ec', '#2a7fbf'], 'quartz'],
    ['render-grey', 'Grey quartz render', 'quartz', ['#a6d0d7', '#387888'], 'quartz'], ['painted-blue', 'Painted finish, blue', 'liner', ['#a7dcee', '#3388c4'], 'plain'], ['liner-epdm', 'Black EPDM liner', 'liner', ['#9cc7b6', '#28524b'], 'plain']
  ].map(function(f){ return Object.freeze({ id: f[0], label: f[1], family: f[2], water: Object.freeze(f[3].slice()), pattern: f[4], group: f[0].split('-')[0] }); });
  var FINISH_GROUPS = Object.freeze({ liner: 'Liners', tile: 'Tiles', render: 'Renders', painted: 'Painted' });
  var FINISH_BY = {}; FINISHES.forEach(function(f){ FINISH_BY[f.id] = f; });
  // A swatch of the water as it will look in the painting.
  function finishPicture(id, o){
    var f = FINISH_BY[id]; if (!f) return '';
    var sz = (o && o.size) || 30, g = 'pcFin-' + f.id, pat = '';
    if (f.pattern === 'mosaic') for (var a = 4; a < 48; a += 4) pat += 'M' + a + ' 0V48M0 ' + a + 'H48';
    else if (f.pattern === 'tile') for (var b = 12; b < 48; b += 12) pat += 'M' + b + ' 0V48M0 ' + b + 'H48';
    else if (f.pattern === 'print') pat = 'M3 3H45V45H3Z M7 7H41V41H7Z';
    var dots = f.pattern === 'quartz' ? [[8, 9], [30, 6], [40, 20], [14, 26], [26, 34], [38, 40], [6, 40], [22, 16]].map(function(d){ return '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="1.3" fill="#ffffff" fill-opacity=".7"/>'; }).join('') : '';
    var stone = f.pattern === 'stone' ? '<path d="M6 8h14v10H6zM24 6h16v12H24zM8 24h18v12H8zM30 24h12v16H30z" fill="#ffffff" fill-opacity=".14"/>' : '';
    return '<svg class="pc-finish-picture" viewBox="0 0 48 48" width="' + sz + '" height="' + sz + '" aria-hidden="true" focusable="false"><defs><linearGradient id="' + g + '" x1="0" x2="1" y1=".1" y2=".9"><stop offset="0" stop-color="' + f.water[0] + '"/><stop offset="1" stop-color="' + f.water[1] + '"/></linearGradient></defs><rect width="48" height="48" fill="url(#' + g + ')"/>' + stone + dots + (pat ? '<path d="' + pat + '" stroke="#ffffff" stroke-opacity="' + (f.pattern === 'print' ? '.55' : '.3') + '" stroke-width="' + (f.pattern === 'print' ? 2 : 1) + '" fill="none"/>' : '') + '<path d="M8 30q8-4 16 0t16 0" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
  }

  // ---- v1.153 Coping and paving: the material, its colour and how it is laid, painted round the pool. Nothing chosen
  // keeps the painting as it was (stone or porcelain read from the quote's choices).
  var SURFACE_COLOURS = Object.freeze({
    buff: ['Buff', '#e6cf9f'], kandla: ['Kandla grey', '#c5c1b6'], raj: ['Raj green', '#c6c49c'], modak: ['Modak', '#e2bc9d'], autumn: ['Autumn brown', '#cfa47a'],
    ivory: ['Ivory', '#efe5d0'], lightgrey: ['Light grey', '#dcdad4'], midgrey: ['Mid grey', '#b3b1ab'], anthracite: ['Anthracite', '#6b6a68'], sand: ['Sand', '#e4d3b1'], white: ['White', '#f4f2ec'], black: ['Black', '#47474a'],
    silver: ['Silver grey', '#cbcbc7'], kotablue: ['Kota blue', '#8c989c'], kotabrown: ['Kota brown', '#a68f76'], cream: ['Cream', '#ede0c3'], walnut: ['Walnut', '#c3976d'],
    brindle: ['Brindle', '#b07f66'], red: ['Red', '#b45f49'], charcoal: ['Charcoal', '#5b5b5d'], blueblack: ['Blue-black', '#4c505e'],
    golden: ['Golden', '#d6b06a'], oak: ['Oak', '#b6885a'], weathered: ['Weathered grey', '#a39f97'], lawn: ['Lawn green', '#8cc07a']
  });
  // joint: metres between joints along the coping; texture: how it is painted.
  var COPING_TYPES = Object.freeze([
    { id: 'sandstone', label: 'Indian sandstone', colours: ['buff', 'kandla', 'raj', 'modak', 'autumn'], joint: .6, texture: 'riven' },
    { id: 'porcelain', label: 'Porcelain bullnose', colours: ['ivory', 'lightgrey', 'midgrey', 'anthracite', 'sand', 'white'], joint: .9, texture: 'smooth' },
    { id: 'granite', label: 'Granite', colours: ['silver', 'midgrey', 'black'], joint: .6, texture: 'speckle' },
    { id: 'limestone', label: 'Limestone', colours: ['kotablue', 'kotabrown', 'cream'], joint: .6, texture: 'riven' },
    { id: 'travertine', label: 'Travertine', colours: ['ivory', 'walnut', 'silver'], joint: .6, texture: 'pitted' },
    { id: 'recon', label: 'Reconstituted stone', colours: ['buff', 'white', 'midgrey'], joint: .5, texture: 'smooth' },
    { id: 'brick', label: 'Brick on edge', colours: ['red', 'blueblack', 'brindle'], joint: .1, texture: 'brick' },
    { id: 'composite', label: 'Composite edge', colours: ['oak', 'weathered', 'charcoal'], joint: 1.8, texture: 'boards' }
  ]);
  // slab: [long, short] in metres; patterns: how it can be laid (the first is the usual one).
  var PAVING_TYPES = Object.freeze([
    { id: 'sandstone', label: 'Indian sandstone', colours: ['buff', 'kandla', 'raj', 'modak', 'autumn'], patterns: ['random', 'stretcher', 'grid'], slab: [.9, .6], texture: 'riven' },
    { id: 'porcelain', label: 'Porcelain slabs', colours: ['ivory', 'lightgrey', 'midgrey', 'anthracite', 'sand', 'white'], patterns: ['grid', 'stretcher', 'random'], slab: [.9, .6], texture: 'smooth' },
    { id: 'granite', label: 'Granite slabs', colours: ['silver', 'midgrey', 'black'], patterns: ['stretcher', 'grid'], slab: [.6, .6], texture: 'speckle' },
    { id: 'limestone', label: 'Limestone', colours: ['kotablue', 'kotabrown', 'cream'], patterns: ['random', 'grid'], slab: [.6, .6], texture: 'riven' },
    { id: 'travertine', label: 'Travertine', colours: ['ivory', 'walnut', 'silver'], patterns: ['random', 'grid'], slab: [.6, .4], texture: 'pitted' },
    { id: 'block', label: 'Block paving', colours: ['brindle', 'charcoal', 'red', 'buff'], patterns: ['herringbone', 'basket', 'stretcher'], slab: [.2, .1], texture: 'small' },
    { id: 'setts', label: 'Granite setts', colours: ['silver', 'charcoal'], patterns: ['stretcher', 'grid'], slab: [.1, .1], texture: 'small' },
    { id: 'resin', label: 'Resin-bound gravel', colours: ['golden', 'silver', 'autumn'], patterns: ['none'], slab: [0, 0], texture: 'resin' },
    { id: 'gravel', label: 'Gravel', colours: ['golden', 'silver'], patterns: ['none'], slab: [0, 0], texture: 'gravel' },
    { id: 'composite', label: 'Composite decking', colours: ['oak', 'weathered', 'charcoal'], patterns: ['planks'], slab: [2.4, .14], texture: 'boards' },
    { id: 'timber', label: 'Timber decking', colours: ['oak', 'walnut', 'weathered'], patterns: ['planks'], slab: [2.4, .14], texture: 'boards' },
    { id: 'lawn', label: 'Lawn to the coping', colours: ['lawn'], patterns: ['none'], slab: [0, 0], texture: 'lawn' }
  ]);
  var PAVING_PATTERNS = Object.freeze({ random: 'Random sizes', grid: 'Grid', stretcher: 'Stretcher bond', herringbone: 'Herringbone', basket: 'Basket weave', planks: 'Boards', none: 'Seamless' });
  var COPING_BY = {}, PAVING_BY = {}; COPING_TYPES.forEach(function(t){ COPING_BY[t.id] = t; }); PAVING_TYPES.forEach(function(t){ PAVING_BY[t.id] = t; });
  // v1.154 The hopper: a deep floor with slopes up to the walls on every side, set where it really is (as on a liner
  // maker's drawing). Measured along the pool from the deep-end wall: the slope down to the deep floor, the deep floor,
  // the long slope up, then the flat shallow floor. The deep end can be at any of the four walls. A survey's shallow floor
  // and slope lengths are kept; what is left is split 5 to 4 between the deep-end slope and the deep floor, and the floor is a
  // third of the width, as on a typical liner drawing (24 x 12 ft: 5 ft slope, 4 x 4 ft floor, 7 ft slope, 8 ft shallow).
  var DEEP_ENDS = ['right', 'bottom', 'left', 'top'];
  function hopperOf(layout){
    layout = layout || {};
    if (String(layout.shape || '').toLowerCase() !== 'hopper' || String(layout.kind || '') === 'natural') return null;
    var L = num(layout.length, 10), W = num(layout.width, 4), h = layout.hopper && typeof layout.hopper === 'object' ? layout.hopper : {};
    var deepEnd = DEEP_ENDS.indexOf(h.deepEnd) >= 0 ? h.deepEnd : 'right', horiz = deepEnd === 'left' || deepEnd === 'right';
    var along = horiz ? L : W, across = horiz ? W : L, given = function(v){ var x = Number(v); return v !== '' && v != null && isFinite(x) && x >= 0 ? x : null; };
    var cl = function(v, a, b){ return Math.max(a, Math.min(b, v)); }, rd = function(v){ return Math.round(v * 100) / 100; };
    var shallow = given(layout.shallowLength), slope = given(layout.slopeLength), from = given(h.from), len = given(h.len), wid = given(h.wid), off = Number(h.off) || 0;
    if (from == null || len == null) {
      if (shallow != null && slope != null && along - shallow - slope >= .9) { var rest = along - shallow - slope; if (from == null && len == null) { from = rest * 5 / 9; len = rest * 4 / 9; } else if (from == null) from = rest - Math.min(len, rest - .3); else len = rest - Math.min(from, rest - .3); }
      else { if (from == null) from = along * 5 / 24; if (len == null) len = cl(along * 4 / 24, .6, along * .4); }
    }
    if (shallow == null || from + len + shallow + .3 > along) shallow = shallow != null && along - from - len - .3 >= 0 ? cl(shallow, 0, along - from - len - .3) : along / 3;
    len = cl(len, .5, Math.max(.5, along - .9)); from = cl(from, .3, Math.max(.3, along - len - .3)); shallow = cl(shallow, 0, Math.max(0, along - from - len - .3));
    if (wid == null) wid = across / 3; wid = cl(wid, .5, Math.max(.5, across - .5));
    var room = Math.max(0, (across - wid) / 2 - .25); off = cl(off, -room, room);
    return { deepEnd: deepEnd, horiz: horiz, L: L, W: W, along: along, across: across, from: rd(from), len: rd(len), wid: rd(wid), off: rd(off), shallow: rd(shallow), slope: rd(along - from - len - shallow) };
  }
  // Points of the hopper inside a pool drawn in the box x0..x1, y0..y1: the deep floor's corners, the deep-end corners,
  // where the long slope meets the shallow floor, and a map from metres (along, across) to the drawing.
  function hopperPoints(h, x0, y0, x1, y1){
    var kx = (x1 - x0) / h.L, ky = (y1 - y0) / h.W;
    var map = function(u, v){ return h.deepEnd === 'right' ? [x1 - u * kx, y0 + v * ky] : h.deepEnd === 'left' ? [x0 + u * kx, y0 + v * ky] : h.deepEnd === 'top' ? [x0 + v * kx, y0 + u * ky] : [x0 + v * kx, y1 - u * ky]; };
    var c = h.across / 2 + h.off, a = c - h.wid / 2, b = c + h.wid / 2, u0 = h.from, u1 = h.from + h.len, ub = h.along - h.shallow;
    return { map: map, kx: kx, ky: ky, floor: [map(u0, a), map(u0, b), map(u1, b), map(u1, a)], deep: [map(0, 0), map(0, h.across)], brk: [map(ub, 0), map(ub, h.across)], shallowWall: [map(h.along, 0), map(h.along, h.across)], centre: map(u0 + h.len / 2, c) };
  }
  function surroundOf(layout){
    var s = layout && layout.surround; if (!s || typeof s !== 'object') return null;
    var out = {}, c = s.coping || {}, p = s.paving || {};
    var ct = COPING_BY[String(c.type || '')]; if (ct) { var cc = ct.colours.indexOf(String(c.colour || '')) >= 0 ? String(c.colour) : ct.colours[0]; out.coping = { type: ct.id, colour: cc, hex: SURFACE_COLOURS[cc][1], def: ct, label: ct.label + ', ' + SURFACE_COLOURS[cc][0].toLowerCase() }; }
    var pt = PAVING_BY[String(p.type || '')]; if (pt) { var pc = pt.colours.indexOf(String(p.colour || '')) >= 0 ? String(p.colour) : pt.colours[0], pp = pt.patterns.indexOf(String(p.pattern || '')) >= 0 ? String(p.pattern) : pt.patterns[0]; out.paving = { type: pt.id, colour: pc, pattern: pp, hex: SURFACE_COLOURS[pc][1], def: pt, label: pt.id === 'lawn' ? pt.label : pt.label + ', ' + SURFACE_COLOURS[pc][0].toLowerCase() + (pt.patterns.length > 1 ? ', ' + PAVING_PATTERNS[pp].toLowerCase() : '') }; }
    return out.coping || out.paving ? out : null;
  }
  function mixHex(a, b, t){ var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), o = '#'; [16, 8, 0].forEach(function(sh){ var v = Math.round(((A >> sh) & 255) * (1 - t) + ((B >> sh) & 255) * t); o += (v < 16 ? '0' : '') + v.toString(16); }); return o; }
  // Lays paving over a box: returns painted colour (under the water), pen joints and any pattern definitions.
  function pavingLayer(pv, ppm, bx, r, id){
    var t = pv.def, hex = pv.hex, X0 = bx[0], Y0 = bx[1], W = bx[2] - bx[0], H = bx[3] - bx[1], col = '', jt = '', defs = '';
    var rnd = function(v){ return Math.round(v * 10) / 10; };
    col += '<rect x="' + rnd(X0) + '" y="' + rnd(Y0) + '" width="' + rnd(W) + '" height="' + rnd(H) + '" fill="' + hex + '"' + op(.86) + '/>';
    var lite = mixHex(hex, '#ffffff', .35), dark = mixHex(hex, '#2c2620', .22);
    function slabs(list){ var j = ''; list.forEach(function(sl){ var x = sl[0], y = sl[1], w = sl[2], h = sl[3]; if (w < 3 || h < 3) return; if (r() < .55) col += '<rect x="' + rnd(x + 1) + '" y="' + rnd(y + 1) + '" width="' + rnd(w - 2) + '" height="' + rnd(h - 2) + '" fill="' + (r() < .5 ? lite : dark) + '"' + op(.12 + r() * .22) + '/>'; j += 'M' + rnd(x) + ' ' + rnd(y) + 'h' + rnd(w) + 'v' + rnd(h) + 'h' + rnd(-w) + 'z'; }); jt += '<path d="' + j + '" fill="none" stroke="' + WC.ink + '" stroke-opacity="' + (t.texture === 'smooth' ? '.34' : '.28') + '" stroke-width=".7"/>'; }
    var L = Math.max(14, t.slab[0] * ppm), S = Math.max(10, t.slab[1] * ppm), pat = pv.pattern, list = [];
    if (t.texture === 'small' || pat === 'planks') {
      // Many small units: a repeating pattern keeps the painting light.
      var u = Math.max(3.2, t.slab[1] * ppm), pid = id + 'Pave', tile = '', tw, th;
      if (pat === 'herringbone') { tw = th = 4 * u; for (var k = -6; k <= 6; k++) for (var m = -4; m <= 4; m++) { var hx = k + 2 * m, hy = k - 2 * m; tile += 'M' + rnd(hx * u) + ' ' + rnd(hy * u) + 'h' + rnd(2 * u) + 'v' + rnd(u) + 'h' + rnd(-2 * u) + 'z'; tile += 'M' + rnd(hx * u) + ' ' + rnd((hy + 1) * u) + 'h' + rnd(u) + 'v' + rnd(2 * u) + 'h' + rnd(-u) + 'z'; } }
      else if (pat === 'basket') { tw = th = 4 * u; tile = 'M0 0h' + rnd(2 * u) + 'v' + rnd(u) + 'h' + rnd(-2 * u) + 'zM0 ' + rnd(u) + 'h' + rnd(2 * u) + 'v' + rnd(u) + 'h' + rnd(-2 * u) + 'z' + 'M' + rnd(2 * u) + ' 0h' + rnd(u) + 'v' + rnd(2 * u) + 'h' + rnd(-u) + 'zM' + rnd(3 * u) + ' 0h' + rnd(u) + 'v' + rnd(2 * u) + 'h' + rnd(-u) + 'z' + 'M0 ' + rnd(2 * u) + 'h' + rnd(u) + 'v' + rnd(2 * u) + 'h' + rnd(-u) + 'zM' + rnd(u) + ' ' + rnd(2 * u) + 'h' + rnd(u) + 'v' + rnd(2 * u) + 'h' + rnd(-u) + 'z' + 'M' + rnd(2 * u) + ' ' + rnd(2 * u) + 'h' + rnd(2 * u) + 'v' + rnd(u) + 'h' + rnd(-2 * u) + 'zM' + rnd(2 * u) + ' ' + rnd(3 * u) + 'h' + rnd(2 * u) + 'v' + rnd(u) + 'h' + rnd(-2 * u) + 'z'; }
      else if (pat === 'planks') { var bw2 = Math.max(4, t.slab[1] * ppm), bl = Math.max(40, 2.4 * ppm); tw = bl; th = bw2 * 4; for (var row = 0; row < 4; row++) { var off = [0, .5, .25, .75][row] * bl; tile += 'M0 ' + rnd(row * bw2) + 'H' + rnd(bl) + 'M' + rnd(off) + ' ' + rnd(row * bw2) + 'v' + rnd(bw2); } }
      else if (pat === 'grid') { tw = th = u; tile = 'M0 0H' + rnd(u) + 'M0 0V' + rnd(u); }
      else { var bu = t.slab[0] / t.slab[1]; tw = bu * u; th = 2 * u; tile = 'M0 0H' + rnd(tw) + 'M0 ' + rnd(u) + 'H' + rnd(tw) + 'M0 0V' + rnd(u) + 'M' + rnd(tw / 2) + ' ' + rnd(u) + 'V' + rnd(2 * u); }
      defs += '<pattern id="' + pid + '" patternUnits="userSpaceOnUse" width="' + rnd(tw) + '" height="' + rnd(th) + '"><path d="' + tile + '" fill="none" stroke="' + WC.ink + '" stroke-opacity="' + (pat === 'planks' ? '.32' : '.3') + '" stroke-width="' + (pat === 'planks' ? '.8' : '.6') + '"/></pattern>';
      jt += '<rect x="' + rnd(X0) + '" y="' + rnd(Y0) + '" width="' + rnd(W) + '" height="' + rnd(H) + '" fill="url(#' + pid + ')"/>';
      for (var g = 0; g < Math.min(60, W * H / 900); g++) col += '<rect x="' + rnd(X0 + r() * W) + '" y="' + rnd(Y0 + r() * H) + '" width="' + rnd(10 + r() * 30) + '" height="' + rnd(6 + r() * 16) + '" fill="' + (r() < .5 ? lite : dark) + '"' + op(.12 + r() * .14) + '/>';
      if (pat === 'planks') for (var gr = 0; gr < Math.min(90, W * H / 500); gr++) { var gx = X0 + r() * W, gy = Y0 + r() * H; jt += '<path d="M' + rnd(gx) + ' ' + rnd(gy) + 'h' + rnd(8 + r() * 26) + '" stroke="' + dark + '" stroke-opacity=".35" stroke-width=".6"/>'; }
    } else if (t.texture === 'resin' || t.texture === 'gravel') {
      var n = Math.min(t.texture === 'gravel' ? 900 : 1400, Math.round(W * H / (t.texture === 'gravel' ? 70 : 40)));
      for (var q = 0; q < n; q++) col += '<circle cx="' + rnd(X0 + r() * W) + '" cy="' + rnd(Y0 + r() * H) + '" r="' + rnd(t.texture === 'gravel' ? .9 + r() * 1.6 : .5 + r() * .9) + '" fill="' + (r() < .5 ? lite : dark) + '"' + op(.55) + '/>';
    } else if (t.texture === 'lawn') {
      col = '<rect x="' + rnd(X0) + '" y="' + rnd(Y0) + '" width="' + rnd(W) + '" height="' + rnd(H) + '" fill="' + WC.lawn[1] + '"' + op(.8) + '/>';
      var sw = Math.max(16, .9 * ppm); for (var st = X0; st < X0 + W; st += sw * 2) col += '<rect x="' + rnd(st) + '" y="' + rnd(Y0) + '" width="' + rnd(Math.min(sw, X0 + W - st)) + '" height="' + rnd(H) + '" fill="' + WC.lawn[2] + '"' + op(.42) + '/>';
    } else {
      if (pat === 'grid') { for (var gy2 = Y0; gy2 < Y0 + H - 2; gy2 += S) for (var gx2 = X0; gx2 < X0 + W - 2; gx2 += S) list.push([gx2, gy2, Math.min(S, X0 + W - gx2), Math.min(S, Y0 + H - gy2)]); }
      else if (pat === 'stretcher') { var ri = 0; for (var sy = Y0; sy < Y0 + H - 2; sy += S, ri++) for (var sx = X0 - (ri % 2 ? L / 2 : 0); sx < X0 + W - 2; sx += L) { var ax = Math.max(X0, sx); list.push([ax, sy, Math.min(sx + L, X0 + W) - ax, Math.min(S, Y0 + H - sy)]); } }
      else { var U = Math.max(10, .3 * ppm); (function split(x, y, w, h, d){ if ((w <= 3.05 * U && h <= 2.05 * U && (w * h <= 4.2 * U * U || r() < .4)) || d > 10 || w < 1.9 * U || h < 1.9 * U) { list.push([x, y, w, h]); return; } if (w >= h) { var cw = Math.max(U, Math.min(w - U, Math.round(w * (.3 + r() * .4) / U) * U)); split(x, y, cw, h, d + 1); split(x + cw, y, w - cw, h, d + 1); } else { var ch = Math.max(U, Math.min(h - U, Math.round(h * (.3 + r() * .4) / U) * U)); split(x, y, w, ch, d + 1); split(x, y + ch, w, h - ch, d + 1); } })(X0, Y0, W, H, 0); }
      slabs(list);
      if (t.texture === 'speckle') for (var sp = 0; sp < Math.min(700, W * H / 60); sp++) col += '<circle cx="' + rnd(X0 + r() * W) + '" cy="' + rnd(Y0 + r() * H) + '" r="' + rnd(.4 + r() * .7) + '" fill="' + (r() < .5 ? '#ffffff' : '#2b2b2b') + '"' + op(.35) + '/>';
      if (t.texture === 'pitted') for (var pt2 = 0; pt2 < Math.min(300, W * H / 160); pt2++) col += '<ellipse cx="' + rnd(X0 + r() * W) + '" cy="' + rnd(Y0 + r() * H) + '" rx="' + rnd(.8 + r() * 1.6) + '" ry="' + rnd(.5 + r() * .7) + '" fill="' + dark + '"' + op(.4) + '/>';
      if (t.texture === 'riven') for (var rv = 0; rv < Math.min(160, W * H / 400); rv++) { var rx2 = X0 + r() * W, ry2 = Y0 + r() * H; col += '<path d="M' + rnd(rx2) + ' ' + rnd(ry2) + 'q' + rnd(6 + r() * 8) + ' ' + rnd((r() - .5) * 6) + ' ' + rnd(14 + r() * 14) + ' 0" stroke="' + dark + '" stroke-opacity=".22" stroke-width="' + rnd(1 + r() * 2) + '" fill="none"/>'; }
    }
    return { colour: col, joints: jt, defs: defs };
  }
  // Small swatches for Quote Studio: a corner of paving with a strip of coping and a hint of water.
  function surfacePicture(kind, type, colour, pattern, o){
    var sz = (o && o.size) || 34, r = rng(hash(kind + type + colour + pattern)), id = 'pcSurf' + hash(kind + type + colour + pattern);
    if (kind === 'coping') {
      var ct = COPING_BY[type]; if (!ct) return ''; var cc = ct.colours.indexOf(colour) >= 0 ? colour : ct.colours[0], hx = SURFACE_COLOURS[cc][1], jl = '', step = ct.texture === 'brick' ? 5 : ct.texture === 'boards' ? 30 : 16;
      for (var x = step; x < 48; x += step) jl += 'M' + x + ' 16V30';
      var tex = ct.texture === 'speckle' ? [[6, 20], [14, 26], [22, 19], [30, 25], [40, 21], [44, 27], [10, 23]].map(function(d){ return '<circle cx="' + d[0] + '" cy="' + d[1] + '" r=".8" fill="#ffffff" fill-opacity=".7"/>'; }).join('') : ct.texture === 'pitted' ? '<ellipse cx="12" cy="21" rx="1.6" ry=".8" fill="#000000" fill-opacity=".2"/><ellipse cx="33" cy="25" rx="1.4" ry=".7" fill="#000000" fill-opacity=".2"/>' : ct.texture === 'boards' ? '<path d="M0 23H48" stroke="#4a3f35" stroke-opacity=".35" stroke-width=".7"/>' : '';
      return '<svg class="pc-surface-picture" viewBox="0 0 48 48" width="' + sz + '" height="' + sz + '" aria-hidden="true" focusable="false"><rect width="48" height="16" fill="#e8e1d2"/><rect y="30" width="48" height="18" fill="#5fb3d6"/><path d="M0 34q12-3 24 0t24 0" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.4" fill="none"/><rect y="16" width="48" height="14" fill="' + hx + '"/><rect y="28" width="48" height="2" fill="#000000" fill-opacity=".12"/>' + tex + '<path d="' + jl + '" stroke="#4a3f35" stroke-opacity=".45" stroke-width=".8"/></svg>';
    }
    var pt = PAVING_BY[type]; if (!pt) return '';
    var pv = { def: pt, hex: SURFACE_COLOURS[pt.colours.indexOf(colour) >= 0 ? colour : pt.colours[0]][1], pattern: pt.patterns.indexOf(pattern) >= 0 ? pattern : pt.patterns[0] };
    var lay = pavingLayer(pv, pt.texture === 'small' ? 70 : pt.texture === 'boards' ? 60 : 30, [0, 0, 48, 48], r, id);
    return '<svg class="pc-surface-picture" viewBox="0 0 48 48" width="' + sz + '" height="' + sz + '" aria-hidden="true" focusable="false"><defs>' + lay.defs + '</defs>' + lay.colour + lay.joints + '</svg>';
  }

  // ---- Pool components. One drawing per component, used for the button in Quote Studio, the marker on the pool plan and
  // the customer's painting, so each looks the same everywhere. Drawn round (0,0) in a 48-unit square: for parts that sit
  // on the pool wall, y = 0 is the wall, the water is below (y > 0) and the paving above; the painting turns them to face
  // the water wherever they are placed. m = how many metres the 40-unit drawing stands for, so the painting is to scale.
  var COMPONENTS = [
    ['skimmer', 'Skimmer', 'water', 'wall', .8], ['return', 'Return inlet', 'water', 'wall', .4], ['drain', 'Main drain', 'water', 'floor', .7],
    ['floorinlet', 'Floor inlet', 'water', 'floor', .5], ['vacuum', 'Vacuum point', 'water', 'wall', .4], ['light', 'Light', 'water', 'wall', .5],
    ['jet', 'Massage jet', 'water', 'wall', .4], ['swimjet', 'Swim jet', 'water', 'wall', 1], ['bubbler', 'Bubbler', 'water', 'floor', .8],
    ['topup', 'Auto top-up', 'water', 'wall', .5], ['overflow', 'Overflow grating', 'water', 'wall', 2.4],
    ['steps', 'Steps', 'entry', 'wall', 2.4], ['ladder', 'Ladder', 'entry', 'wall', .9], ['rail', 'Grab rail', 'entry', 'wall', 1.2],
    ['bench', 'Bench seat', 'entry', 'wall', 2.4], ['ledge', 'Sun ledge', 'entry', 'wall', 2.6],
    ['waterfall', 'Waterfall', 'play', 'wall', 1.4], ['deckjet', 'Deck jet', 'play', 'wall', 1.2], ['diveboard', 'Diving board', 'play', 'wall', 2.4], ['slide', 'Slide', 'play', 'wall', 3],
    ['cover', 'Cover pit', 'safety', 'wall', 2.4], ['roller', 'Cover roller', 'safety', 'wall', 2.6], ['alarm', 'Pool alarm', 'safety', 'wall', .5],
    ['shower', 'Outdoor shower', 'around', 'deck', 1.1], ['balance', 'Balance tank', 'around', 'deck', 1.6], ['cleaner', 'Robot cleaner', 'around', 'floor', .7],
    ['gravelskimmer', 'In-gravel skimmer', 'natural', 'floor', .7], ['airlift', 'Airlift', 'natural', 'floor', .5], ['gravelpipes', 'Gravel filter pipes', 'natural', 'floor', 2.4],
    ['pump', 'Circulation pump', 'natural', 'deck', .8], ['sieve', 'Sieve pre-filter', 'natural', 'deck', .9], ['phosphate', 'Phosphate filter', 'natural', 'deck', .8],
    ['flushvalve', 'Flush valve', 'natural', 'deck', .4], ['drumfilter', 'Drum filter', 'natural', 'deck', 1.2], ['matfilter', 'Biofilter (layered mesh boards)', 'natural', 'deck', 1.5],
    ['uv', 'UV clarifier', 'natural', 'deck', .9], ['oxygenator', 'Oxygenator (air pump)', 'natural', 'floor', .5], ['swimentry', 'Swim entry strip', 'natural', 'wall', 1.6], ['jetty', 'Timber jetty', 'natural', 'wall', 2.4], ['boulders', 'Edge boulders', 'natural', 'wall', 1.8]
  ].map(function(c){ return Object.freeze({ type: c[0], label: c[1], group: c[2], kind: c[3], m: c[4] }); });
  var COMPONENT_GROUPS = Object.freeze({ water: 'In the water', entry: 'Getting in and seating', play: 'Water features and play', safety: 'Covers and safety', around: 'Around the pool', natural: 'Natural pool parts' });
  var COMP_BY = {}; COMPONENTS.forEach(function(c){ COMP_BY[c.type] = c; });
  function cR(x, y, w, h, f, o, rx){ return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (rx ? ' rx="' + rx + '"' : '') + ' fill="' + f + '"' + op(o == null ? .9 : o) + '/>'; }
  function cC(x, y, rr, f, o){ return '<circle cx="' + x + '" cy="' + y + '" r="' + rr + '" fill="' + f + '"' + op(o == null ? .9 : o) + '/>'; }
  function cS(d, f, w, o){ return '<path d="' + d + '" stroke="' + f + '" stroke-width="' + w + '" stroke-opacity="' + (o == null ? .85 : o) + '" fill="none" stroke-linecap="round"/>'; }
  var IK = ' fill="none" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"';
  function iR(x, y, w, h, rx){ return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (rx ? ' rx="' + rx + '"' : '') + IK + '/>'; }
  function iC(x, y, rr){ return '<circle cx="' + x + '" cy="' + y + '" r="' + rr + '"' + IK + '/>'; }
  function iP(d){ return '<path d="' + d + '"' + IK + '/>'; }
  var FOAM = '#fffdf6', STEEL = '#c9d3d9', METAL = '#8f9ca5', DEEP = '#2c5d7a';
  // c = on the paving, w = in the water (kept inside the pool), i = pen lines.
  function compArt(type, o){
    o = o || {}; var hue = o.hue || '#fff0a8';
    switch (type) {
      case 'skimmer': return { c: cC(0, -11, 8, '#f3efe6', .95) + cR(-10, -3, 20, 3, '#c9c0ae'), w: cR(-9, 0, 18, 5, DEEP, .4), i: iC(0, -11, 8) + iC(0, -11, 4.5) + iP('M-10 0 V-3 H10 V0 M-8 4 H8') };
      case 'return': return { c: '', w: cC(0, 6, 6, FOAM, .95) + cS('M-5 15 q5 5 0 10 M5 15 q-5 5 0 10 M0 15 v11', FOAM, 2, .7), i: iC(0, 6, 6) + iC(0, 6, 2.5) };
      case 'vacuum': return { c: '', w: cR(-5, 1, 10, 9, '#e8eef0', .95, 1), i: iR(-5, 1, 10, 9, 1) + iC(0, 5.5, 2.5) };
      case 'drain': return { c: '', w: cR(-14, -14, 28, 28, '#e9eef0', .85, 3), i: iR(-14, -14, 28, 28, 3) + iP('M-9 -8 H9 M-9 -3 H9 M-9 2 H9 M-9 7 H9') };
      case 'floorinlet': return { c: '', w: cC(0, 0, 9, '#f2f6f7', .95), i: iC(0, 0, 9) + iC(0, 0, 4) + iP('M0 -9 V-13 M0 9 V13 M-9 0 H-13 M9 0 H13') };
      case 'light': return { c: '', w: cC(0, 11, 19, hue, .2) + cC(0, 10, 12, hue, .32) + cC(0, 7, 7, '#fffbe6', .95), i: iC(0, 7, 7) + iC(0, 7, 3.5) };
      case 'jet': return { c: '', w: cC(0, 5, 4.5, FOAM, .95) + cC(-4, 13, 2, FOAM, .85) + cC(3, 16, 2.5, FOAM, .85) + cC(-2, 21, 1.8, FOAM, .8) + cC(5, 24, 2.2, FOAM, .75) + cC(0, 28, 1.5, FOAM, .7), i: iC(0, 5, 4.5) };
      case 'swimjet': return { c: '', w: cR(-9, 1, 18, 8, '#e6edf0', .95, 3) + cS('M-13 15 q13 7 26 0 M-17 22 q17 9 34 0 M-20 29 q20 10 40 0', FOAM, 2.4, .8), i: iR(-9, 1, 18, 8, 3) + iC(-4, 5, 2) + iC(4, 5, 2) };
      case 'bubbler': return { c: '', w: cC(0, 0, 15, FOAM, .25) + cC(0, 0, 9, FOAM, .35) + cC(-6, -4, 2, FOAM) + cC(5, -6, 1.6, FOAM) + cC(7, 4, 2.2, FOAM) + cC(-4, 7, 1.8, FOAM) + cC(1, 1, 3, FOAM, .95), i: iC(0, 0, 3) + '<circle r="12"' + IK + ' stroke-dasharray="2 3"/>' };
      case 'topup': return { c: cR(-8, -15, 16, 12, '#eef0f1', .95, 3), w: cC(0, 4, 3, '#e8eef0', .95), i: iR(-8, -15, 16, 12, 3) + iP('M0 -13 q-3.5 4.5 0 7 q3.5 -2.5 0 -7') + iC(0, 4, 3) };
      case 'overflow': { var sl = ''; for (var k = 0; k < 10; k++) sl += 'M' + (-17.5 + k * 3.9) + ' -5 V-1 '; return { c: cR(-20, -6, 40, 6, '#dfe5e8', .95), w: cR(-20, 0, 40, 3, FOAM, .55), i: iR(-20, -6, 40, 6, 1) + iP(sl) }; }
      case 'steps': return { c: '', w: cR(-20, 0, 40, 10, FOAM, .55) + cR(-20, 10, 40, 10, FOAM, .38) + cR(-20, 20, 40, 10, FOAM, .22), i: iP('M-20 10 H20 M-20 20 H20 M-20 30 H20 M-20 0 V30 M20 0 V30') };
      case 'ladder': return { c: cC(-7, -8, 2.6, METAL) + cC(7, -8, 2.6, METAL), w: cR(-8, 0, 2, 22, STEEL) + cR(6, 0, 2, 22, STEEL) + cR(-7, 6, 14, 1.6, STEEL) + cR(-7, 14, 14, 1.6, STEEL), i: iP('M-7 -8 V22 M7 -8 V22 M-7 6 H7 M-7 14 H7 M-7 22 H7') + iC(-7, -8, 2.6) + iC(7, -8, 2.6) };
      case 'rail': return { c: cS('M-15 -3 Q0 -24 15 -3', STEEL, 4.5, .95) + cC(-15, -3, 2.6, METAL) + cC(15, -3, 2.6, METAL), w: '', i: iP('M-15 -3 Q0 -24 15 -3') + iC(-15, -3, 2.6) + iC(15, -3, 2.6) };
      case 'bench': return { c: '', w: cR(-20, 0, 40, 12, '#effbfd', .7), i: iP('M-20 12 H20 M-20 0 V12 M20 0 V12') };
      case 'ledge': return { c: '', w: cR(-20, 0, 40, 24, '#e4f6f9', .6) + cR(-11, 5, 8, 15, '#3f9fb0', .6, 2) + cR(3, 5, 8, 15, '#3f9fb0', .6, 2), i: iP('M-20 24 H20 M-20 0 V24 M20 0 V24') + iR(-11, 5, 8, 15, 2) + iR(3, 5, 8, 15, 2) };
      case 'waterfall': return { c: cR(-16, -12, 32, 10, '#a3968a', .85, 2), w: cR(-12, 0, 24, 6, FOAM, .85) + cS('M-13 12 q13 6 26 0 M-17 19 q17 8 34 0', FOAM, 2, .75), i: iR(-16, -12, 32, 10, 2) + iP('M-12 0 V5 M-6 0 V6 M0 0 V6 M6 0 V6 M12 0 V5') };
      case 'deckjet': return { c: cC(0, -11, 3.2, METAL) + cS('M0 -11 C3 -4 1 6 0 20', '#bfe8f5', 3, .9), w: cS('M0 -11 C3 -4 1 6 0 20', '#e9f8fd', 3, .9) + cC(0, 22, 5, FOAM, .6) + cC(0, 22, 2.5, FOAM, .9), i: iC(0, -11, 3.2) + iP('M0 -8 C3 -2 1 8 0 18') };
      case 'diveboard': { var bd = cR(-5, -22, 10, 40, '#f3f0e8', .95, 3); return { c: bd + cR(-8, -24, 16, 8, METAL, .9, 1), w: bd + cR(-2, 6, 10, 14, DEEP, .12, 3), i: iR(-5, -22, 10, 40, 3) + iR(-8, -24, 16, 8, 1) }; }
      case 'slide': { var ch = cS('M-11 -18 C-11 -2 10 -6 4 15', '#4fa3d9', 8, .85); return { c: ch + cR(-15, -24, 8, 6, METAL, .9, 1), w: ch + cC(4, 18, 4, FOAM, .7), i: iP('M-15 -18 C-15 1 7 -3 0 15 M-7 -18 C-7 -5 13 -9 8 15') + iR(-15, -24, 8, 6, 1) }; }
      case 'cover': return { c: cR(-20, -14, 40, 14, '#d9cbb0', .9), w: '', i: iR(-20, -14, 40, 14, 1) + iP('M-10 -14 V0 M0 -14 V0 M10 -14 V0') };
      case 'roller': return { c: cR(-20, -14, 40, 8, '#b9c6ce', .9, 4) + cR(-19, -12, 38, 2, FOAM, .6) + cR(-22, -16, 3, 12, '#6f7a82', .8) + cR(19, -16, 3, 12, '#6f7a82', .8), w: cR(-20, 0, 40, 4, '#dbe8ee', .5), i: iR(-20, -14, 40, 8, 4) + iR(-22, -16, 3, 12, 1) + iR(19, -16, 3, 12, 1) };
      case 'alarm': return { c: cR(-6, -13, 12, 9, '#fffaf0', .95, 2) + cC(0, -8.5, 2, '#d4553f', .95), w: '', i: iR(-6, -13, 12, 9, 2) + iP('M0 -4 V6') };
      case 'shower': return { c: cC(0, 0, 14, '#cfd8dc', .85) + cC(0, 0, 10, '#e9eef0', .9) + cC(-3, -2, 1, '#7d8b94') + cC(3, 1, 1, '#7d8b94') + cC(0, 4, 1, '#7d8b94') + cC(0, 0, 3, METAL, .95), w: '', i: iC(0, 0, 14) + iC(0, 0, 3) };
      case 'balance': return { c: cR(-16, -12, 32, 24, '#c9c0ae', .9, 2) + cR(-12, -8, 24, 16, '#b3a994', .6, 1), w: '', i: iR(-16, -12, 32, 24, 2) + iR(-12, -8, 24, 16, 1) + iP('M-4 -3 H4 M-4 3 H4') };
      case 'gravelskimmer': return { c: '', w: cC(0, 0, 17, '#cdbf8f', .6) + cC(-9, -7, 1.6, '#a8996c') + cC(8, -9, 1.4, '#a8996c') + cC(10, 6, 1.7, '#a8996c') + cC(-8, 9, 1.5, '#a8996c') + cC(0, 0, 8, '#e6edf0', .95), i: iC(0, 0, 8) + iC(0, 0, 4) + iP('M-3 -1 H3 M-3 1.5 H3') };
      case 'airlift': return { c: '', w: cC(0, 0, 5, '#e6edf0', .95) + cC(-3, 8, 2, FOAM) + cC(3, 12, 2.4, FOAM) + cC(-1, 17, 1.7, FOAM) + cC(2, 22, 1.4, FOAM), i: iC(0, 0, 5) + iC(0, 0, 2) };
      case 'gravelpipes': return { c: '', w: cR(-20, -14, 40, 28, '#cdbf8f', .55, 3) + cS('M-16 -7 H16 M-16 0 H16 M-16 7 H16', '#3d4a52', 2.2, .35), i: iR(-20, -14, 40, 28, 3) + '<path d="M-16 -7 H16 M-16 0 H16 M-16 7 H16"' + IK + ' stroke-dasharray="1.5 2.5"/>' + iP('M-16 -9 V9') };
      case 'pump': return { c: cR(-12, -9, 24, 18, '#6f8a97', .85, 4) + cC(-3, 0, 6, '#a9bcc6', .95) + cR(6, -4, 7, 8, '#4c5d66', .8, 1), w: '', i: iR(-12, -9, 24, 18, 4) + iC(-3, 0, 6) + iR(6, -4, 7, 8, 1) };
      case 'sieve': return { c: cR(-14, -11, 28, 22, '#d7dfe3', .9, 3) + cS('M-9 8 Q0 -14 9 8', '#7c8c95', 2, .7), w: '', i: iR(-14, -11, 28, 22, 3) + iP('M-9 8 Q0 -14 9 8 M-6 8 Q0 -7 6 8') };
      case 'phosphate': return { c: cC(0, 0, 12, '#e3e6d8', .95) + cC(0, 0, 7, '#c9d1a8', .8), w: '', i: iC(0, 0, 12) + iP('M-2.5 4 V-4.5 H1 Q4 -4.5 4 -1.5 Q4 1.5 1 1.5 H-2.5') };
      case 'drumfilter': return { c: cR(-16, -12, 32, 24, '#d7dfe3', .9, 3) + cC(0, 0, 8.5, '#9fb3bd', .9) + cS('M-6 -6 L6 6 M-6 6 L6 -6 M0 -8.5 V8.5 M-8.5 0 H8.5', '#eef3f5', 1.2, .8), w: '', i: iR(-16, -12, 32, 24, 3) + iC(0, 0, 8.5) + iP('M-6 -6 L6 6 M-6 6 L6 -6') };
      case 'matfilter': return { c: cR(-19, -12, 38, 24, '#4a5d66', .85, 3) + cS('M-11 -9 V9 M-4 -9 V9 M3 -9 V9 M10 -9 V9', '#d6e3e8', 2.4, .9), w: '', i: iR(-19, -12, 38, 24, 3) + iP('M-11 -9 V9 M-4 -9 V9 M3 -9 V9 M10 -9 V9') };
      case 'uv': return { c: cR(-16, -6, 32, 12, '#d9dee2', .95, 6) + cR(-10, -2.2, 20, 4.4, '#b48cff', .8, 2) + cC(-16, 0, 3.5, '#5c6b75', .9) + cC(16, 0, 3.5, '#5c6b75', .9), w: '', i: iR(-16, -6, 32, 12, 6) + iP('M-10 0 H10') };
      case 'oxygenator': return { c: '', w: cC(0, 0, 14, FOAM, .22) + cC(0, 0, 6, '#6f7f88', .8) + cC(-5, -9, 1.8, FOAM) + cC(4, -12, 1.5, FOAM) + cC(8, -5, 2, FOAM) + cC(-8, 4, 1.6, FOAM) + cC(3, 9, 1.4, FOAM), i: iC(0, 0, 6) + iC(0, 0, 2.5) };
      case 'flushvalve': return { c: cC(0, 0, 9, '#c9a24a', .9) + cC(0, 0, 3, '#7a5a1e', .9), w: '', i: iC(0, 0, 9) + iP('M0 -9 V9 M-9 0 H9') };
      case 'swimentry': return { c: cR(-9, -16, 18, 16, '#b98a5e', .85, 1), w: cR(-9, 0, 18, 22, '#b98a5e', .55, 1), i: iR(-9, -16, 18, 38, 1) + iP('M-9 -8 H9 M-9 0 H9 M-9 8 H9 M-9 15 H9') };
      case 'jetty': { var jt = cR(-14, -18, 28, 38, '#b98a5e', .9, 1); return { c: jt, w: jt + cR(-11, 20, 22, 4, DEEP, .15), i: iR(-14, -18, 28, 38, 1) + iP('M-14 -10 H14 M-14 -2 H14 M-14 6 H14 M-14 13 H14') }; }
      case 'boulders': return { c: cC(-11, -6, 8, '#a3968a', .9) + cC(3, -8, 6.5, '#b5a99b', .9) + cC(14, -5, 5.5, '#9a8c7f', .9), w: cC(-4, 2, 5, '#8f8376', .5), i: iC(-11, -6, 8) + iC(3, -8, 6.5) + iC(14, -5, 5.5) };
      case 'cleaner': return { c: '', w: cR(-14, -10, 28, 20, '#4b5964', .6, 5) + cR(-9, -6, 18, 12, '#5cc0dc', .75, 3), i: iR(-14, -10, 28, 20, 5) + iP('M14 0 q5 -4 9 0 q4 4 9 0') };
    }
    return { c: '', w: '', i: '' };
  }
  // A small standalone picture of one component: paving above the wall and water below, the way it sits in the painting.
  function componentPicture(type, o){
    var def = COMP_BY[type]; if (!def) return '';
    var a = compArt(type), bg = def.kind === 'floor' ? cR(-24, -24, 48, 48, '#8fcfe6', .55) : def.kind === 'deck' ? cR(-24, -24, 48, 48, '#efe4cc', .9) : cR(-24, -24, 48, 24, '#efe4cc', .9) + cR(-24, 0, 48, 24, '#8fcfe6', .55) + iP('M-24 0 H24');
    var sz = (o && o.size) || 28;
    return '<svg class="pc-comp-picture" viewBox="-24 -24 48 48" width="' + sz + '" height="' + sz + '" aria-hidden="true" focusable="false">' + bg + a.c + a.w + a.i + '</svg>';
  }
  // The drawing only, for a marker on the pool plan (no backdrop).
  function componentMark(type){ var a = compArt(type); return a.c + a.w + a.i; }

  // ---- Natural pools. Plants grouped by where they grow, from UK sources: Devon Pond Plants' natural swimming pond
  // helpsheet (zones, depths, density), the GB Non-Native Species Secretariat's "Be Plant Wise" pond list (plants to use
  // in place of invasive ones, with native status), Lume's natural pool plant guide, and the 2014 England sale ban.
  // habit = how it is painted from above; flower = its flower colour; native = native to the UK.
  var NATURAL_ZONES = Object.freeze({ marginal: 'Shallow planted edge (0 to 10 cm over gravel)', lily: 'Water lilies (40 to 80 cm)', oxygenator: 'Underwater oxygenators', floating: 'Floating plants', bog: 'Moist edge beside the pool' });
  var NATURAL_PLANTS = [
    ['marsh-marigold', 'Marsh marigold', 'Caltha palustris', 'marginal', 1, '0 to 15 cm', 'clump', '#f2c230', 'Yellow flowers in spring; one of the first to flower.'],
    ['forget-me-not', 'Water forget-me-not', 'Myosotis scorpioides', 'marginal', 1, 'up to 10 cm', 'clump', '#6f9bea', 'Bright blue flowers all summer; creeps between taller plants.'],
    ['water-mint', 'Water mint', 'Mentha aquatica', 'marginal', 1, 'up to 15 cm', 'clump', '#b48ad8', 'Lilac flowers, scented leaves. Spreads: plant in a basket.'],
    ['brooklime', 'Brooklime', 'Veronica beccabunga', 'marginal', 1, 'shallow water only', 'clump', '#5f86e0', 'Blue flowers spring and summer; good for the very edge.'],
    ['water-plantain', 'Water-plantain', 'Alisma plantago-aquatica', 'marginal', 1, '15 to 30 cm', 'spike', '#f3c9d6', 'Airy pale pink flower sprays in summer.'],
    ['flowering-rush', 'Flowering rush', 'Butomus umbellatus', 'marginal', 1, 'up to 25 cm', 'sword', '#e88fb0', 'Pink flower heads in late summer.'],
    ['yellow-flag', 'Yellow flag iris', 'Iris pseudacorus', 'marginal', 1, 'up to 25 cm', 'sword', '#f2c230', 'Vigorous, up to 1.5 m. Large pools only.'],
    ['pickerel-weed', 'Pickerel weed', 'Pontederia cordata', 'marginal', 0, 'up to 15 cm', 'clump', '#6f74d8', 'Blue flower spikes from August into autumn.'],
    ['arrowhead', 'Arrowhead', 'Sagittaria sagittifolia', 'marginal', 1, 'shallow water', 'clump', '#fbfaf2', 'White flowers; arrow-shaped leaves. Large pools only.'],
    ['jointed-rush', 'Jointed rush', 'Juncus articulatus', 'marginal', 1, 'shallow water', 'sword', '#6b4a2f', 'Dark seed heads; some winter green.'],
    ['cottongrass', 'Common cottongrass', 'Eriophorum angustifolium', 'marginal', 1, 'up to 5 cm', 'sword', '#fbfaf2', 'Cotton-like summer heads; likes acid conditions.'],
    ['golden-sedge', 'Bowles’s golden sedge', 'Carex elata ‘Aurea’', 'marginal', 0, 'very shallow', 'sword', null, 'Golden leaves; clump-forming, not a spreader.'],
    ['sweet-flag', 'Dwarf sweet flag', 'Acorus gramineus', 'marginal', 0, 'very shallow', 'sword', null, 'Evergreen, gives winter interest.'],
    ['purple-loosestrife', 'Purple loosestrife', 'Lythrum salicaria', 'marginal', 1, 'moist to 10 cm', 'spike', '#c0459a', 'Tall pink-purple spikes in summer; loved by pollinators.'],
    ['alligator-flag', 'Powdery alligator-flag', 'Thalia dealbata', 'marginal', 0, 'shallow water', 'sword', '#7b4fb0', 'Tall and striking; not fully hardy.'],
    ['hardy-lily', 'Hardy water lily', 'Nymphaea hybrids', 'lily', 0, '40 to 80 cm', 'pad', '#f4a6c3', 'Colour and shade on the water. Plant in its pot, plunged into the gravel.'],
    ['white-lily', 'Hardy water lily, white', 'Nymphaea hybrids', 'lily', 0, '40 to 80 cm', 'pad', '#fffdf6', 'White flowers all summer. Plant in its pot, plunged into the gravel.'],
    ['miniature-lily', 'Miniature water lily', 'Nymphaea ‘Pygmaea Helvola’', 'lily', 0, 'shallow end of the lily zone', 'pad', '#f6e27a', 'Small leaves and pale yellow flowers; for smaller pools.'],
    ['yellow-lily', 'Yellow water-lily', 'Nuphar lutea', 'lily', 1, 'lily zone', 'pad', '#f2c230', 'Large leaves, round yellow flowers. Large pools only.'],
    ['water-hawthorn', 'Water hawthorn', 'Aponogeton distachyos', 'lily', 0, 'lily zone', 'pad', '#fffdf6', 'Scented white flowers; often green in winter.'],
    ['hornwort', 'Hornwort', 'Ceratophyllum demersum', 'oxygenator', 1, 'lily zone and deeper', 'sub', null, 'Competes with algae for nutrients; trim in summer.'],
    ['spiked-milfoil', 'Spiked water-milfoil', 'Myriophyllum spicatum', 'oxygenator', 1, 'lily zone and deeper', 'sub', null, 'Often stays through winter, giving year-round cover.'],
    ['whorled-milfoil', 'Whorled water-milfoil', 'Myriophyllum verticillatum', 'oxygenator', 1, 'lily zone and deeper', 'sub', null, 'Native oxygenator; tiny yellowish summer flowers.'],
    ['starwort', 'Common water-starwort', 'Callitriche stagnalis', 'oxygenator', 1, 'shallow to lily zone', 'sub', null, 'Fine oxygenator for sun or part shade.'],
    ['water-violet', 'Water-violet', 'Hottonia palustris', 'oxygenator', 1, 'clear shallow water', 'sub', '#c7a6e8', 'Lilac flowers above the water in spring; full sun.'],
    ['water-crowfoot', 'Common water-crowfoot', 'Ranunculus aquatilis', 'oxygenator', 1, 'shallow water', 'float', '#fffdf6', 'White flowers at the surface in summer.'],
    ['curled-pondweed', 'Curled pondweed', 'Potamogeton crispus', 'oxygenator', 1, 'lily zone and deeper', 'sub', null, 'Native oxygenator with wavy leaves.'],
    ['frogbit', 'Frogbit', 'Hydrocharis morsus-ranae', 'floating', 1, 'surface', 'float', '#fffdf6', 'Small round leaves, white flowers. Keep floating cover to a quarter of the planted water.'],
    ['water-soldier', 'Water soldier', 'Stratiotes aloides', 'floating', 1, 'surface', 'rosette', null, 'Rises in summer and sinks in winter.'],
    ['bogbean', 'Bogbean', 'Menyanthes trifoliata', 'floating', 1, 'edge, floating mats', 'clump', '#fbfaf2', 'White starry flowers; needs trimming. Large pools only.'],
    ['meadowsweet', 'Meadowsweet', 'Filipendula ulmaria', 'bog', 1, 'moist ground', 'spike', '#f6efd2', 'Creamy scented flowers in summer.'],
    ['hemp-agrimony', 'Hemp agrimony', 'Eupatorium cannabinum', 'bog', 1, 'moist ground', 'spike', '#e6a3c2', 'Pink flower heads; a butterfly magnet.'],
    ['ragged-robin', 'Ragged-robin', 'Lychnis flos-cuculi', 'bog', 1, 'moist ground', 'clump', '#e98ab4', 'Starry pink flowers in late spring.'],
    ['water-avens', 'Water avens', 'Geum rivale', 'bog', 1, 'moist ground', 'clump', '#d98c7a', 'Nodding dusky pink flowers.'],
    ['willow-loosestrife', 'Willow-leaved loosestrife', 'Lysimachia ephemerum', 'bog', 0, 'moist ground', 'spike', '#fbfaf2', 'Slender white spikes; grey leaves.'],
    ['astilbe', 'Astilbe ‘Fanal’', 'Astilbe × arendsii ‘Fanal’', 'bog', 0, 'moist ground', 'spike', '#c0304a', 'Deep red plumes in summer.'],
    ['hosta', 'Hosta ‘Halcyon’', 'Hosta (Tardiana Group) ‘Halcyon’', 'bog', 0, 'moist, part shade', 'clump', '#b7a6d8', 'Blue-grey leaves.'],
    ['lobelia', 'Lobelia ‘Queen Victoria’', 'Lobelia cardinalis ‘Queen Victoria’', 'bog', 0, 'reliably wet ground', 'spike', '#d8263a', 'Scarlet flowers, dark leaves.']
  ].map(function(p){ return Object.freeze({ id: p[0], name: p[1], latin: p[2], zone: p[3], native: !!p[4], depth: p[5], habit: p[6], flower: p[7], note: p[8] }); });
  var NATURAL_AVOID = Object.freeze([
    ['Floating pennywort', 'Hydrocotyle ranunculoides', 'Banned from sale in England since 2014; smothers water.'],
    ['Parrot’s feather', 'Myriophyllum aquaticum', 'Banned from sale in England since 2014.'],
    ['New Zealand pygmyweed', 'Crassula helmsii', 'Banned from sale in England since 2014.'],
    ['Water fern', 'Azolla filiculoides', 'Banned from sale in England since 2014.'],
    ['Water primrose', 'Ludwigia grandiflora', 'Banned from sale in England since 2014.'],
    ['Broadleaf watermilfoil', 'Myriophyllum heterophyllum', 'Invasive non-native.'],
    ['American skunk-cabbage', 'Lysichiton americanus', 'Invasive non-native.'],
    ['Reed mace (bulrush)', 'Typha', 'Too vigorous: takes over and its shoots can pierce a liner.'],
    ['Norfolk reed', 'Phragmites australis', 'Too vigorous: takes over and its shoots can pierce a liner.'],
    ['Lake bulrush', 'Schoenoplectus lacustris', 'Too tall and vigorous for a swimming pool.'],
    ['Reed canary grass', 'Phalaris arundinacea', 'Too vigorous; makes a lot of debris quickly.'],
    ['Reed sweet-grass', 'Glyceria maxima', 'Too vigorous; makes a lot of debris quickly.'],
    ['Duckweed', 'Lemna', 'Spreads over the whole surface.'],
    ['Canadian pondweed', 'Elodea canadensis', 'Can become invasive.'],
    ['Water hyacinth', 'Eichhornia crassipes', 'Not winter-hardy in the UK.']
  ].map(function(a){ return Object.freeze({ name: a[0], latin: a[1], why: a[2] }); }));
  // Design figures from the Devon Pond Plants helpsheet, shown in Quote Studio beside the zones.
  var NATURAL_GUIDE = Object.freeze({ marginalMin: 25, marginalIdeal: [25, 40], lilyMin: 10, lilyIdeal: [10, 25], swim: [35, 65], swimDepth: [1, 2], lapDepth: 1.8,
    density: Object.freeze({ marginal: 5, lily: 1, oxygenator: 5, floating: 2, bog: 5 }), gravel: '10 to 20 mm gravel, at least 15 cm deep (or 5 cm over 15 cm of subsoil)', liner: '1 mm EPDM liner with underlay above and below', entry: 'Leave a ramp or entry strip so swimmers do not wade through the planting.' });
  var PLANT_BY = {}; NATURAL_PLANTS.forEach(function(p){ PLANT_BY[p.id] = p; });
  function natOf(layout){
    if (!layout || layout.kind !== 'natural') return null;
    var n = layout.natural && typeof layout.natural === 'object' ? layout.natural : {};
    var side = ['left', 'right', 'top', 'bottom', 'around'].indexOf(n.side) >= 0 ? n.side : 'left';
    var planted = clampN(n.planted, 10, 70, 30), lily = clampN(n.lily, 0, 50, 15);
    if (planted + lily > 80) lily = Math.max(0, 80 - planted);
    var plants = (Array.isArray(n.plants) ? n.plants : []).map(function(x){ return x && PLANT_BY[String(x.id || '')] ? { id: x.id, qty: Number(x.qty) > 0 ? Math.min(9999, Math.round(Number(x.qty))) : null } : null; }).filter(Boolean).slice(0, 60);
    return { side: side, planted: planted, lily: lily, plants: plants };
  }
  // One plant painted from above, round (0,0), about 40 units across.
  function plantArt(p, k){
    var leaf = p.id === 'golden-sedge' || p.id === 'sweet-flag' ? '#b9b54a' : p.id === 'hosta' ? '#7d9fa6' : p.id === 'water-mint' ? '#4f8a52' : '#5e9a52', f = p.flower, c = '', i = '', a, j;
    k = k || 0;
    if (p.habit === 'sword') { for (j = 0; j < 9; j++) { a = (j / 9) * Math.PI * 2 + k; c += cS('M0 0 L' + n1(Math.cos(a) * 18) + ' ' + n1(Math.sin(a) * 18), leaf, 2.6, .8); } if (f) for (j = 0; j < 3; j++) { a = (j / 3) * Math.PI * 2 + k + .5; c += cC(n1(Math.cos(a) * 12), n1(Math.sin(a) * 12), 3.4, f, .95); } }
    else if (p.habit === 'clump') { for (j = 0; j < 6; j++) { a = (j / 6) * Math.PI * 2 + k; c += cC(n1(Math.cos(a) * 9), n1(Math.sin(a) * 9), 8, leaf, .55); } c += cC(0, 0, 7, leaf, .6); if (f) for (j = 0; j < 5; j++) { a = (j / 5) * Math.PI * 2 + k + .3; c += cC(n1(Math.cos(a) * 7), n1(Math.sin(a) * 7), 2.8, f, .95); } i = iC(0, 0, 15); }
    else if (p.habit === 'spike') { for (j = 0; j < 7; j++) { a = (j / 7) * Math.PI * 2 + k; c += cS('M0 0 L' + n1(Math.cos(a) * 15) + ' ' + n1(Math.sin(a) * 15), leaf, 3, .7); } for (j = 0; j < 9; j++) c += cC(n1(-6 + (j % 3) * 6), n1(-8 + Math.floor(j / 3) * 8), 2.6, f || '#f6efd2', .95); }
    else if (p.habit === 'pad') { c = '<path d="M0 0 L16 -4 A16.5 16.5 0 1 1 15 7 Z" fill="#5f9b4f"' + op(.75) + ' transform="rotate(' + Math.round(k * 57) + ')"/>' + '<circle cx="-22" cy="10" r="9" fill="#6aa457"' + op(.6) + '/>'; for (j = 0; j < 8; j++) { a = j / 8 * Math.PI * 2; c += '<ellipse cx="' + n1(Math.cos(a) * 5) + '" cy="' + n1(Math.sin(a) * 5) + '" rx="5" ry="2.4" transform="rotate(' + Math.round(a * 57) + ' ' + n1(Math.cos(a) * 5) + ' ' + n1(Math.sin(a) * 5) + ')" fill="' + (f || '#fffdf6') + '"' + op(.95) + '/>'; } c += cC(0, 0, 2.6, '#f2c230', .95); i = '<path d="M0 0 L16 -4 A16.5 16.5 0 1 1 15 7 Z"' + IK + ' transform="rotate(' + Math.round(k * 57) + ')"/>'; }
    else if (p.habit === 'float') { [[-8, -5], [6, -7], [1, 7], [12, 5]].forEach(function(o){ c += cC(o[0], o[1], 5.5, '#6aa457', .7); }); if (f) c += cC(1, 0, 2.6, f, .95) + cC(1, 0, 1, '#f2c230', .95); }
    else if (p.habit === 'rosette') { for (j = 0; j < 10; j++) { a = j / 10 * Math.PI * 2 + k; c += cS('M0 0 L' + n1(Math.cos(a) * 13) + ' ' + n1(Math.sin(a) * 13), '#4f8a52', 3, .75); } }
    else { for (j = 0; j < 4; j++) { var ox = -12 + j * 8; c += cS('M' + ox + ' 14 q-4 -7 0 -14 q4 -7 0 -14', '#3f7d55', 1.8, .5); } if (f) c += cC(0, -14, 3, f, .9) + cC(6, -12, 2.4, f, .9); }
    return { c: c, i: i };
  }
  function plantPicture(id, o){
    var p = PLANT_BY[id]; if (!p) return '';
    var sz = (o && o.size) || 40, bg = p.zone === 'bog' ? cR(-24, -24, 48, 48, '#d9e6c0', .9) : p.zone === 'marginal' ? cR(-24, -24, 48, 48, '#d6cf9f', .75) + cR(-24, -24, 48, 48, '#9cc7b6', .35) : cR(-24, -24, 48, 48, '#9cc7b6', .7);
    var a = plantArt(p, .4);
    return '<svg class="pc-plant-picture" viewBox="-24 -24 48 48" width="' + sz + '" height="' + sz + '" aria-hidden="true" focusable="false">' + bg + a.c + a.i + '</svg>';
  }

  function draw(opts){
    opts = opts || {};
    var layout = opts.layout || {}, seed = hash((opts.seed || '') + '|' + (layout.shape || '')), r = rng(seed);
    var L = num(layout.length, 10), Wd = num(layout.width, 4), shallow = num(layout.shallowDepth, 1.1), deep = num(layout.deepDepth, 1.8);
    var info = interpret(opts.choices), P = info.picked, fin = FINISH_BY[String(layout.finish || '')] || null, nat = natOf(layout), sur = surroundOf(layout), hop = hopperOf(layout), indoor = String(layout.setting || '') === 'indoor' && !nat, pavChosen = !!(sur && sur.paving);
    // An indoor pool sits in a pool hall: anti-slip porcelain floor tiles unless another floor is chosen.
    if (indoor && !pavChosen) sur = { coping: sur && sur.coping, paving: surroundOf({ surround: { paving: { type: 'porcelain', colour: 'lightgrey', pattern: 'grid' } } }).paving };
    var lifeOn = !!(opts.life && root.PoolShedPoolLife), lifeScene = lifeOn ? root.PoolShedPoolLife.scene(layout) : null, lifeHooks = [], lifeAvoid = [], natLilies = [], natBog = null, lightsDefault = [];
    if (nat && !fin) fin = FINISH_BY['liner-epdm']; // a natural pool is lined in black EPDM unless another finish is chosen
    if (fin) info.finish = fin.family;
    var wat = fin ? fin.water : WC.water[info.finish], pattern = fin ? fin.pattern : info.finish === 'mosaic' ? 'mosaic' : info.finish === 'quartz' ? 'quartz' : 'plain';
    var pick = function(g){ return P[g]; };
    var site = siteOf(layout, L, Wd), sc = 0, G = null;
    var aspect = Math.max(1.25, Math.min(3.4, L / Wd)), pw = 560, ph = pw / aspect; if (ph > 300) { ph = 300; pw = ph * aspect; }
    var cx = 600, cy = 380, x0 = cx - pw / 2, y0 = cy - ph / 2, x1 = x0 + pw, y1 = y0 + ph, copW = 17;
    if (site) {
      // Drawn to scale: the garden fills the sheet and everything sits where it really is.
      sc = Math.min(1100 / site.w, 720 / site.d, 90);
      G = { x0: 100, y0: 100, x1: 100 + site.w * sc, y1: 100 + site.d * sc };
      pw = L * sc; ph = Wd * sc; x0 = G.x0 + site.px * sc; y0 = G.y0 + site.py * sc; x1 = x0 + pw; y1 = y0 + ph; cx = x0 + pw / 2; cy = y0 + ph / 2;
      copW = Math.max(9, Math.min(20, .32 * sc));
    }
    var unit = unitOutline(layout), outline = unit.map(function(p){ return [x0 + p[0] * pw, y0 + p[1] * ph]; });
    var samples = densify(outline, true, 8), orient = signedArea(outline) > 0 ? 1 : -1;
    function normalAt(i){ var a = samples[(i - 1 + samples.length) % samples.length], b = samples[(i + 1) % samples.length], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [orient * dy / d, -orient * dx / d]; }
    function nearest(tx, ty){ var best = 0, bd = Infinity; samples.forEach(function(p, i){ var d = (p[0] - tx) * (p[0] - tx) + (p[1] - ty) * (p[1] - ty); if (d < bd) { bd = d; best = i; } }); return best; }
    function inward(i, d){ var p = samples[i], n = normalAt(i); return [p[0] - n[0] * d, p[1] - n[1] * d]; }
    function outward(i, d){ var p = samples[i], n = normalAt(i); return [p[0] + n[0] * d, p[1] + n[1] * d]; }
    var shapePath = smooth(densify(outline, true, 36), true);
    var needPlant = !!(pick('filter') || pick('heat') || pick('auto') || pick('plant'));
    var tx0 = x0 - copW - 125, tx1 = x1 + copW + 92, ty0 = y0 - copW - 78, ty1 = y1 + copW + 96;
    var yardW = needPlant ? 160 : 0, band = 84;
    var vx = tx0 - band, vy = ty0 - band, vr = tx1 + yardW + band - (needPlant ? 26 : 0), vb = ty1 + band + 92;
    var artB = ty1 + band - 6, vw, vh, uid = 'pcSk' + (hash(seed + '|' + (fin ? fin.id : info.finish)) % 100000); // differs per finish, so two paintings on one page keep their own water
    var yard = needPlant ? { x: tx1 + 8, y: ty0 + 4, w: yardW - 22, h: Math.min(ty1 - ty0 - 8, 96 + (pick('heat') ? 88 : 0) + (pick('auto') ? 74 : 0) + 22) } : null;
    var room = yard ? { x: yard.x + 10, y: yard.y + 10, w: yard.w - 20, h: 78 } : null, eqUp = false, items = [];
    if (site) {
      var sur = site.surround * sc, HB = 2.6 * sc;
      tx0 = Math.max(G.x0, x0 - copW - sur); tx1 = Math.min(G.x1, x1 + copW + sur); ty0 = Math.max(G.y0, y0 - copW - sur); ty1 = Math.min(G.y1, y1 + copW + sur);
      var bnd = site.boundary;
      vx = G.x0 - 46 - (bnd.left === 'house' ? HB : 0); vr = G.x1 + 46 + (bnd.right === 'house' ? HB : 0);
      vy = G.y0 - 46 - (bnd.top === 'house' ? HB : 0); vb = G.y1 + 46 + (bnd.bottom === 'house' ? HB : 0) + 118; artB = vb - 106;
      items = site.items.map(function(it){ return { it: it, X: G.x0 + it.x * sc, Y: G.y0 + it.y * sc, W: it.w * sc, H: it.h * sc }; });
      // The plant room goes where it was placed; its kit stands on a gravel pad below it, or above it if the boundary is close.
      var pr = items.filter(function(o){ return o.it.type === 'plantroom'; })[0];
      if (pr || needPlant) {
        room = pr ? { x: pr.X, y: pr.Y, w: Math.max(40, pr.W), h: Math.max(30, pr.H) } : { x: G.x1 - 150, y: G.y0 + 20, w: 120, h: 70 };
        var kit = (pick('heat') ? 86 : 0) + (pick('auto') ? 74 : 0);
        eqUp = kit && room.y + room.h + 26 + kit > G.y1 && room.y - kit - 10 > G.y0;
        var kx0 = Math.min(room.x, room.x + room.w - 96), kx1 = Math.max(room.x + room.w, room.x + 96);
        yard = { x: kx0 - 10, y: eqUp ? room.y - kit - 14 : room.y - 10, w: kx1 - kx0 + 20, h: room.h + 20 + (kit ? kit + 6 : 0) };
      } else yard = null;
    }
    vw = vr - vx; vh = vb - vy;
    var colour = [], inkL = [], over = [], legend = [], marks = [], inPoolC = [];
    var defs = [];

    defs.push('<filter id="' + uid + 'Wc" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="3" seed="' + (seed % 89) + '" result="warp"/><feDisplacementMap in="SourceGraphic" in2="warp" scale="11" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="2" result="b"/><feComposite in="d" in2="b" operator="arithmetic" k1="0" k2="1.55" k3="-.55" k4="0" result="edge"/><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="2" seed="' + (seed % 53) + '" result="g"/><feColorMatrix in="g" type="matrix" values=".2 0 0 0 .84  .2 0 0 0 .84  .2 0 0 0 .82  0 0 0 0 1" result="gr"/><feBlend in="edge" in2="gr" mode="multiply" result="m"/><feComposite in="m" in2="d" operator="in"/></filter>');
    defs.push('<filter id="' + uid + 'Paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="' + (seed % 97) + '" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .42  0 0 0 0 .37  0 0 0 0 .3  0 0 0 .07 0"/></filter>');
    defs.push('<filter id="' + uid + 'Mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004" numOctaves="2" seed="' + (seed % 71) + '" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .78  0 0 0 0 .68  0 0 0 0 .5  0 0 0 .16 0"/></filter>');
    defs.push('<filter id="' + uid + 'Vig" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="2" seed="' + (seed % 61) + '" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="40" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="9"/></filter>');
    defs.push('<linearGradient id="' + uid + 'Water" x1="0" x2="1" y1=".15" y2=".85"><stop offset="0" stop-color="' + wat[0] + '"/><stop offset="1" stop-color="' + wat[1] + '"/></linearGradient>');
    defs.push('<clipPath id="' + uid + 'Pool"><path d="' + shapePath + '"/></clipPath>');
    defs.push('<radialGradient id="' + uid + 'Glow"><stop offset="0" stop-color="#fff4c6" stop-opacity=".9"/><stop offset="1" stop-color="#fff4c6" stop-opacity="0"/></radialGradient>');
    ['#e889c4', '#8fe0f0', '#bba2ee', '#f3cf7c'].forEach(function(c, i){ defs.push('<radialGradient id="' + uid + 'Hue' + i + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".9"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>'); });
    var vigPts = site ? densify([[vx + 14, vy + 12], [vr - 14, vy + 12], [vr - 14, artB + 30], [vx + 14, artB + 30]], true, 60) : densify([[vx + 46, vy + 40], [vr - 46, vy + 40], [vr - 46, artB - 12], [vx + 46, artB - 12]], true, 60);
    defs.push('<mask id="' + uid + 'Fade" maskUnits="userSpaceOnUse" x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '"><path d="' + smooth(wobble(vigPts, 16, r), true) + '" fill="#ffffff" filter="url(#' + uid + 'Vig)"/></mask>');

    // Washes: lawn, terrace, coping, water
    var lawnBox = site ? [G.x0, G.y0, G.x1, G.y1] : [vx + 20, vy + 16, vr - 20, artB];
    colour.push('<path d="' + smooth(wobble(densify([[lawnBox[0], lawnBox[1]], [lawnBox[2], lawnBox[1]], [lawnBox[2], lawnBox[3]], [lawnBox[0], lawnBox[3]]], true, 70), site ? 4 : 18, r), true) + '" fill="' + WC.lawn[0] + '"' + op(.72) + '/>');
    for (var lg = 0; lg < 9; lg++) colour.push('<path d="' + blob(lawnBox[0] + r() * (lawnBox[2] - lawnBox[0]), lawnBox[1] + r() * (lawnBox[3] - lawnBox[1]), Math.min(90 + r() * 120, (lawnBox[2] - lawnBox[0]) / 3), Math.min(60 + r() * 90, (lawnBox[3] - lawnBox[1]) / 3), r, .25) + '" fill="' + WC.lawn[1 + (lg % 2)] + '"' + op(.25) + '/>');
    if (site) siteGround();
    var terr = densify([[tx0, ty0], [tx1, ty0], [tx1, ty1], [tx0, ty1]], true, 40);
    var ppmS = site ? sc : pw / L;
    if (sur && sur.paving) {
      // The chosen paving, laid at its real size; its joints are kept off the pool and coping.
      var pl = pavingLayer(sur.paving, ppmS, [tx0, ty0, tx1, ty1], r, uid), terrD = smooth(wobble(terr, 3, r), true);
      defs.push(pl.defs, '<clipPath id="' + uid + 'Terr"><path d="' + terrD + '"/></clipPath>', '<mask id="' + uid + 'PaveM" maskUnits="userSpaceOnUse" x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '"><path d="' + terrD + '" fill="#ffffff"/><path d="' + shapePath + '" fill="#000000" stroke="#000000" stroke-width="' + n1(copW * 2 + 2) + '" stroke-linejoin="round"/></mask>');
      colour.push('<g clip-path="url(#' + uid + 'Terr)">' + pl.colour + '</g>');
      inkL.push('<g class="pc-sketch-paving" mask="url(#' + uid + 'PaveM)">' + pl.joints + '</g>');
    } else {
    colour.push('<path d="' + smooth(wobble(terr, 3, r), true) + '" fill="' + WC.stone + '"' + op(.8) + '/>');
    var stones = [];
    if (info.coping === 'porcelain') { colour.push('<path d="' + smooth(wobble(terr, 3, r), true) + '" fill="' + WC.porcelain + '"' + op(.7) + '/>'); for (var gx = tx0; gx < tx1 - 4; gx += 58) for (var gy = ty0; gy < ty1 - 4; gy += 58) stones.push([gx, gy, Math.min(58, tx1 - gx), Math.min(58, ty1 - gy)]); }
    else (function split(x, y, w, h, depth){ if ((w < 80 && h < 80 && (w * h < 3200 || r() < .45)) || depth > 9 || w < 26 || h < 26) { stones.push([x, y, w, h]); return; } if (w >= h) { var sw = w * (.3 + r() * .4); split(x, y, sw, h, depth + 1); split(x + sw, y, w - sw, h, depth + 1); } else { var sh = h * (.3 + r() * .4); split(x, y, w, sh, depth + 1); split(x, y + sh, w, h - sh, depth + 1); } })(tx0, ty0, tx1 - tx0, ty1 - ty0, 0);
    stones.forEach(function(st){ if (r() < .32) colour.push('<rect x="' + n1(st[0] + 2) + '" y="' + n1(st[1] + 2) + '" width="' + n1(st[2] - 4) + '" height="' + n1(st[3] - 4) + '" fill="' + (info.coping === 'porcelain' ? '#d9d3c8' : WC.stoneGlaze) + '"' + op(.22 + r() * .2) + '/>'); if (!(st[0] + st[2] > x0 - copW - 2 && st[0] < x1 + copW + 2 && st[1] + st[3] > y0 - copW - 2 && st[1] < y1 + copW + 2) && r() < (info.coping === 'porcelain' ? .75 : .5)) inkL.push(box(st[0] + 1, st[1] + 1, st[2] - 2, st[3] - 2, r, { width: .7, amt: .6, color: WC.ink, single: true }).replace('stroke-width="0.7"', 'stroke-width="0.7" stroke-opacity=".38"')); });
    }
    if (indoor) (function(){
      // The pool hall: solid walls on three sides, a glazed garden side with folding doors, sunlight through the panes,
      // glulam roof beams and downlights overhead (the roof lifted off, as in a plan).
      var tW = Math.max(9, .3 * ppmS), pane = Math.max(34, 1.2 * ppmS), wallC = '#cdbfa6', glass = '#cfe8f2';
      colour.push('<path d="M' + n1(tx0 - tW) + ' ' + n1(ty1) + 'V' + n1(ty0 - tW) + 'H' + n1(tx1 + tW) + 'V' + n1(ty1) + 'H' + n1(tx1) + 'V' + n1(ty0) + 'H' + n1(tx0) + 'V' + n1(ty1) + 'Z" fill="' + wallC + '"' + op(.95) + '/>');
      colour.push('<rect x="' + n1(tx0 - tW) + '" y="' + n1(ty1) + '" width="' + n1(tx1 - tx0 + 2 * tW) + '" height="' + n1(tW * .7) + '" fill="' + glass + '"' + op(.95) + '/><rect x="' + n1(tx0 - tW) + '" y="' + n1(ty1 + tW * .25) + '" width="' + n1(tx1 - tx0 + 2 * tW) + '" height="1.6" fill="#ffffff"' + op(.9) + '/>');
      var sun = '', mull = '', dA = tx0 + (tx1 - tx0) * .38, dB = tx0 + (tx1 - tx0) * .62;
      for (var gx = tx0; gx < tx1 - 4; gx += pane) {
        var gw = Math.min(pane, tx1 - gx), dep = Math.min(ty1 - ty0 - 10, 2.8 * ppmS), sh = 1.1 * ppmS;
        sun += '<path d="M' + n1(gx + 3) + ' ' + n1(ty1) + 'L' + n1(gx + gw - 3) + ' ' + n1(ty1) + 'L' + n1(gx + gw - 3 - sh) + ' ' + n1(ty1 - dep) + 'L' + n1(gx + 3 - sh) + ' ' + n1(ty1 - dep) + 'Z" fill="#ffeaa6"' + op(.5) + '/>';
        if (gx > tx0) mull += 'M' + n1(gx) + ' ' + n1(ty1) + 'v' + n1(tW * .55);
      }
      colour.push('<g clip-path="url(#' + uid + 'Hall)">' + sun + '</g>');
      defs.push('<clipPath id="' + uid + 'Hall"><rect x="' + n1(tx0) + '" y="' + n1(ty0) + '" width="' + n1(tx1 - tx0) + '" height="' + n1(ty1 - ty0) + '"/></clipPath>');
      inkL.push(box(tx0 - tW, ty0 - tW, tx1 - tx0 + 2 * tW, ty1 - ty0 + tW, r, { width: 1.3, amt: .5, color: WC.ink, single: true }) + box(tx0, ty0, tx1 - tx0, ty1 - ty0, r, { width: 1, amt: .4, color: WC.ink, single: true }));
      inkL.push('<path d="' + mull + '" stroke="' + WC.ink + '" stroke-opacity=".6" stroke-width="1"/>');
      // folding doors stand open onto the garden
      var fold = '', fw = (dB - dA) / 6;
      for (var f = 0; f < 6; f++) fold += (f ? 'L' : 'M') + n1(dA + f * fw) + ' ' + n1(ty1 + tW * .55 + (f % 2 ? 12 : 2));
      fold += 'L' + n1(dB) + ' ' + n1(ty1 + tW * .55 + 2);
      colour.push('<rect x="' + n1(dA) + '" y="' + n1(ty1 - 1) + '" width="' + n1(dB - dA) + '" height="' + n1(tW * .55 + 2) + '" fill="' + (sur.paving ? sur.paving.hex : WC.stone) + '"/>');
      inkL.push('<path d="' + fold + '" stroke="' + WC.ink + '" stroke-width="1.1" fill="none" stroke-opacity=".75"/>');
      // roof beams and downlights
      var bs = Math.max(70, 2.4 * ppmS), beams = '', downs = '';
      for (var bx = tx0 + bs * .6; bx < tx1 - 10; bx += bs) { beams += '<rect x="' + n1(bx - 3) + '" y="' + n1(ty0) + '" width="6" height="' + n1(ty1 - ty0) + '" fill="#9a6a3c"/>'; for (var by = ty0 + bs * .5; by < ty1 - 10; by += bs) if (!(bx + bs / 2 > x0 - copW - 6 && bx + bs / 2 < x1 + copW + 6 && by > y0 - copW - 6 && by < y1 + copW + 6)) downs += '<circle cx="' + n1(bx + bs / 2) + '" cy="' + n1(by) + '" r="3.2" fill="#fffaf0" stroke="' + WC.ink + '" stroke-opacity=".5" stroke-width=".8"/>'; }
      inkL.push('<g class="pc-sketch-hall-roof" fill-opacity=".09">' + beams + '</g><g class="pc-sketch-hall-lights">' + downs + '</g>');
    })();
    if (yard) { colour.push('<rect x="' + n1(yard.x) + '" y="' + n1(yard.y) + '" width="' + n1(yard.w) + '" height="' + n1(yard.h) + '" rx="8" fill="#cfc7b8"' + op(.6) + '/>'); for (var gv = 0; gv < 70; gv++) colour.push('<circle cx="' + n1(yard.x + 4 + r() * (yard.w - 8)) + '" cy="' + n1(yard.y + 4 + r() * (yard.h - 8)) + '" r="' + n1(.8 + r() * 1.4) + '" fill="#8f8677"' + op(.35) + '/>'); inkL.push(box(yard.x, yard.y, yard.w, yard.h, r, { width: .9, amt: .8, color: WC.ink, single: true })); }
    // coping band and its shadow into the water
    colour.push('<path d="' + shapePath + '" fill="none" stroke="' + (sur && sur.coping ? sur.coping.hex : WC.coping) + '" stroke-width="' + (copW * 2) + '" stroke-linejoin="round"/>');
    colour.push('<path d="' + shapePath + '" fill="url(#' + uid + 'Water)"' + op(.92) + '/>');
    var groundEnd = colour.length;
    inPoolC.push('<path d="' + shapePath + '" transform="translate(-7 -8)" fill="none" stroke="' + wat[1] + '" stroke-opacity=".35" stroke-width="30"/>');
    inPoolC.push('<path d="' + shapePath + '" fill="none" stroke="' + WC.shadow + '" stroke-opacity=".3" stroke-width="16" transform="translate(5 6)"/>');
    for (var bl = 0; bl < 5; bl++) inPoolC.push('<path d="' + blob(x0 + pw * (.12 + r() * .6), y0 + ph * (.15 + r() * .5), 22 + r() * 34, 12 + r() * 18, r, .3) + '" fill="#ffffff"' + op(.2 + r() * .14) + '/>');
    for (var k = 0; k < 14; k++) { var ry = y0 + ph * (.12 + r() * .76), rx = x0 + pw * (.06 + r() * .7), len = pw * (.06 + r() * .14); inPoolC.push('<path d="M' + n1(rx) + ' ' + n1(ry) + ' q' + n1(len * .25) + ' -6 ' + n1(len * .5) + ' 0 t' + n1(len * .5) + ' 0" stroke="#fffdf6" stroke-width="' + n1(1.6 + r() * 2.2) + '" stroke-opacity="' + n1(.5 + r() * .35) + '" fill="none" stroke-linecap="round"/>'); }
    if (pattern === 'mosaic' || pattern === 'tile') { var tg = pattern === 'tile' ? Math.max(12, .6 * (site ? sc : pw / L)) : 12, tp = ''; for (var mx = x0 + tg; mx < x1; mx += tg) tp += 'M' + n1(mx) + ' ' + n1(y0) + 'V' + n1(y1); if (pattern === 'tile') for (var my = y0 + tg; my < y1; my += tg) tp += 'M' + n1(x0) + ' ' + n1(my) + 'H' + n1(x1); inPoolC.push('<path d="' + tp + '" stroke="#ffffff" stroke-opacity="' + (pattern === 'tile' ? '.16' : '.1') + '" stroke-width="1"/>'); }
    if (pattern === 'print') inPoolC.push('<path d="' + shapePath + '" fill="none" stroke="#ffffff" stroke-opacity=".32" stroke-width="10" stroke-dasharray="4 3"/>');
    if (pattern === 'stone') for (var st2 = 0; st2 < 26; st2++) inPoolC.push('<rect x="' + n1(x0 + r() * pw) + '" y="' + n1(y0 + r() * ph) + '" width="' + n1(14 + r() * 26) + '" height="' + n1(10 + r() * 18) + '" rx="3" fill="#ffffff"' + op(.07 + r() * .06) + '/>');
    if (pattern === 'quartz') for (var qd = 0; qd < 90; qd++) inPoolC.push('<circle cx="' + n1(x0 + r() * pw) + '" cy="' + n1(y0 + r() * ph) + '" r="' + n1(.6 + r() * 1.1) + '" fill="#ffffff"' + op(.35) + '/>');
    if (hop) (function(){
      // The deep zone darkens towards the deep floor; each slope face takes its own wash, lit from the top left; fine ink
      // lines run from the floor's corners to the corners, as on the liner drawing.
      var hp = hopperPoints(hop, x0, y0, x1, y1), F = hp.floor, D = hp.deep, B = hp.brk, poly = function(pts, o){ return '<path d="M' + pts.map(function(p){ return n1(p[0]) + ' ' + n1(p[1]); }).join('L') + 'Z" fill="' + wat[1] + '"' + op(o) + '/>'; };
      var faces = [[D[0], D[1], F[1], F[0]], [D[0], F[0], F[3], B[0]], [D[1], B[1], F[2], F[1]], [F[3], F[2], B[1], B[0]]], lit = function(f){ var mx = (f[0][0] + f[1][0] + f[2][0] + f[3][0]) / 4 - (F[0][0] + F[2][0]) / 2, my = (f[0][1] + f[1][1] + f[2][1] + f[3][1]) / 4 - (F[0][1] + F[2][1]) / 2, d = Math.hypot(mx, my) || 1; return (mx + my) / d; };
      inPoolC.push('<g class="pc-sketch-hopper">' + faces.map(function(f, i){ return poly(f, i === 3 ? .1 : n1(.17 + lit(f) * .05)); }).join('') + poly(F, .34) + '</g>');
      var hl = function(a, b2){ return line(a[0], a[1], b2[0], b2[1], r, { width: .7, color: WC.ink, single: true, amt: .4 }); };
      inkL.push('<g class="pc-sketch-hopper-ink" clip-path="url(#' + uid + 'Pool)" stroke-opacity=".55">' + hl(F[0], F[1]) + hl(F[1], F[2]) + hl(F[2], F[3]) + hl(F[3], F[0]) + hl(F[0], D[0]) + hl(F[1], D[1]) + hl(F[2], B[1]) + hl(F[3], B[0]) + '<path d="M' + n1(B[0][0]) + ' ' + n1(B[0][1]) + 'L' + n1(B[1][0]) + ' ' + n1(B[1][1]) + '" stroke="' + WC.ink + '" stroke-width=".8" stroke-dasharray="5 6" stroke-opacity=".7" fill="none"/></g>');
    })();
    inkL.push(ink_(outline, true, 1.5), ink_(samples.map(function(p, i){ return outward(i, copW); }), true, 1));
    if (sur && sur.coping) (function(){
      // The chosen coping: joints at its real length, and its texture.
      var cd = sur.coping.def, step = Math.max(cd.texture === 'brick' ? 3.6 : 9, cd.joint * ppmS), acc = 0, jp = '', tex = '';
      for (var i = 1; i < samples.length; i++) { acc += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]); if (acc >= step) { acc = 0; var a = outward(i, 1), b = outward(i, copW); jp += 'M' + n1(a[0]) + ' ' + n1(a[1]) + 'L' + n1(b[0]) + ' ' + n1(b[1]); } }
      inkL.push('<path class="pc-sketch-coping-joints" d="' + jp + '" stroke="' + WC.ink + '" stroke-opacity="' + (cd.texture === 'brick' ? '.32' : '.5') + '" stroke-width="' + (cd.texture === 'brick' ? '.5' : '.75') + '" fill="none"/>');
      if (cd.texture === 'boards' || cd.texture === 'smooth') inkL.push('<path d="' + smooth(samples.map(function(p, i){ return outward(i, cd.texture === 'boards' ? copW / 2 : 2.4); }), true) + '" stroke="' + (cd.texture === 'boards' ? WC.ink : '#ffffff') + '" stroke-opacity="' + (cd.texture === 'boards' ? '.32' : '.55') + '" stroke-width="' + (cd.texture === 'boards' ? '.7' : '1.6') + '" fill="none"/>');
      var dot = cd.texture === 'speckle' ? 260 : cd.texture === 'pitted' ? 90 : cd.texture === 'riven' ? 70 : 0;
      for (var d = 0; d < dot; d++) { var q = outward(Math.floor(r() * samples.length), 2 + r() * (copW - 4)); tex += cd.texture === 'riven' ? '<ellipse cx="' + n1(q[0]) + '" cy="' + n1(q[1]) + '" rx="' + n1(2 + r() * 4) + '" ry="1.2" fill="' + mixHex(sur.coping.hex, '#2c2620', .25) + '"' + op(.3) + '/>' : '<circle cx="' + n1(q[0]) + '" cy="' + n1(q[1]) + '" r="' + n1(cd.texture === 'pitted' ? .9 + r() * .9 : .45 + r() * .6) + '" fill="' + (cd.texture === 'pitted' ? mixHex(sur.coping.hex, '#2c2620', .35) : r() < .5 ? '#ffffff' : '#2b2b2b') + '"' + op(cd.texture === 'pitted' ? .5 : .45) + '/>'; }
      if (tex) inkL.push('<g class="pc-sketch-coping-texture">' + tex + '</g>');
    })();
    else for (var ci = 0; ci < samples.length; ci += 6 + Math.floor(r() * 3)) { var ca = outward(ci, 1), cb = outward(ci, copW); if (r() < .7) inkL.push(line(ca[0], ca[1], cb[0], cb[1], r, { width: .7, amt: .4, color: WC.ink, single: true })); }
    function ink_(pts, closed, w){ return ink(pts, closed, r, { step: 14, amt: 1, width: w, color: WC.ink }); }

    function feature(key, col, inkSvg, anchor, label, pool){ var n = legend.length + 1; legend.push({ n: n, key: key, label: label }); marks.push({ n: n, x: anchor[0], y: anchor[1] }); (pool ? inPoolC : colour).push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + '">' + col + '</g>'); if (inkSvg) inkL.push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + '">' + inkSvg + '</g>'); }
    // Natural pool: a shallow planted gravel shelf, a lily zone and the open swim zone, with the chosen plants painted
    // where they grow, in drifts, the way they would be planted.
    var natZone = null, natPlantedAt = null;
    if (nat) (function(){
      var pp = site ? sc : pw / L, pA = Math.abs(signedArea(outline)), per = 0, areaM = pA / (pp * pp);
      for (var a = 0; a < outline.length; a++) { var A = outline[a], B = outline[(a + 1) % outline.length]; per += Math.hypot(B[0] - A[0], B[1] - A[1]); }
      var pf = nat.planted / 100, lf = nat.lily / 100, side = nat.side, ring = side === 'around';
      var wp = pf * pA / per, wl = lf * pA / per;
      function rect(f0, f1){ return side === 'left' ? [x0 + pw * f0, y0, pw * (f1 - f0), ph] : side === 'right' ? [x1 - pw * f1, y0, pw * (f1 - f0), ph] : side === 'top' ? [x0, y0 + ph * f0, pw, ph * (f1 - f0)] : [x0, y1 - ph * f1, pw, ph * (f1 - f0)]; }
      var RP = ring ? null : rect(0, pf), RL = ring ? null : rect(pf, pf + lf);
      function edgeDist(x, y){ var p = samples[nearest(x, y)]; return Math.hypot(p[0] - x, p[1] - y); }
      function zoneOf(x, y){ if (!inPool(x, y)) return ''; if (ring) { var d = edgeDist(x, y); return d < wp ? 'p' : d < wp + wl ? 'l' : 's'; } var inR = function(R){ return x >= R[0] && x <= R[0] + R[2] && y >= R[1] && y <= R[1] + R[3]; }; return inR(RP) ? 'p' : RL[2] > 0 && RL[3] > 0 && inR(RL) ? 'l' : 's'; }
      function fillZone(R, w, fill, o){ if (ring) inPoolC.push('<path d="' + shapePath + '" fill="none" stroke="' + fill + '" stroke-opacity="' + o + '" stroke-width="' + n1(w * 2) + '" stroke-linejoin="round"/>'); else inPoolC.push('<rect x="' + n1(R[0]) + '" y="' + n1(R[1]) + '" width="' + n1(R[2]) + '" height="' + n1(R[3]) + '" fill="' + fill + '"' + op(o) + '/>'); }
      natZone = zoneOf; natPlantedAt = function(px, py){ if (ring) return inward(nearest(px, py), wp / 2); return [Math.max(RP[0] + 8, Math.min(RP[0] + RP[2] - 8, px)), Math.max(RP[1] + 8, Math.min(RP[1] + RP[3] - 8, py))]; };
      if (lf > 0) fillZone(RL, wp + wl, '#3f7a6a', .2);
      fillZone(RP, wp, '#d4c48f', .78); fillZone(RP, wp, '#9cc7b6', .22);
      // gravel
      var gv = '';
      for (var g = 0; g < 260; g++) { var gx = x0 + r() * pw, gy = y0 + r() * ph; if (zoneOf(gx, gy) === 'p') gv += '<circle cx="' + n1(gx) + '" cy="' + n1(gy) + '" r="' + n1(.8 + r() * 1.6) + '" fill="' + (r() < .5 ? '#a8996c' : '#efe6c8') + '"' + op(.6) + '/>'; }
      inPoolC.push(gv);
      // the submerged wall between the planted water and the swim zone
      if (!ring) { var wx = side === 'left' ? x0 + pw * (pf + lf) : side === 'right' ? x1 - pw * (pf + lf) : 0, wy = side === 'top' ? y0 + ph * (pf + lf) : side === 'bottom' ? y1 - ph * (pf + lf) : 0;
        inkL.push('<g clip-path="url(#' + uid + 'Pool)">' + (side === 'left' || side === 'right' ? line(wx, y0, wx, y1, r, { width: 1, color: WC.ink, single: true, amt: .6 }) : line(x0, wy, x1, wy, r, { width: 1, color: WC.ink, single: true, amt: .6 })).replace('stroke-width="1"', 'stroke-width="1" stroke-dasharray="7 5" stroke-opacity=".7"') + '</g>'); }
      var chosen = nat.plants.map(function(x){ return PLANT_BY[x.id]; }), byZone = function(z, dflt){ var l = chosen.filter(function(p){ return p.zone === z; }); return l.length ? l : dflt.map(function(id){ return PLANT_BY[id]; }); };
      var marg = byZone('marginal', ['marsh-marigold', 'forget-me-not', 'water-mint', 'flowering-rush']), lil = byZone('lily', ['hardy-lily', 'white-lily']), oxy = byZone('oxygenator', ['hornwort']);
      var flo = chosen.filter(function(p){ return p.zone === 'floating'; }), bog = chosen.filter(function(p){ return p.zone === 'bog'; }), first = {};
      function paint(p, x, y, k, rot){ var art = plantArt(p, rot); var tr = ' transform="translate(' + n1(x) + ' ' + n1(y) + ') scale(' + (Math.round(k * 100) / 100) + ')"'; inPoolC.push('<g data-sketch-plant="' + esc(p.id) + '"' + tr + '>' + art.c + '</g>'); if (art.i) inkL.push('<g' + tr + '>' + art.i + '</g>'); (first[p.id] = first[p.id] || []).push([x, y]); }
      // marginals in drifts across the gravel shelf
      // Each drift (a patch of one plant) is sized so every chosen plant gets at least one.
      var sp = Math.max(17, .55 * pp), zA = ring ? wp * per : RP[2] * RP[3], drift = Math.max(sp * 1.6, Math.min(sp * 3.4, Math.sqrt(zA / (marg.length * 1.3)))), cells = {}, nextC = 0;
      for (var yy = y0 + sp / 2; yy < y1; yy += sp) for (var xx = x0 + sp / 2 + (Math.round((yy - y0) / sp) % 2) * sp / 2; xx < x1; xx += sp) {
        var jx = xx + (r() - .5) * sp * .5, jy = yy + (r() - .5) * sp * .5; if (zoneOf(jx, jy) !== 'p') continue;
        var ck = Math.floor((jx - x0) / drift) + ':' + Math.floor((jy - y0) / drift); if (cells[ck] == null) cells[ck] = nextC++ % marg.length; paint(marg[cells[ck]], jx, jy, sp / 30, r() * 6);
      }
      // lilies, oxygenators and floating plants in the deeper planted water
      var ls = Math.max(36, 1.25 * pp), li = 0;
      for (var y2 = y0 + ls / 2; y2 < y1; y2 += ls) for (var x2 = x0 + ls / 2; x2 < x1; x2 += ls) {
        var kx = x2 + (r() - .5) * ls * .6, ky = y2 + (r() - .5) * ls * .6, z = zoneOf(kx, ky);
        if (z === 'l' || (lf === 0 && z === 's' && r() < .12)) { var turn = li++ % 5; if (turn === 3 && oxy.length) paint(oxy[li % oxy.length], kx, ky, ls / 60, 0); else if (turn === 4 && flo.length) paint(flo[li % flo.length], kx, ky, ls / 66, r() * 6); else { paint(lil[li % lil.length], kx, ky, ls / 46, r() * 6); natLilies.push([Math.round(kx), Math.round(ky)]); } }
        else if (z === 's' && oxy.length && r() < .05) paint(oxy[li++ % oxy.length], kx, ky, ls / 64, 0);
      }
      // a moist planted edge beside the planted side, on the paving
      if (bog.length) { var bw = Math.max(26, .9 * pp), bi = 0, bs = Math.max(20, .6 * pp), bx0, by0, bx1, by1;
        if (side === 'left') { bx0 = x0 - copW - bw; bx1 = x0 - copW - 3; by0 = y0; by1 = y1; } else if (side === 'right') { bx0 = x1 + copW + 3; bx1 = x1 + copW + bw; by0 = y0; by1 = y1; } else if (side === 'bottom') { bx0 = x0; bx1 = x1; by0 = y1 + copW + 3; by1 = y1 + copW + bw; } else { bx0 = x0; bx1 = x1; by0 = y0 - copW - bw; by1 = y0 - copW - 3; }
        natBog = [bx0, by0, bx1, by1];
        colour.push('<rect x="' + n1(bx0) + '" y="' + n1(by0) + '" width="' + n1(bx1 - bx0) + '" height="' + n1(by1 - by0) + '" rx="10" fill="#6f8a55"' + op(.45) + '/>');
        for (var y3 = by0 + bs / 2; y3 < by1; y3 += bs) for (var x3 = bx0 + bs / 2; x3 < bx1; x3 += bs) { var p3 = bog[Math.abs(Math.floor(x3 / (bs * 3)) + Math.floor(y3 / (bs * 3))) % bog.length], art3 = plantArt(p3, r() * 6), tr3 = ' transform="translate(' + n1(x3 + (r() - .5) * 6) + ' ' + n1(y3 + (r() - .5) * 6) + ') scale(' + (Math.round(bs / 30 * 100) / 100) + ')"'; colour.push('<g data-sketch-plant="' + esc(p3.id) + '"' + tr3 + '>' + art3.c + '</g>'); (first[p3.id] = first[p3.id] || []).push([x3, y3]); }
      }
      // The key: the three zones with their areas, then every chosen plant
      var m2 = function(f){ return Math.max(0, Math.round(areaM * f * 10) / 10).toString().replace(/\.0$/, '') + ' m²'; };
      var cen = function(R, f){ if (!ring) return [R[0] + R[2] / 2, R[1] + R[3] / 2]; var q = inward(nearest(x0 + pw * .5, y0), f); return q; };
      feature('natural-planted', '', '', cen(RP, wp / 2), 'Planted zone, 0 to 10 cm of water over gravel · ' + m2(pf));
      if (lf > 0) feature('natural-lily', '', '', ring ? inward(nearest(x0 + pw * .5, y1), wp + wl / 2) : cen(RL), 'Lily zone, 40 to 80 cm · ' + m2(lf));
      feature('natural-swim', '', '', ring ? [cx, cy] : side === 'left' ? [x0 + pw * (pf + lf + (1 - pf - lf) / 2), cy] : side === 'right' ? [x0 + pw * (1 - pf - lf) / 2, cy] : side === 'top' ? [cx, y0 + ph * (pf + lf + (1 - pf - lf) / 2)] : [cx, y0 + ph * (1 - pf - lf) / 2], 'Swim zone, ' + metres(deep) + ' deep · ' + m2(1 - pf - lf));
      chosen.forEach(function(p){ var at = first[p.id]; if (at && at.length) feature('plant-' + p.id, '', '', at[Math.floor(at.length / 2)], p.name); }); // the marker sits on a plant in the middle of its drift
    })();

    // A component placed on the plan stands for the matching choice: it is drawn where it was put, with that choice's
    // number in the key, instead of in the default spot.
    var placedComps = (Array.isArray(layout.components) ? layout.components : []).filter(function(c){ return c && COMP_BY[String(c.type || '')]; }).slice(0, 40);
    var placedType = {}; placedComps.forEach(function(c){ placedType[c.type] = true; });
    var CHOICE_OF = { light: 'lights', steps: 'steps', swimjet: 'swim', jet: 'massage', alarm: 'alarm', cleaner: 'cleaner', waterfall: 'feature', deckjet: 'feature', ledge: 'ledge', bench: 'bench' };
    function ownerOf(g){
      if (!pick(g)) return null;
      if (g === 'cover') { var k = pick('cover').key; return k === 'cover-pit' ? (placedType.cover ? 'cover' : null) : (placedType.roller ? 'roller' : null); }
      for (var t in CHOICE_OF) if (CHOICE_OF[t] === g && placedType[t]) return t;
      return null;
    }
    var stepsW = 0, shSide = hop ? ({ right: 'left', left: 'right', top: 'bottom', bottom: 'top' })[hop.deepEnd] : 'left';
    if (pick('steps') && !ownerOf('steps')) {
      var s = pick('steps');
      if (s.key === 'steps-full' && shSide !== 'left') { stepsW = 54; var fs3 = '', fi3 = '', vert = shSide === 'right'; for (var q3 = 0; q3 < 3; q3++) { var e3 = shSide === 'right' ? x1 - (q3 + 1) * 18 : shSide === 'bottom' ? y1 - (q3 + 1) * 18 : y0 + q3 * 18, k3 = shSide === 'top' ? e3 + 18 : e3; fs3 += vert ? '<rect x="' + n1(e3) + '" y="' + n1(y0) + '" width="18" height="' + n1(ph) + '" fill="#fffdf6"' + op(.42 - q3 * .11) + '/>' : '<rect x="' + n1(x0) + '" y="' + n1(e3) + '" width="' + n1(pw) + '" height="18" fill="#fffdf6"' + op(.42 - q3 * .11) + '/>'; fi3 += vert ? line(k3, y0 + 2, k3, y1 - 2, r, { width: .9, color: WC.ink, single: true, amt: .5 }) : line(x0 + 2, k3, x1 - 2, k3, r, { width: .9, color: WC.ink, single: true, amt: .5 }); } var sa = shSide === 'right' ? [x1 - 27, cy] : shSide === 'bottom' ? [cx, y1 - 27] : [cx, y0 + 27], sw3 = shSide === 'right' ? [x1, cy] : shSide === 'bottom' ? [cx, y1] : [cx, y0]; feature(s.key, fs3, fi3, sa, s.label, true); lifeHooks.push({ t: 'steps', x: sw3[0], y: sw3[1] }); }
      else if (s.key === 'steps-full') { stepsW = 54; var fs = '', fi = ''; for (var q = 0; q < 3; q++) { fs += '<rect x="' + n1(x0 + q * 18) + '" y="' + n1(y0) + '" width="18" height="' + n1(ph) + '" fill="#fffdf6"' + op(.42 - q * .11) + '/>'; fi += line(x0 + q * 18 + 18, y0 + 2, x0 + q * 18 + 18, y1 - 2, r, { width: .9, color: WC.ink, single: true, amt: .5 }); } feature(s.key, fs, fi, [x0 + 27, cy], s.label, true); lifeHooks.push({ t: 'steps', x: x0, y: cy }); }
      else { var scn = shSide === 'right' ? [x1, y1] : shSide === 'top' ? [x0, y0] : [x0, y1], c = samples[nearest(scn[0], scn[1])], cs = '', cin = '', a0 = shSide === 'right' ? -Math.PI : shSide === 'top' ? 0 : -Math.PI / 2;
        // In a natural pool, swimmers get in from the swim zone, never through the planting: use the wall point nearest the shallow corner that opens onto swimming water.
        if (natZone) { var bestS = null; samples.forEach(function(p){ var dx = cx - p[0], dy = cy - p[1], dd = Math.sqrt(dx * dx + dy * dy) || 1; if (natZone(p[0] + dx / dd * 40, p[1] + dy / dd * 40) === 's') { var sc = Math.abs(p[0] - x0) + Math.abs(p[1] - y1); if (!bestS || sc < bestS[1]) bestS = [p, sc]; } }); if (bestS) c = bestS[0]; } for (var q2 = 3; q2 >= 1; q2--) { cs += '<circle cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" r="' + (24 * q2) + '" fill="#fffdf6"' + op(.26) + '/>'; cin += '<g clip-path="url(#' + uid + 'Pool)">' + ink(circlePts(c[0], c[1], 24 * q2, 24 * q2, a0, a0 + Math.PI / 2, 10), false, r, { step: 8, amt: .5, width: .9, color: WC.ink, single: true }) + '</g>'; } feature(s.key, cs, cin, [c[0] + (shSide === 'right' ? -40 : 40), c[1] + (shSide === 'top' ? 36 : -36)], s.label, true); lifeHooks.push({ t: 'steps', x: c[0], y: c[1] }); }
    }
    if (pick('ledge') && !ownerOf('ledge') && shSide !== 'left') { var lv = shSide === 'right', ld = (lv ? pw : ph) * .16, le = shSide === 'right' ? x1 - stepsW - ld : shSide === 'bottom' ? y1 - stepsW - ld : y0 + stepsW, lin = shSide === 'top' ? le + ld : le, lxy = lv ? [le + 10, y0 + ph * .2] : [x0 + pw * .2, le + Math.max(2, (ld - 30) / 2)]; feature('sun-ledge', lv ? '<rect x="' + n1(le) + '" y="' + n1(y0) + '" width="' + n1(ld) + '" height="' + n1(ph) + '" fill="#e4f6f9"' + op(.55) + '/>' : '<rect x="' + n1(x0) + '" y="' + n1(le) + '" width="' + n1(pw) + '" height="' + n1(ld) + '" fill="#e4f6f9"' + op(.55) + '/>', (lv ? line(lin, y0 + 2, lin, y1 - 2, r, { width: .9, color: WC.ink, single: true, amt: .5 }) : line(x0 + 2, lin, x1 - 2, lin, r, { width: .9, color: WC.ink, single: true, amt: .5 })) + wcLoungerInk(lxy[0], lxy[1], false, r), lv ? [le + ld * .5, y0 + ph * .64] : [x0 + pw * .64, le + ld * .5], pick('ledge').label, true); inPoolC.push(wcLounger(lxy[0], lxy[1], false, '#3f9fb0', r)); }
    else if (pick('ledge') && !ownerOf('ledge')) { var lw = pw * .16, lx = x0 + stepsW; feature('sun-ledge', '<rect x="' + n1(lx) + '" y="' + n1(y0) + '" width="' + n1(lw) + '" height="' + n1(ph) + '" fill="#e4f6f9"' + op(.55) + '/>', line(lx + lw, y0 + 2, lx + lw, y1 - 2, r, { width: .9, color: WC.ink, single: true, amt: .5 }) + wcLoungerInk(lx + 10, y0 + ph * .2, false, r), [lx + lw * .5, y0 + ph * .64], pick('ledge').label, true); inPoolC.push(wcLounger(lx + 10, y0 + ph * .2, false, '#3f9fb0', r)); }
    if (pick('bench') && !ownerOf('bench')) { var bi0 = nearest(x0 + pw * .55, y0), bi1 = nearest(x0 + pw * .85, y0), seg = []; for (var bi = Math.min(bi0, bi1); bi <= Math.max(bi0, bi1); bi++) seg.push(inward(bi, 13)); feature('bench', '<path d="' + smooth(seg, false) + '" stroke="#effbfd" stroke-opacity=".7" stroke-width="16" fill="none" stroke-linecap="round"/>', '<g clip-path="url(#' + uid + 'Pool)">' + ink(seg.map(function(p){ return [p[0], p[1] + 8]; }), false, r, { width: .8, color: WC.ink, single: true, amt: .5 }) + '</g>', [seg[Math.floor(seg.length / 2)][0], seg[Math.floor(seg.length / 2)][1] + 28], pick('bench').label, true); }
    if (pick('massage') && !ownerOf('massage')) { var mv = ''; for (var m = 0; m < 5; m++) { var mp = inward(nearest(x0 + pw * (.57 + m * .07), y0), 20), mw = samples[nearest(x0 + pw * (.57 + m * .07), y0)]; lifeHooks.push({ t: 'jet', x: mw[0], y: mw[1], ang: 0 }); for (var bb = 0; bb < 5; bb++) mv += '<circle cx="' + n1(mp[0] + (r() - .5) * 14) + '" cy="' + n1(mp[1] + (r() - .5) * 10) + '" r="' + n1(1.6 + r() * 2.4) + '" fill="#fffdf6"' + op(.85) + '/>'; } feature('massage', mv, '', [x0 + pw * .72, y0 + 58], pick('massage').label, true); }
    if (pick('swim') && !ownerOf('swim')) { var sp = inward(nearest(x1, cy), 7), sw = ''; lifeHooks.push({ t: 'swimjet', x: sp[0], y: sp[1], ang: 90 }); for (var a2 = 0; a2 < 3; a2++) sw += '<path d="M' + n1(sp[0] - 22 - a2 * 22) + ' ' + n1(sp[1] - 15) + ' q-10 15 0 30" stroke="#fffdf6" stroke-width="3" fill="none" stroke-linecap="round" stroke-opacity="' + (.9 - a2 * .22) + '"/>'; feature('swim-jet', sw, '<circle cx="' + n1(sp[0]) + '" cy="' + n1(sp[1]) + '" r="5" fill="#fffaf0" stroke="' + WC.ink + '" stroke-width="1.2"/>', [sp[0] - 46, sp[1] - 32], pick('swim').label, true); }
    if (pick('cleaner') && !ownerOf('cleaner') && lifeOn && lifeScene.on && lifeScene.working) { lifeHooks.push({ t: 'cleaner' }); feature('cleaner', '', '', [x0 + pw * .6, y0 + ph * .64 - 30], pick('cleaner').label, true); }
    else if (pick('cleaner') && !ownerOf('cleaner')) { var rcx = x0 + pw * .6, rcy = y0 + ph * .64; feature('cleaner', '<rect x="' + n1(rcx - 16) + '" y="' + n1(rcy - 11) + '" width="32" height="22" rx="6" fill="#4b5964"' + op(.6) + '/><rect x="' + n1(rcx - 11) + '" y="' + n1(rcy - 7) + '" width="22" height="14" rx="4" fill="#5cc0dc"' + op(.75) + '/>', box(rcx - 16, rcy - 11, 32, 22, r, { width: .9, amt: .4, color: WC.ink, single: true }), [rcx, rcy - 30], pick('cleaner').label, true); }
    if (pick('lights') && !ownerOf('lights')) { var col2 = pick('lights').key === 'lights-colour', lv = '', li2 = ''; [.25, .5, .74].forEach(function(f, j){ var lp = inward(nearest(x0 + pw * f, y1), 9); lifeHooks.push({ t: 'light', x: lp[0], y: lp[1], ang: 180, hue: col2 ? j % 4 : null }); lv += '<circle cx="' + n1(lp[0]) + '" cy="' + n1(lp[1] - 12) + '" r="42" fill="url(#' + uid + (col2 ? 'Hue' + (j % 4) : 'Glow') + ')"/>'; li2 += '<circle cx="' + n1(lp[0]) + '" cy="' + n1(lp[1]) + '" r="4.5" fill="#fffaf0" stroke="' + WC.ink + '" stroke-width="1"/>'; }); feature(pick('lights').key, lv, li2, [x0 + pw * .5, y1 - 52], pick('lights').label, true); }
    if (pick('feature') && !ownerOf('feature')) { var wp = outward(nearest(x0 + pw * .35, y0), copW * .5); lifeHooks.push({ t: 'waterfall', x: wp[0], y: wp[1] + 6, ang: 0 }); feature('water-feature', '<rect x="' + n1(wp[0] - 32) + '" y="' + n1(wp[1] - 12) + '" width="64" height="18" rx="3" fill="#a3968a"' + op(.7) + '/>', box(wp[0] - 32, wp[1] - 12, 64, 18, r, { width: .9, amt: .4, color: WC.ink, single: true }), [wp[0], wp[1] + 52], pick('feature').label); inPoolC.push('<path d="M' + n1(wp[0] - 24) + ' ' + n1(wp[1] + 6) + ' h48 l6 26 h-60z" fill="#fffdf6"' + op(.55) + '/>'); }
    if (pick('cover') && !ownerOf('cover')) {
      var ck = pick('cover').key;
      if (ck === 'cover-slatted') { var reelX = site && x1 + copW + 26 > G.x1 ? x0 - copW - 22 : x1 + copW + 4; lifeHooks.push({ t: 'roller', x: reelX, y: cy }); var sl = '<rect x="' + n1(x1 - pw * .3) + '" y="' + n1(y0) + '" width="' + n1(pw * .3) + '" height="' + n1(ph) + '" fill="#eef4f5"' + op(.7) + '/>', sli = ''; for (var k2 = 0; k2 < 16; k2++) sli += line(x1 - pw * .3 + k2 * pw * .3 / 16, y0 + 2, x1 - pw * .3 + k2 * pw * .3 / 16, y1 - 2, r, { width: .6, color: WC.ink, single: true, amt: .4 }); feature(ck, sl, '<g clip-path="url(#' + uid + 'Pool)">' + sli + '</g>' + box(reelX, y0 - 6, 18, ph + 12, r, { width: 1, amt: .5, color: WC.ink, single: true }), [x1 - pw * .15, y0 + 36], pick('cover').label, true); colour.push('<rect x="' + n1(reelX) + '" y="' + n1(y0 - 6) + '" width="18" height="' + n1(ph + 12) + '" rx="4" fill="#c5ced3"' + op(.75) + '/>'); }
      else if (ck === 'cover-pit') { lifeHooks.push({ t: 'cover', x: x1, y: cy }); var pitW = site ? Math.max(copW + 4, Math.min(copW + 16, G.x1 - 3 - (x1 - 4))) : copW + 16; var pitI = box(x1 - 4, y0 - 8, pitW, ph + 16, r, { width: 1, amt: .5, color: WC.ink, single: true }); for (var pk = 1; pk * 22 < ph + 16; pk++) pitI += line(x1 - 4, y0 - 8 + pk * 22, x1 - 4 + pitW, y0 - 8 + pk * 22, r, { width: .6, color: WC.ink, single: true, amt: .3 }); feature(ck, '<rect x="' + n1(x1 - 4) + '" y="' + n1(y0 - 8) + '" width="' + n1(pitW) + '" height="' + n1(ph + 16) + '" rx="3" fill="#d9d1c2"' + op(.85) + '/>', pitI, [x1 + copW + 32, y0 + 24], pick('cover').label); }
      else { var dx = x1 + copW + 12; if (site && dx + 30 > G.x1) dx = x0 - copW - 36; lifeHooks.push({ t: 'roller', x: dx + 12, y: cy }); // no room before the boundary: the roller goes at the other end
        feature(ck, wcShadowRect(dx, y0 + ph * .03, 24, ph * .94) + '<rect x="' + n1(dx) + '" y="' + n1(y0 + ph * .03) + '" width="24" height="' + n1(ph * .94) + '" rx="11" fill="#b9c6ce"' + op(.8) + '/><rect x="' + n1(dx + 8) + '" y="' + n1(y0 + ph * .06) + '" width="6" height="' + n1(ph * .88) + '" fill="#fffdf6"' + op(.6) + '/>', box(dx, y0 + ph * .03, 24, ph * .94, r, { width: 1, amt: .5, color: WC.ink, single: true }), [dx + 44, y0 + 26], pick('cover').label); }
    }
    if (pick('alarm') && !ownerOf('alarm')) { var ap = outward(nearest(x0 + pw * .92, y1), copW * .5); feature('alarm', '<rect x="' + n1(ap[0] - 7) + '" y="' + n1(ap[1] - 5) + '" width="14" height="10" rx="2" fill="#fffaf0"/><circle cx="' + n1(ap[0]) + '" cy="' + n1(ap[1]) + '" r="2" fill="#d4553f"/>', box(ap[0] - 7, ap[1] - 5, 14, 10, r, { width: .9, amt: .3, color: WC.ink, single: true }), [ap[0] + 22, ap[1] + 24], pick('alarm').label); }
    if (yard) {
      var px = room.x, py = room.y, pw2 = room.w, ph2 = room.h;
      var roomC = wcShadowRect(px, py, pw2, ph2) + '<rect x="' + n1(px) + '" y="' + n1(py) + '" width="' + n1(pw2) + '" height="' + ph2 + '" fill="#b98a5e"' + op(.8) + '/><rect x="' + n1(px) + '" y="' + n1(py) + '" width="' + n1(pw2) + '" height="' + n1(ph2 / 2) + '" fill="#8a5f3a"' + op(.3) + '/>';
      var roomI = box(px, py, pw2, ph2, r, { width: 1.1, amt: .5, color: WC.ink, single: true }) + line(px, py + ph2 / 2, px + pw2, py + ph2 / 2, r, { width: 1, color: WC.ink, single: true, amt: .4 });
      for (var pl = 1; pl < 9; pl++) roomI += line(px + pl * pw2 / 9, py + 3, px + pl * pw2 / 9, py + ph2 - 3, r, { width: .5, color: WC.ink, single: true, amt: .4 });
      roomI += '<rect x="' + n1(px + pw2 / 2 - 44) + '" y="' + n1(py + ph2 / 2 - 12) + '" width="88" height="24" rx="2" fill="#fffaf0"/><text x="' + n1(px + pw2 / 2) + '" y="' + n1(py + ph2 / 2 + 5) + '" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="14" fill="' + WC.ink + '">Plant room</text>';
      // Pipework from the plant room to the nearest side of the pool
      var pipeTo = site ? outward(nearest(px + pw2 / 2, py + ph2 / 2), copW) : outward(nearest(x1, y0 + ph * .2), copW);
      var pipeFrom = site ? [Math.max(px, Math.min(px + pw2, pipeTo[0])), Math.max(py, Math.min(py + ph2, pipeTo[1]))] : [px, py + ph2 * .8];
      inkL.push('<path d="M' + n1(pipeFrom[0]) + ' ' + n1(pipeFrom[1]) + ' C' + n1(pipeFrom[0] + (pipeTo[0] - pipeFrom[0]) * .3) + ' ' + n1(pipeFrom[1] + 20) + ' ' + n1(pipeTo[0] - (pipeTo[0] - pipeFrom[0]) * .3) + ' ' + n1(pipeTo[1] - 10) + ' ' + n1(pipeTo[0]) + ' ' + n1(pipeTo[1]) + '" stroke="' + WC.ink + '" stroke-opacity=".55" stroke-width="1" stroke-dasharray="5 5" fill="none"/>');
      feature(pick('filter') ? pick('filter').key : 'plant-room', roomC, roomI, [px + pw2 - 6, py + ph2 + 14], pick('filter') ? pick('filter').label : pick('plant') ? pick('plant').label : 'Plant room');
      var ny = eqUp ? yard.y + 4 : py + ph2 + 26;
      if (pick('heat')) {
        var hk = pick('heat').key, hc, hi;
        if (hk === 'heat-boiler') { hc = wcShadowRect(px + 6, ny, 58, 52) + '<rect x="' + n1(px + 6) + '" y="' + n1(ny) + '" width="58" height="52" rx="4" fill="#efece6"/><circle cx="' + n1(px + 50) + '" cy="' + n1(ny + 12) + '" r="7" fill="#6f7a82"' + op(.6) + '/><rect x="' + n1(px + 14) + '" y="' + n1(ny + 30) + '" width="26" height="6" rx="2" fill="#d4553f"' + op(.6) + '/>'; hi = box(px + 6, ny, 58, 52, r, { width: 1, amt: .4, color: WC.ink, single: true }); }
        else if (hk === 'heat-solar') { hc = ''; hi = ''; for (var sp2 = 0; sp2 < 3; sp2++) { hc += '<rect x="' + n1(px + sp2 * 38) + '" y="' + n1(ny) + '" width="34" height="60" fill="#3a5d93"' + op(.7) + '/>'; hi += box(px + sp2 * 38, ny, 34, 60, r, { width: .9, amt: .4, color: WC.ink, single: true }) + line(px + sp2 * 38, ny + 30, px + sp2 * 38 + 34, ny + 30, r, { width: .6, color: '#fffaf0', single: true, amt: .3 }); } }
        else { lifeHooks.push({ t: 'heatpump', x: px + 48, y: ny + 29, k: 1.25 }); hc = wcShadowRect(px + 2, ny, 92, 58) + '<rect x="' + n1(px + 2) + '" y="' + n1(ny) + '" width="92" height="58" rx="5" fill="#eef0f1"/><circle cx="' + n1(px + 48) + '" cy="' + n1(ny + 29) + '" r="21" fill="#5b6871"' + op(.55) + '/>'; hi = box(px + 2, ny, 92, 58, r, { width: 1, amt: .4, color: WC.ink, single: true }) + ink(circlePts(px + 48, ny + 29, 21, 21, 0, Math.PI * 2, 18), true, r, { step: 6, amt: .4, width: .9, color: WC.ink, single: true }) + line(px + 30, ny + 29, px + 66, ny + 29, r, { width: .7, color: WC.ink, single: true, amt: .3 }) + line(px + 48, ny + 11, px + 48, ny + 47, r, { width: .7, color: WC.ink, single: true, amt: .3 }); }
        feature(hk, hc, hi, [px + yard.w - 24, ny + 30], pick('heat').label);
        ny += 86;
      }
      if (pick('auto')) feature('automation', '<rect x="' + n1(px + 8) + '" y="' + n1(ny) + '" width="34" height="56" rx="7" fill="#2d343a"' + op(.75) + '/><rect x="' + n1(px + 11) + '" y="' + n1(ny + 6) + '" width="28" height="42" rx="3" fill="#62c2dc"' + op(.8) + '/>', box(px + 8, ny, 34, 56, r, { width: .9, amt: .3, color: WC.ink, single: true }), [px + 66, ny + 28], pick('auto').label);
    }
    // Placed components, to scale, each turned to face the water, in the same drawing as its button in Quote Studio.
    var ppm = site ? sc : pw / L, seenComp = {};
    function inPool(x, y){ var c = false; for (var a = 0, b = outline.length - 1; a < outline.length; b = a++) { var A = outline[a], B = outline[b]; if ((A[1] > y) !== (B[1] > y) && x < (B[0] - A[0]) * (y - A[1]) / (B[1] - A[1]) + A[0]) c = !c; } return c; }
    var lo = site ? [G.x0 + 4, G.y0 + 4, G.x1 - 4, G.y1 - 4] : [vx + 14, vy + 14, vr - 14, artB - 14];
    placedComps.forEach(function(cmp){
      var def = COMP_BY[cmp.type], X = x0 + (Number(cmp.x) - 130) / 540 * pw, Y = y0 + (Number(cmp.y) - 90) / 290 * ph;
      if (!isFinite(X) || !isFinite(Y)) return;
      X = Math.max(lo[0], Math.min(lo[2], X)); Y = Math.max(lo[1], Math.min(lo[3], Y));
      var k = Math.max(18, def.m * ppm) / 40, ang = 0, ni = nearest(X, Y), lab;
      if (def.kind === 'wall') { var wp = samples[ni], nn = normalAt(ni); X = wp[0]; Y = wp[1]; ang = Math.atan2(-nn[1], -nn[0]) * 180 / Math.PI - 90; lab = outward(ni, copW + 26 + (def.m * ppm > 60 ? 14 : 0)); }
      else if (def.kind === 'floor' && natZone && /^(gravelskimmer|gravelpipes|airlift)$/.test(cmp.type) && natZone(X, Y) !== 'p') { var gp = natPlantedAt(X, Y); X = gp[0]; Y = gp[1]; lab = [X + 20 * k + 12, Y - 20 * k - 6]; } // natural pool filter parts live in the planted gravel
      else if (def.kind === 'floor') { if (!inPool(X, Y)) { var ip = inward(ni, 20 * k + 6); X = ip[0]; Y = ip[1]; } lab = [X + 20 * k + 12, Y - 20 * k - 6]; }
      else { if (inPool(X, Y)) { var dp = outward(ni, copW + 20 * k + 6); X = dp[0]; Y = dp[1]; } lab = [X + 20 * k + 12, Y - 20 * k - 6]; }
      var own = CHOICE_OF[cmp.type] && ownerOf(CHOICE_OF[cmp.type]) === cmp.type ? pick(CHOICE_OF[cmp.type]) : (cmp.type === 'cover' || cmp.type === 'roller') && ownerOf('cover') === cmp.type ? pick('cover') : null;
      var hue = own && own.key === 'lights-colour' ? ['#ff8fd0', '#8fd0ff', '#b38fff', '#8fffc8'][Object.keys(seenComp).length % 4] : null;
      var a = compArt(cmp.type, { hue: hue }), tr = ' transform="translate(' + n1(X) + ' ' + n1(Y) + ')' + (ang ? ' rotate(' + n1(ang) + ')' : '') + ' scale(' + (Math.round(k * 100) / 100) + ')"';
      var key = own ? own.key : 'comp-' + cmp.type, label = own ? own.label : def.label;
      lifeHooks.push({ t: cmp.type, x: X, y: Y, ang: ang, k: k, hue: hue ? ['#ff8fd0', '#8fd0ff', '#b38fff', '#8fffc8'].indexOf(hue) : null });
      if (cmp.type === 'cleaner' && lifeOn && lifeScene.on && lifeScene.working) a = { c: '', w: '', i: '' }; // the robot is shown moving instead
      if (a.w) inPoolC.push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + (seenComp[key] ? '-x' : '') + '"' + tr + '>' + a.w + '</g>');
      if (seenComp[key]) { if (a.c) colour.push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + '-x"' + tr + '>' + a.c + '</g>'); inkL.push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + '-x"' + tr + '>' + a.i + '</g>'); return; }
      seenComp[key] = true;
      feature(key, '<g' + tr + '>' + a.c + '</g>', '<g' + tr + '>' + a.i + '</g>', lab, label);
    });

    if (sur && sur.coping) feature('coping-' + sur.coping.type + '-' + sur.coping.colour, '', '', outward(nearest(x0 + pw * .62, y1), copW * .5), 'Coping: ' + sur.coping.label);
    if (sur && sur.paving && pavChosen) feature('paving-' + sur.paving.type + '-' + sur.paving.colour, '', '', [x0 + pw * .5, Math.max(ty0 + 14, (ty0 + y0 - copW) / 2)], sur.paving.type === 'lawn' ? sur.paving.label : (indoor ? 'Floor: ' : 'Paving: ') + sur.paving.label);
    // Terrace life and planted pockets
    if (!site || ty1 - (y1 + copW) > 86) {
    lifeHooks.push({ t: 'lounger', x: x0 + 21, y: y1 + copW + 48 });
    colour.push(wcLounger(x0 + 6, y1 + copW + 11, true, '#8a6bc0', r) + wcLounger(x0 + 46, y1 + copW + 11, true, '#8a6bc0', r));
    inkL.push(wcLoungerInk(x0 + 6, y1 + copW + 11, true, r) + wcLoungerInk(x0 + 46, y1 + copW + 11, true, r));
    }
    var tX = tx0 + 62, tY = cy + Math.min(70, ph * .28);
    if (!site || x0 - copW - tx0 > 110) {
    lifeHooks.push({ t: 'table', x: tX, y: tY });
    colour.push('<circle cx="' + n1(tX + 5) + '" cy="' + n1(tY + 6) + '" r="34" fill="' + WC.shadow + '"' + op(.22) + '/><circle cx="' + n1(tX) + '" cy="' + n1(tY) + '" r="16" fill="#b7865a"' + op(.8) + '/>');
    [[0, -27], [0, 27], [-27, 0], [27, 0]].forEach(function(o){ colour.push('<rect x="' + n1(tX + o[0] - 9) + '" y="' + n1(tY + o[1] - 9) + '" width="18" height="18" rx="4" fill="#fffaf0"/>'); inkL.push(box(tX + o[0] - 9, tY + o[1] - 9, 18, 18, r, { width: .8, amt: .3, color: WC.ink, single: true })); });
    inkL.push(ink(circlePts(tX, tY, 16, 16, 0, Math.PI * 2, 14), true, r, { step: 6, amt: .4, width: .9, color: WC.ink, single: true }));
    }
    function bed(bx, by, rx, ry, count){
      lifeAvoid.push({ x: bx, y: by, rx: rx, ry: ry });
      colour.push('<path d="' + blob(bx + 6, by + 7, rx, ry, r, .15) + '" fill="' + WC.shadow + '"' + op(.25) + '/><path d="' + blob(bx, by, rx, ry, r, .15) + '" fill="#6f8a55"' + op(.7) + '/>');
      colour.push(wcBoulder(bx - rx * .5, by, Math.min(rx, ry) * .5, r) + wcBoulder(bx - rx * .1, by - ry * .45, Math.min(rx, ry) * .32, r));
      for (var k3 = 0; k3 < count; k3++) { var kk = r(); colour.push(wcPlant(bx + (r() - .25) * rx * 1.1, by + (r() - .5) * ry, 13 + r() * 6, kk < .35 ? 'spiky' : kk < .75 ? 'bloom' : 'shrub', r)); }
      inkL.push(ink(densify(circlePts(bx, by, rx * 1.02, ry * 1.02, .3, Math.PI * 1.6, 14), false, 12), false, r, { step: 12, amt: 1.2, width: .8, color: WC.ink, single: true }));
    }
    function pot(bx, by, rr){ colour.push('<circle cx="' + n1(bx + 5) + '" cy="' + n1(by + 6) + '" r="' + n1(rr * 1.5) + '" fill="' + WC.shadow + '"' + op(.2) + '/><circle cx="' + n1(bx) + '" cy="' + n1(by) + '" r="' + n1(rr) + '" fill="#c0704a"' + op(.85) + '/>' + wcPlant(bx, by, rr * 1.5, 'spiky', r)); inkL.push(ink(circlePts(bx, by, rr, rr, 0, Math.PI * 2, 14), true, r, { step: 6, amt: .3, width: .9, color: WC.ink, single: true })); }
    if (indoor) { pot(tx0 + 30, ty0 + 30, 13); pot(tx1 - 30, ty0 + 30, 13); pot(tx1 - 30, ty1 - 30, 13); if (!site) pot(x1 - pw * .22, ty1 - 34, 11); }
    else if (!site) { bed(tx0 + 66, ty0 + 40, 58, 32, 7); bed(x1 - pw * .22, ty1 - 44, 62, 30, 7); }
    else siteItems();
    // Garden border, painted loosely, kept off the paving and the plant yard
    function clear(x, y, pad){
      if (x > tx0 - pad && x < tx1 + pad && y > ty0 - pad && y < ty1 + pad) return false;
      if (yard && x > yard.x - pad && x < yard.x + yard.w + pad && y > yard.y - pad && y < yard.y + yard.h + pad) return false;
      if (site) {
        if (x < G.x0 + 8 || x > G.x1 - 8 || y < G.y0 + 8 || y > G.y1 - 8) return false;
        for (var i = 0; i < items.length; i++) { var o = items[i]; if (o.it.type !== 'note' && o.it.type !== 'access' && x > o.X - pad && x < o.X + o.W + pad && y > o.Y - pad && y < o.Y + o.H + pad) return false; }
        // Planting borders run along fences and walls only, the way a real garden is planted.
        var strip = Math.max(28, 1.1 * sc), b = site.boundary, planted = function(k){ return b[k] === 'fence' || b[k] === 'wall'; };
        return (planted('top') && y < G.y0 + strip) || (planted('bottom') && y > G.y1 - strip) || (planted('left') && x < G.x0 + strip) || (planted('right') && x > G.x1 - strip);
      }
      return y < artB - 4;
    }
    var garden = [];
    for (var gy2 = vy + 22; gy2 < artB; gy2 += 32) for (var gx2 = vx + 26 + (Math.round((gy2 - vy) / 32) % 2) * 16; gx2 < vr - 10; gx2 += 32) {
      if (site && garden.length > 420) break;
      var jx = gx2 + (r() - .5) * 18, jy = gy2 + (r() - .5) * 18; if (!clear(jx, jy, 6)) continue;
      var edge = site ? r() < .55 : !clear(jx, jy, 44), kd = r(), size = 20 + r() * 10;
      if (!edge && r() < .1) garden.push(wcBoulder(jx, jy, 16 + r() * 8, r));
      else garden.push(wcPlant(jx, jy, edge ? size * .85 : size, edge ? (kd < .4 ? 'bloom' : kd < .65 ? 'spiky' : 'shrub') : (kd < .15 ? 'bloom' : 'shrub'), r));
      if (r() < .18) inkL.push(ink(circlePts(jx, jy, size * .8, size * .75, r() * 3, r() * 3 + 2.4, 8), false, r, { step: 8, amt: .8, width: .7, color: WC.ink, single: true }).replace('stroke-width="0.7"', 'stroke-width="0.7" stroke-opacity=".5"'));
    }
    // A few flicks of pigment
    var splat = '';
    for (var sp3 = 0; sp3 < 34; sp3++) { var spc = [WC.greens[1], wat[1], WC.blooms[0], WC.stoneGlaze, WC.blooms[1]][sp3 % 5]; splat += '<circle cx="' + n1(vx + 40 + r() * (vw - 80)) + '" cy="' + n1(vy + 30 + r() * (artB - vy - 40)) + '" r="' + n1(.6 + r() * 2.4) + '" fill="' + spc + '"' + op(.35 + r() * .3) + '/>'; }

    // Depth notes, lettered on the coping
    if (hop) { var hpL = hopperPoints(hop, x0, y0, x1, y1), dimT = function(x, y, t, anchor){ return '<text x="' + n1(x) + '" y="' + n1(y) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + esc(t) + '</text>'; }, lyT = y0 - copW - 10;
      // Shallow over the shallow floor, deep over the deep floor, wherever the deep end is.
      over.push('<g class="pc-sketch-dims" font-family="Georgia,serif" font-style="italic" font-size="15" fill="' + WC.ink + '">' + (hop.horiz ? dimT(hop.deepEnd === 'right' ? x0 + stepsW + 8 : x1 - stepsW - 8, lyT, 'shallow ' + metres(shallow), hop.deepEnd === 'right' ? '' : 'end') + dimT(Math.max(x0 + 60, Math.min(x1 - 60, hpL.centre[0])), lyT, 'deep ' + metres(deep), 'middle') : dimT(Math.max(x0 + 60, Math.min(x1 - 60, hpL.centre[0])), hop.deepEnd === 'top' ? lyT : y1 + copW + 22, 'deep ' + metres(deep), 'middle') + dimT(Math.max(x0 + 60, Math.min(x1 - 60, hpL.centre[0])), hop.deepEnd === 'top' ? y1 + copW + 22 : lyT, 'shallow ' + metres(shallow), 'middle')) + '</g>'); }
    else over.push('<g class="pc-sketch-dims" font-family="Georgia,serif" font-style="italic" font-size="15" fill="' + WC.ink + '"><text x="' + n1(x0 + stepsW + 8) + '" y="' + n1(y0 - copW - 10) + '">shallow ' + esc(metres(shallow)) + '</text><text x="' + n1(x1 - 8) + '" y="' + n1(y0 - copW - 10) + '" text-anchor="end">deep ' + esc(metres(deep)) + '</text></g>');
    var placed = [];
    over.push('<g class="pc-sketch-marks">' + marks.map(function(mm){
      var mx2 = Math.max(vx + 40, Math.min(vr - 40, mm.x)), my2 = Math.max(vy + 36, Math.min(artB - 24, mm.y)), tries = 0;
      while (tries++ < 12 && placed.some(function(p){ return Math.hypot(p[0] - mx2, p[1] - my2) < 30; })) { mx2 += 26; if (tries % 3 === 0) { mx2 -= 78; my2 += 28; } }
      placed.push([mx2, my2]);
      return '<g class="pc-sketch-mark" data-sketch-mark="' + mm.n + '"><circle cx="' + n1(mx2) + '" cy="' + n1(my2) + '" r="12" fill="#fffaf0" fill-opacity=".92"/>' + ink(circlePts(mx2, my2, 12, 12, 0, Math.PI * 2, 12), true, r, { step: 6, amt: .4, width: 1.1, color: WC.ink, single: true }) + '<text x="' + n1(mx2) + '" y="' + n1(my2 + 4.5) + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="' + WC.ink + '">' + mm.n + '</text></g>';
    }).join('') + '</g>');
    // Lettered in the margin, like a signed sheet
    var who = String(opts.customer || '').trim(); if (who.length > 34) who = who.slice(0, 33) + '…';
    var ty = site ? vb - 62 : vb - 50;
    // When the two footer lines would run into each other (a long customer name, shape and finish), the small note moves up a line.
    var footMain = ((who ? 'DESIGNED FOR ' + who.toUpperCase() + '  ·  ' : '') + metres(L) + ' × ' + metres(Wd) + '  ·  ' + shapeName(layout.shape) + (fin ? '  ·  ' + fin.label : '')).toUpperCase(), footNote = (opts.quoteId ? 'Proposal ' + opts.quoteId + ' · ' : '') + (site ? 'your garden, ' + metres(site.w) + ' × ' + metres(site.d) + ', drawn to scale from the site measurements' : 'an artist’s impression, not to scale');
    var footClash = (site ? vb - 12 : vb - 26) - (ty + 24) < 14 && vx + 56 + footNote.length * 5.8 + 16 > vr - 56 - footMain.length * 8.2;
    over.push('<g class="pc-sketch-title" fill="' + WC.ink + '"><text x="' + n1(vr - 56) + '" y="' + n1(ty) + '" text-anchor="end" font-family="\'Snell Roundhand\',\'Segoe Script\',\'Brush Script MT\',cursive" font-size="34">' + (nat ? 'Your natural pool' : indoor ? 'Your indoor pool' : 'Your pool') + '</text>' +
      '<text x="' + n1(vr - 56) + '" y="' + n1(ty + 24) + '" text-anchor="end" font-family="Georgia,serif" font-size="12.5" letter-spacing="1.6">' + esc(footMain) + '</text>' +
      '<text x="' + n1(vx + 56) + '" y="' + n1((site ? vb - 12 : vb - 26) - (footClash ? 18 : 0)) + '" font-family="Georgia,serif" font-style="italic" font-size="12.5" fill-opacity=".75">' + esc(footNote) + '</text></g>');
    if (site) over.push(scaleAndNorth());

    // ---- site mode painting helpers (hoisted; only called when a garden is drawn)
    function siteGround(){
      var b = site.boundary, HB = 2.6 * sc;
      // The house, where a side of the garden is the house wall
      ['top', 'right', 'bottom', 'left'].forEach(function(k){
        if (b[k] !== 'house') return;
        var rc = k === 'top' ? [G.x0, G.y0 - HB, G.x1 - G.x0, HB] : k === 'bottom' ? [G.x0, G.y1, G.x1 - G.x0, HB] : k === 'left' ? [G.x0 - HB, G.y0, HB, G.y1 - G.y0] : [G.x1, G.y0, HB, G.y1 - G.y0];
        houseShape(rc[0], rc[1], rc[2], rc[3], k === 'top' || k === 'bottom', 'House', '#8e99a6');
      });
    }
    function houseShape(X, Y, W, H, horiz, label, roof){
      colour.push(wcShadowRect(X, Y, W, H) + '<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" fill="' + roof + '"' + op(.7) + '/><rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(horiz ? W : W / 2) + '" height="' + n1(horiz ? H / 2 : H) + '" fill="#4d5966"' + op(.18) + '/>');
      var ins = Math.min(W, H) / 2;
      inkL.push(box(X, Y, W, H, r, { width: 1.3, amt: .6, color: WC.ink, single: true }) + (horiz
        ? line(X + ins, Y + H / 2, X + W - ins, Y + H / 2, r, { width: 1, color: WC.ink, single: true, amt: .4 }) + line(X, Y, X + ins, Y + H / 2, r, { width: .8, color: WC.ink, single: true, amt: .3 }) + line(X, Y + H, X + ins, Y + H / 2, r, { width: .8, color: WC.ink, single: true, amt: .3 }) + line(X + W, Y, X + W - ins, Y + H / 2, r, { width: .8, color: WC.ink, single: true, amt: .3 }) + line(X + W, Y + H, X + W - ins, Y + H / 2, r, { width: .8, color: WC.ink, single: true, amt: .3 })
        : line(X + W / 2, Y + ins, X + W / 2, Y + H - ins, r, { width: 1, color: WC.ink, single: true, amt: .4 }) + line(X, Y, X + W / 2, Y + ins, r, { width: .8, color: WC.ink, single: true, amt: .3 }) + line(X + W, Y, X + W / 2, Y + ins, r, { width: .8, color: WC.ink, single: true, amt: .3 }) + line(X, Y + H, X + W / 2, Y + H - ins, r, { width: .8, color: WC.ink, single: true, amt: .3 }) + line(X + W, Y + H, X + W / 2, Y + H - ins, r, { width: .8, color: WC.ink, single: true, amt: .3 })));
      if (label) siteLabel(X + W / 2, Y + H / 2 + 5, label, true);
    }
    function siteLabel(x, y, t, plate){ if (!t) return; over.push('<text class="pc-sketch-site-label" x="' + n1(x) + '" y="' + n1(y) + '" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="14" fill="' + WC.ink + '" stroke="#fbf6ea" stroke-width="' + (plate ? 5 : 4) + '" stroke-linejoin="round" paint-order="stroke">' + esc(t) + '</text>'); }
    function boundaries(){
      var b = site.boundary, out = '', posts = '';
      [['top', G.x0, G.y0, G.x1, G.y0], ['right', G.x1, G.y0, G.x1, G.y1], ['bottom', G.x0, G.y1, G.x1, G.y1], ['left', G.x0, G.y0, G.x0, G.y1]].forEach(function(e){
        var k = b[e[0]], ax = e[1], ay = e[2], bx = e[3], by = e[4], len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
        // inward normal points into the garden
        var mx = (ax + bx) / 2 + nx * 10, my = (ay + by) / 2 + ny * 10; if (mx < G.x0 || mx > G.x1 || my < G.y0 || my > G.y1) { nx = -nx; ny = -ny; }
        if (k === 'fence') {
          colour.push('<path d="M' + n1(ax + nx * 3) + ' ' + n1(ay + ny * 3) + ' L' + n1(bx + nx * 3) + ' ' + n1(by + ny * 3) + '" stroke="#a7784d" stroke-opacity=".75" stroke-width="6"/>');
          out += line(ax, ay, bx, by, r, { width: 1.2, color: WC.ink, single: true, amt: .6 }) + line(ax + nx * 6, ay + ny * 6, bx + nx * 6, by + ny * 6, r, { width: .8, color: WC.ink, single: true, amt: .6 });
          for (var t = 0; t <= len; t += Math.max(24, 1.8 * sc)) posts += '<rect x="' + n1(ax + ux * t + nx * 3 - 3) + '" y="' + n1(ay + uy * t + ny * 3 - 3) + '" width="6" height="6" fill="' + WC.ink + '" fill-opacity=".7"/>';
        } else if (k === 'wall') {
          colour.push('<path d="M' + n1(ax + nx * 5) + ' ' + n1(ay + ny * 5) + ' L' + n1(bx + nx * 5) + ' ' + n1(by + ny * 5) + '" stroke="#c48a6a" stroke-opacity=".8" stroke-width="10"/>');
          out += line(ax, ay, bx, by, r, { width: 1.3, color: WC.ink, single: true, amt: .5 }) + line(ax + nx * 10, ay + ny * 10, bx + nx * 10, by + ny * 10, r, { width: 1, color: WC.ink, single: true, amt: .5 });
          for (var t2 = 0; t2 <= len; t2 += 14) posts += '<path d="M' + n1(ax + ux * t2 + nx * (t2 % 28 ? 0 : 5)) + ' ' + n1(ay + uy * t2 + ny * (t2 % 28 ? 0 : 5)) + ' l' + n1(nx * 5) + ' ' + n1(ny * 5) + '" stroke="' + WC.ink + '" stroke-opacity=".45" stroke-width=".7"/>';
        } else if (k === 'hedge') {
          var hd = Math.max(18, .7 * sc);
          for (var t3 = 0; t3 <= len; t3 += hd * .7) colour.push('<path d="' + blob(ax + ux * t3 + nx * hd / 2, ay + uy * t3 + ny * hd / 2, hd * .62, hd * .58, r, .2) + '" fill="' + WC.greens[3 + Math.floor(r() * 2)] + '"' + op(.75) + '/>');
          out += line(ax + nx * hd, ay + ny * hd, bx + nx * hd, by + ny * hd, r, { width: .7, color: WC.ink, single: true, amt: 2 });
        } else if (k === 'open') {
          out += '<path d="M' + n1(ax) + ' ' + n1(ay) + ' L' + n1(bx) + ' ' + n1(by) + '" stroke="' + WC.ink + '" stroke-opacity=".6" stroke-width="1.2" stroke-dasharray="8 6" fill="none"/>';
        } else if (k === 'house') {
          out += line(ax, ay, bx, by, r, { width: 2.2, color: WC.ink, single: true, amt: .4 });
        }
      });
      inkL.push('<g class="pc-sketch-boundary">' + out + posts + '</g>');
    }
    function siteItems(){
      boundaries();
      items.forEach(function(o){
        var it = o.it, X = o.X, Y = o.Y, W = o.W, H = o.H, t = it.type, lab = it.label, horiz = W >= H;
        if (/^(bed|tree|hedge|shed|building|house|garage|hottub|plantroom)$/.test(t)) lifeAvoid.push({ x: X + W / 2, y: Y + H / 2, rx: W / 2, ry: H / 2 }); // people and the dog walk round these
        if (t === 'plantroom') return; // painted with its kit above
        if (t === 'house' || t === 'building' || t === 'garage') { houseShape(X, Y, W, H, horiz, lab, t === 'garage' ? '#a58d77' : t === 'building' ? '#9aa3a0' : '#8e99a6'); return; }
        if (t === 'shed') { colour.push(wcShadowRect(X, Y, W, H) + '<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" fill="#b98a5e"' + op(.8) + '/>'); var sh = box(X, Y, W, H, r, { width: 1.1, amt: .5, color: WC.ink, single: true }); for (var i = 1; i < 6; i++) sh += horiz ? line(X + 2, Y + i * H / 6, X + W - 2, Y + i * H / 6, r, { width: .5, color: WC.ink, single: true, amt: .3 }) : line(X + i * W / 6, Y + 2, X + i * W / 6, Y + H - 2, r, { width: .5, color: WC.ink, single: true, amt: .3 }); inkL.push(sh); siteLabel(X + W / 2, Y + H / 2 + 5, lab, true); return; }
        if (t === 'patio') { colour.push('<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" fill="' + WC.stone + '"' + op(.85) + '/>'); var pi = box(X, Y, W, H, r, { width: .9, amt: .5, color: WC.ink, single: true }), st = Math.max(22, .6 * sc); for (var gx3 = X + st; gx3 < X + W - 4; gx3 += st) pi += line(gx3, Y + 2, gx3, Y + H - 2, r, { width: .5, color: WC.ink, single: true, amt: .5 }); for (var gy3 = Y + st; gy3 < Y + H - 4; gy3 += st) pi += line(X + 2, gy3, X + W - 2, gy3, r, { width: .5, color: WC.ink, single: true, amt: .5 }); inkL.push(pi.replace(/stroke-width="0.5"/g, 'stroke-width="0.5" stroke-opacity=".45"')); siteLabel(X + W / 2, Y + H - 8, lab); return; }
        if (t === 'decking') { colour.push(wcShadowRect(X, Y, W, H) + '<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" fill="#c99a6b"' + op(.8) + '/>'); var di = box(X, Y, W, H, r, { width: 1, amt: .4, color: WC.ink, single: true }); for (var b2 = 8; b2 < (horiz ? H : W); b2 += 8) di += horiz ? line(X + 2, Y + b2, X + W - 2, Y + b2, r, { width: .45, color: WC.ink, single: true, amt: .2 }) : line(X + b2, Y + 2, X + b2, Y + H - 2, r, { width: .45, color: WC.ink, single: true, amt: .2 }); inkL.push(di); siteLabel(X + W / 2, Y + H / 2 + 5, lab, true); return; }
        if (t === 'path') { colour.push('<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" rx="4" fill="#ddd3c1"' + op(.85) + '/>'); for (var gv2 = 0; gv2 < Math.min(160, W * H / 40); gv2++) colour.push('<circle cx="' + n1(X + 3 + r() * (W - 6)) + '" cy="' + n1(Y + 3 + r() * (H - 6)) + '" r="' + n1(.8 + r() * 1.2) + '" fill="#8f8677"' + op(.35) + '/>'); inkL.push(box(X, Y, W, H, r, { width: .8, amt: .8, color: WC.ink, single: true })); siteLabel(X + W / 2, Y + H / 2 + 5, lab); return; }
        if (t === 'bed') { colour.push('<path d="' + blob(X + W / 2, Y + H / 2, W / 2, H / 2, r, .08) + '" fill="#6f8a55"' + op(.7) + '/>'); var n = Math.min(40, Math.max(3, Math.round(W * H / 700))); for (var k4 = 0; k4 < n; k4++) { var kk = r(); colour.push(wcPlant(X + 8 + r() * (W - 16), Y + 8 + r() * (H - 16), Math.min(13 + r() * 6, H / 2), kk < .35 ? 'spiky' : kk < .75 ? 'bloom' : 'shrub', r)); } inkL.push(ink(densify([[X, Y], [X + W, Y], [X + W, Y + H], [X, Y + H]], true, 14), true, r, { step: 14, amt: 1.4, width: .8, color: WC.ink, single: true })); siteLabel(X + W / 2, Y + H + 16, lab); return; }
        if (t === 'tree') { var rad = Math.min(W, H) / 2, tcx = X + W / 2, tcy = Y + H / 2; colour.push('<path d="' + blob(tcx + rad * .3, tcy + rad * .35, rad, rad * .95, r, .12) + '" fill="' + WC.shadow + '"' + op(.28) + '/>'); for (var tb = 0; tb < 6; tb++) colour.push('<path d="' + blob(tcx + (r() - .5) * rad * .6, tcy + (r() - .5) * rad * .6, rad * (.55 + r() * .3), rad * (.55 + r() * .3), r, .2) + '" fill="' + WC.greens[Math.floor(r() * WC.greens.length)] + '"' + op(.55 + r() * .2) + '/>'); inkL.push(ink(circlePts(tcx, tcy, rad * .95, rad * .9, r() * 3, r() * 3 + 4.6, 18), false, r, { step: 10, amt: 2, width: .8, color: WC.ink, single: true }) + '<circle cx="' + n1(tcx) + '" cy="' + n1(tcy) + '" r="2.5" fill="' + WC.ink + '" fill-opacity=".6"/>'); if (lab && lab !== 'Tree') siteLabel(tcx, Y + H + 16, lab); return; }
        if (t === 'hedge') { var hs = Math.max(14, Math.min(W, H) * .6); for (var hx = 0; hx <= (horiz ? W : H); hx += hs * .7) colour.push('<path d="' + blob(horiz ? X + hx : X + W / 2, horiz ? Y + H / 2 : Y + hx, hs * .6, hs * .55, r, .2) + '" fill="' + WC.greens[3 + Math.floor(r() * 2)] + '"' + op(.75) + '/>'); if (lab && lab !== 'Hedge') siteLabel(X + W / 2, Y + H + 16, lab); return; }
        if (t === 'pergola') { colour.push('<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" fill="' + WC.stone + '"' + op(.5) + '/>'); var pg = box(X, Y, W, H, r, { width: 1.2, amt: .4, color: '#7a5634', single: true }); for (var bm = 10; bm < (horiz ? W : H); bm += 14) pg += horiz ? line(X + bm, Y - 4, X + bm, Y + H + 4, r, { width: 1.4, color: '#7a5634', single: true, amt: .2 }) : line(X - 4, Y + bm, X + W + 4, Y + bm, r, { width: 1.4, color: '#7a5634', single: true, amt: .2 }); inkL.push(pg); for (var cl = 0; cl < 6; cl++) colour.push(wcPlant(X + r() * W, (r() < .5 ? Y : Y + H), 10, 'bloom', r)); siteLabel(X + W / 2, Y + H + 18, lab); return; }
        if (t === 'hottub') { var hr = Math.min(W, H) / 2; colour.push(wcShadowRect(X, Y, W, H) + '<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" rx="' + n1(hr * .3) + '" fill="#a98d74"' + op(.85) + '/><circle cx="' + n1(X + W / 2) + '" cy="' + n1(Y + H / 2) + '" r="' + n1(hr * .78) + '" fill="url(#' + uid + 'Water)"/>'); inkL.push(box(X, Y, W, H, r, { width: 1, amt: .4, color: WC.ink, single: true }) + ink(circlePts(X + W / 2, Y + H / 2, hr * .78, hr * .78, 0, Math.PI * 2, 18), true, r, { step: 6, amt: .4, width: .9, color: WC.ink, single: true })); siteLabel(X + W / 2, Y + H + 16, lab); return; }
        if (t === 'gate') { colour.push('<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" fill="#8a5f3a"' + op(.85) + '/>'); inkL.push(box(X, Y, W, H, r, { width: 1, amt: .3, color: WC.ink, single: true }) + line(X, Y, X + W, Y + H, r, { width: .8, color: WC.ink, single: true, amt: .2 })); siteLabel(X + W / 2, (Y + H / 2 < (G.y0 + G.y1) / 2 ? Y + H + 18 : Y - 8), lab); return; }
        if (t === 'access') { inkL.push('<rect x="' + n1(X) + '" y="' + n1(Y) + '" width="' + n1(W) + '" height="' + n1(H) + '" rx="6" fill="none" stroke="#b4553f" stroke-width="1.6" stroke-dasharray="9 6"/>' + (horiz ? '<path d="M' + n1(X + 10) + ' ' + n1(Y + H / 2) + ' H' + n1(X + W - 14) + ' m-8 -6 l8 6 l-8 6" stroke="#b4553f" stroke-width="1.6" fill="none"/>' : '<path d="M' + n1(X + W / 2) + ' ' + n1(Y + 10) + ' V' + n1(Y + H - 14) + ' m-6 -8 l6 8 l6 -8" stroke="#b4553f" stroke-width="1.6" fill="none"/>')); siteLabel(X + W / 2, Y - 8, lab); return; }
        if (t === 'note') { over.push('<text class="pc-sketch-site-label" x="' + n1(X + W / 2) + '" y="' + n1(Y + H / 2 + 5) + '" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="14" fill="' + WC.ink + '">' + esc(lab) + '</text>'); }
      });
      // The plant room's own label, if renamed
      var pr2 = items.filter(function(o){ return o.it.type === 'plantroom'; })[0];
      if (pr2 && pr2.it.label && pr2.it.label !== 'Plant room') siteLabel(pr2.X + pr2.W / 2, (eqUp ? pr2.Y + pr2.H + 18 : pr2.Y - 8), pr2.it.label);
    }
    function scaleAndNorth(){
      // Scale bar in whole metres and a north arrow, in the bottom-left margin
      var step = site.w > 40 ? 5 : site.w > 16 ? 2 : 1, n = Math.max(2, Math.min(5, Math.floor(260 / (step * sc)))), bx0 = vx + 56, by0 = vb - 58, out = '<g class="pc-sketch-scale" font-family="Georgia,serif" font-size="12" fill="' + WC.ink + '">';
      for (var i = 0; i < n; i++) out += '<rect x="' + n1(bx0 + i * step * sc) + '" y="' + n1(by0) + '" width="' + n1(step * sc) + '" height="6" fill="' + (i % 2 ? '#fffaf0' : WC.ink) + '" stroke="' + WC.ink + '" stroke-width=".8"/>';
      for (var j = 0; j <= n; j++) out += '<text x="' + n1(bx0 + j * step * sc) + '" y="' + n1(by0 - 6) + '" text-anchor="middle">' + (j * step) + (j === n ? ' m' : '') + '</text>';
      var ang = { up: 0, right: 90, down: 180, left: 270 }[site.north], ncx = bx0 + n * step * sc + 60, ncy = by0 - 4;
      out += '<g transform="rotate(' + ang + ' ' + n1(ncx) + ' ' + n1(ncy) + ')"><path d="M' + n1(ncx) + ' ' + n1(ncy - 20) + ' l8 24 l-8 -6 l-8 6z" fill="' + WC.ink + '"/></g><text x="' + n1(ncx + Math.sin(ang * Math.PI / 180) * 32) + '" y="' + n1(ncy - Math.cos(ang * Math.PI / 180) * 32 + 4) + '" text-anchor="middle" font-weight="700">N</text></g>';
      return out;
    }

    var svg = '<svg class="pc-sketch pc-sketch-watercolour" viewBox="' + n1(vx) + ' ' + n1(vy) + ' ' + n1(vw) + ' ' + n1(vh) + '" role="img" aria-label="' + esc('Watercolour plan of ' + (who ? who + '’s' : 'your') + ' ' + shapeName(layout.shape).toLowerCase() + (nat ? ' natural pool with a planted zone, ' : indoor ? ' indoor pool in a glazed pool hall, ' : ' pool, ') + metres(L) + ' by ' + metres(Wd) + (fin ? ', ' + fin.label.toLowerCase() : '') + (sur && sur.coping ? ', ' + sur.coping.label.toLowerCase() + ' coping' : '') + (sur && sur.paving ? ', ' + (sur.paving.type === 'lawn' ? 'lawn to the coping' : sur.paving.label.toLowerCase() + ' paving') : '') + (site ? ', in a garden ' + metres(site.w) + ' by ' + metres(site.d) + ' drawn to scale' + (site.items.length ? ' with ' + site.items.map(function(it){ return it.label; }).filter(Boolean).join(', ') : '') : '') + (legend.length ? ', showing ' + legend.map(function(l){ return l.label; }).join(', ') : '')) + '" data-sketch-seed="' + seed + '"' + (site ? ' data-sketch-site="1"' : '') + '><defs>' + defs.join('') + '</defs>' +
      '<rect x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '" fill="' + WC.paper + '"/><rect x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '" filter="url(#' + uid + 'Mottle)"/>' +
      '<g mask="url(#' + uid + 'Fade)"><g class="pc-sketch-terrace" data-sketch-key="coping-' + info.coping + '" filter="url(#' + uid + 'Wc)">' + colour.slice(0, groundEnd).join('') + '</g>' +
      '<g class="pc-sketch-planting" filter="url(#' + uid + 'Wc)">' + colour.slice(groundEnd).join('') + garden.join('') + '</g>' +
      '<g class="pc-sketch-water" data-sketch-key="water-' + info.finish + '" clip-path="url(#' + uid + 'Pool)" filter="url(#' + uid + 'Wc)">' + inPoolC.join('') + '</g>' +
      '<g class="pc-sketch-coping">' + splat + '</g>' +
      '<g class="pc-sketch-ink">' + inkL.join('') + '</g></g>' +
      '<rect x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '" filter="url(#' + uid + 'Paper)"/>' + over.join('') + '</svg>';
    var life = '';
    if (lifeOn) { try { life = root.PoolShedPoolLife.build({ layout: layout, uid: uid, seed: String(seed), vb: [vx, vy, vw, vh], ppm: ppm, box: { x0: x0, y0: y0, x1: x1, y1: y1, cx: cx, cy: cy }, copW: copW, poolPath: shapePath, samples: samples, outward: outward, inward: inward, nearest: nearest, inPool: inPool, terr: [tx0, ty0, tx1, ty1], art: lawnBox, yard: yard, room: room, hooks: lifeHooks, avoid: lifeAvoid, hopper: hop ? (function(){ var hq = hopperPoints(hop, x0, y0, x1, y1); return { deepEnd: hop.deepEnd, horiz: hop.horiz, centre: hq.centre, shallowMid: [(hq.shallowWall[0][0] + hq.shallowWall[1][0]) / 2, (hq.shallowWall[0][1] + hq.shallowWall[1][1]) / 2] }; })() : null, indoor: indoor, nat: nat ? { zoneOf: natZone, plantedAt: natPlantedAt, lilies: natLilies, bog: natBog, side: nat.side } : null }); } catch (e) { life = ''; } }
    return { svg: svg, life: life, indoor: indoor, legend: legend, finish: info.finish, finishId: fin ? fin.id : '', finishLabel: fin ? fin.label : '', coping: info.coping, surround: sur ? { coping: sur.coping ? sur.coping.label : '', paving: sur.paving ? sur.paving.label : '' } : null, keys: ['water-' + info.finish, 'coping-' + info.coping].concat(legend.map(function(l){ return l.key; })) };
  }
  function shapeName(s){ s = String(s || 'rectangle').toLowerCase(); return ({ rectangle: 'Rectangle', roman: 'Roman end', oval: 'Oval', kidney: 'Kidney', lshape: 'L-shape', 'l-shape': 'L-shape', hopper: 'Rectangle with hopper', custom: 'Freeform' })[s] || 'Rectangle'; }

  root.PoolShedPoolSketch = Object.freeze({ naturalZones: NATURAL_ZONES, naturalPlants: NATURAL_PLANTS, naturalAvoid: NATURAL_AVOID, naturalGuide: NATURAL_GUIDE, natural: natOf, plantPicture: plantPicture, finishes: FINISHES, finishGroups: FINISH_GROUPS, finishPicture: finishPicture, draw: draw, interpret: interpret, outline: unitOutline, site: siteOf, resizeSite: resizeSite, scaleSite: scaleSite, siteItems: SITE_ITEMS, boundaries: BOUNDARIES, components: COMPONENTS, componentGroups: COMPONENT_GROUPS, componentPicture: componentPicture, componentMark: componentMark, surfaceColours: SURFACE_COLOURS, copingTypes: COPING_TYPES, pavingTypes: PAVING_TYPES, pavingPatterns: PAVING_PATTERNS, surround: surroundOf, surfacePicture: surfacePicture, hopper: hopperOf, hopperPoints: hopperPoints, deepEnds: DEEP_ENDS, version: '1.173.0' });
})(typeof window !== 'undefined' ? window : globalThis);
