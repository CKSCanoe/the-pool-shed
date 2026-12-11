/* Pool Shed v1.150.0 — The customer's pool, painted as a watercolour garden plan seen from above.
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
    { key: 'lights-white', group: 'lights',  re: /\blight|\bled\b/ },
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

  function draw(opts){
    opts = opts || {};
    var layout = opts.layout || {}, seed = hash((opts.seed || '') + '|' + (layout.shape || '')), r = rng(seed);
    var L = num(layout.length, 10), Wd = num(layout.width, 4), shallow = num(layout.shallowDepth, 1.1), deep = num(layout.deepDepth, 1.8);
    var info = interpret(opts.choices), P = info.picked, wat = WC.water[info.finish];
    var pick = function(g){ return P[g]; };
    var aspect = Math.max(1.25, Math.min(3.4, L / Wd)), pw = 560, ph = pw / aspect; if (ph > 300) { ph = 300; pw = ph * aspect; }
    var cx = 600, cy = 380, x0 = cx - pw / 2, y0 = cy - ph / 2, x1 = x0 + pw, y1 = y0 + ph, copW = 17;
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
    var artB = ty1 + band - 6, vw = vr - vx, vh = vb - vy, uid = 'pcSk' + (seed % 100000);
    var yard = needPlant ? { x: tx1 + 8, y: ty0 + 4, w: yardW - 22, h: Math.min(ty1 - ty0 - 8, 96 + (pick('heat') ? 88 : 0) + (pick('auto') ? 74 : 0) + 22) } : null;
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
    var vigPts = densify([[vx + 46, vy + 40], [vr - 46, vy + 40], [vr - 46, artB - 12], [vx + 46, artB - 12]], true, 60);
    defs.push('<mask id="' + uid + 'Fade" maskUnits="userSpaceOnUse" x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '"><path d="' + smooth(wobble(vigPts, 16, r), true) + '" fill="#ffffff" filter="url(#' + uid + 'Vig)"/></mask>');

    // Washes: lawn, terrace, coping, water
    colour.push('<path d="' + smooth(wobble(densify([[vx + 20, vy + 16], [vr - 20, vy + 16], [vr - 20, artB], [vx + 20, artB]], true, 70), 18, r), true) + '" fill="' + WC.lawn[0] + '"' + op(.72) + '/>');
    for (var lg = 0; lg < 9; lg++) colour.push('<path d="' + blob(vx + r() * vw, vy + r() * (artB - vy), 90 + r() * 120, 60 + r() * 90, r, .25) + '" fill="' + WC.lawn[1 + (lg % 2)] + '"' + op(.25) + '/>');
    var terr = densify([[tx0, ty0], [tx1, ty0], [tx1, ty1], [tx0, ty1]], true, 40);
    colour.push('<path d="' + smooth(wobble(terr, 3, r), true) + '" fill="' + WC.stone + '"' + op(.8) + '/>');
    var stones = [];
    if (info.coping === 'porcelain') { colour.push('<path d="' + smooth(wobble(terr, 3, r), true) + '" fill="' + WC.porcelain + '"' + op(.7) + '/>'); for (var gx = tx0; gx < tx1 - 4; gx += 58) for (var gy = ty0; gy < ty1 - 4; gy += 58) stones.push([gx, gy, Math.min(58, tx1 - gx), Math.min(58, ty1 - gy)]); }
    else (function split(x, y, w, h, depth){ if ((w < 80 && h < 80 && (w * h < 3200 || r() < .45)) || depth > 9 || w < 26 || h < 26) { stones.push([x, y, w, h]); return; } if (w >= h) { var sw = w * (.3 + r() * .4); split(x, y, sw, h, depth + 1); split(x + sw, y, w - sw, h, depth + 1); } else { var sh = h * (.3 + r() * .4); split(x, y, w, sh, depth + 1); split(x, y + sh, w, h - sh, depth + 1); } })(tx0, ty0, tx1 - tx0, ty1 - ty0, 0);
    stones.forEach(function(st){ if (r() < .32) colour.push('<rect x="' + n1(st[0] + 2) + '" y="' + n1(st[1] + 2) + '" width="' + n1(st[2] - 4) + '" height="' + n1(st[3] - 4) + '" fill="' + (info.coping === 'porcelain' ? '#d9d3c8' : WC.stoneGlaze) + '"' + op(.22 + r() * .2) + '/>'); if (!(st[0] + st[2] > x0 - copW - 2 && st[0] < x1 + copW + 2 && st[1] + st[3] > y0 - copW - 2 && st[1] < y1 + copW + 2) && r() < (info.coping === 'porcelain' ? .75 : .5)) inkL.push(box(st[0] + 1, st[1] + 1, st[2] - 2, st[3] - 2, r, { width: .7, amt: .6, color: WC.ink, single: true }).replace('stroke-width="0.7"', 'stroke-width="0.7" stroke-opacity=".38"')); });
    if (yard) { colour.push('<rect x="' + n1(yard.x) + '" y="' + n1(yard.y) + '" width="' + n1(yard.w) + '" height="' + n1(yard.h) + '" rx="8" fill="#cfc7b8"' + op(.6) + '/>'); for (var gv = 0; gv < 70; gv++) colour.push('<circle cx="' + n1(yard.x + 4 + r() * (yard.w - 8)) + '" cy="' + n1(yard.y + 4 + r() * (yard.h - 8)) + '" r="' + n1(.8 + r() * 1.4) + '" fill="#8f8677"' + op(.35) + '/>'); inkL.push(box(yard.x, yard.y, yard.w, yard.h, r, { width: .9, amt: .8, color: WC.ink, single: true })); }
    // coping band and its shadow into the water
    colour.push('<path d="' + shapePath + '" fill="none" stroke="' + WC.coping + '" stroke-width="' + (copW * 2) + '" stroke-linejoin="round"/>');
    colour.push('<path d="' + shapePath + '" fill="url(#' + uid + 'Water)"' + op(.92) + '/>');
    var groundEnd = colour.length;
    inPoolC.push('<path d="' + shapePath + '" transform="translate(-7 -8)" fill="none" stroke="' + wat[1] + '" stroke-opacity=".35" stroke-width="30"/>');
    inPoolC.push('<path d="' + shapePath + '" fill="none" stroke="' + WC.shadow + '" stroke-opacity=".3" stroke-width="16" transform="translate(5 6)"/>');
    for (var bl = 0; bl < 5; bl++) inPoolC.push('<path d="' + blob(x0 + pw * (.12 + r() * .6), y0 + ph * (.15 + r() * .5), 22 + r() * 34, 12 + r() * 18, r, .3) + '" fill="#ffffff"' + op(.2 + r() * .14) + '/>');
    for (var k = 0; k < 14; k++) { var ry = y0 + ph * (.12 + r() * .76), rx = x0 + pw * (.06 + r() * .7), len = pw * (.06 + r() * .14); inPoolC.push('<path d="M' + n1(rx) + ' ' + n1(ry) + ' q' + n1(len * .25) + ' -6 ' + n1(len * .5) + ' 0 t' + n1(len * .5) + ' 0" stroke="#fffdf6" stroke-width="' + n1(1.6 + r() * 2.2) + '" stroke-opacity="' + n1(.5 + r() * .35) + '" fill="none" stroke-linecap="round"/>'); }
    if (info.finish === 'mosaic') for (var mx = x0; mx < x1; mx += 12) inPoolC.push('<path d="M' + n1(mx) + ' ' + n1(y0) + ' V' + n1(y1) + '" stroke="#ffffff" stroke-opacity=".1" stroke-width="1"/>');
    if (info.finish === 'quartz') for (var qd = 0; qd < 90; qd++) inPoolC.push('<circle cx="' + n1(x0 + r() * pw) + '" cy="' + n1(y0 + r() * ph) + '" r="' + n1(.6 + r() * 1.1) + '" fill="#ffffff"' + op(.35) + '/>');
    if (String(layout.shape || '').toLowerCase() === 'hopper') inPoolC.push('<rect x="' + n1(x0 + pw * .55) + '" y="' + n1(y0 + ph * .22) + '" width="' + n1(pw * .36) + '" height="' + n1(ph * .56) + '" rx="22" fill="' + wat[1] + '"' + op(.25) + '/>');
    inkL.push(ink_(outline, true, 1.5), ink_(samples.map(function(p, i){ return outward(i, copW); }), true, 1));
    for (var ci = 0; ci < samples.length; ci += 6 + Math.floor(r() * 3)) { var ca = outward(ci, 1), cb = outward(ci, copW); if (r() < .7) inkL.push(line(ca[0], ca[1], cb[0], cb[1], r, { width: .7, amt: .4, color: WC.ink, single: true })); }
    function ink_(pts, closed, w){ return ink(pts, closed, r, { step: 14, amt: 1, width: w, color: WC.ink }); }

    function feature(key, col, inkSvg, anchor, label, pool){ var n = legend.length + 1; legend.push({ n: n, key: key, label: label }); marks.push({ n: n, x: anchor[0], y: anchor[1] }); (pool ? inPoolC : colour).push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + '">' + col + '</g>'); if (inkSvg) inkL.push('<g class="pc-sketch-feature" data-sketch-key="' + esc(key) + '">' + inkSvg + '</g>'); }
    var stepsW = 0;
    if (pick('steps')) {
      var s = pick('steps');
      if (s.key === 'steps-full') { stepsW = 54; var fs = '', fi = ''; for (var q = 0; q < 3; q++) { fs += '<rect x="' + n1(x0 + q * 18) + '" y="' + n1(y0) + '" width="18" height="' + n1(ph) + '" fill="#fffdf6"' + op(.42 - q * .11) + '/>'; fi += line(x0 + q * 18 + 18, y0 + 2, x0 + q * 18 + 18, y1 - 2, r, { width: .9, color: WC.ink, single: true, amt: .5 }); } feature(s.key, fs, fi, [x0 + 27, cy], s.label, true); }
      else { var c = samples[nearest(x0, y1)], cs = '', cin = ''; for (var q2 = 3; q2 >= 1; q2--) { cs += '<circle cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" r="' + (24 * q2) + '" fill="#fffdf6"' + op(.26) + '/>'; cin += '<g clip-path="url(#' + uid + 'Pool)">' + ink(circlePts(c[0], c[1], 24 * q2, 24 * q2, -Math.PI / 2, 0, 10), false, r, { step: 8, amt: .5, width: .9, color: WC.ink, single: true }) + '</g>'; } feature(s.key, cs, cin, [c[0] + 40, c[1] - 36], s.label, true); }
    }
    if (pick('ledge')) { var lw = pw * .16, lx = x0 + stepsW; feature('sun-ledge', '<rect x="' + n1(lx) + '" y="' + n1(y0) + '" width="' + n1(lw) + '" height="' + n1(ph) + '" fill="#e4f6f9"' + op(.55) + '/>', line(lx + lw, y0 + 2, lx + lw, y1 - 2, r, { width: .9, color: WC.ink, single: true, amt: .5 }) + wcLoungerInk(lx + 10, y0 + ph * .2, false, r), [lx + lw * .5, y0 + ph * .64], pick('ledge').label, true); inPoolC.push(wcLounger(lx + 10, y0 + ph * .2, false, '#3f9fb0', r)); }
    if (pick('bench')) { var bi0 = nearest(x0 + pw * .55, y0), bi1 = nearest(x0 + pw * .85, y0), seg = []; for (var bi = Math.min(bi0, bi1); bi <= Math.max(bi0, bi1); bi++) seg.push(inward(bi, 13)); feature('bench', '<path d="' + smooth(seg, false) + '" stroke="#effbfd" stroke-opacity=".7" stroke-width="16" fill="none" stroke-linecap="round"/>', '<g clip-path="url(#' + uid + 'Pool)">' + ink(seg.map(function(p){ return [p[0], p[1] + 8]; }), false, r, { width: .8, color: WC.ink, single: true, amt: .5 }) + '</g>', [seg[Math.floor(seg.length / 2)][0], seg[Math.floor(seg.length / 2)][1] + 28], pick('bench').label, true); }
    if (pick('massage')) { var mv = ''; for (var m = 0; m < 5; m++) { var mp = inward(nearest(x0 + pw * (.57 + m * .07), y0), 20); for (var bb = 0; bb < 5; bb++) mv += '<circle cx="' + n1(mp[0] + (r() - .5) * 14) + '" cy="' + n1(mp[1] + (r() - .5) * 10) + '" r="' + n1(1.6 + r() * 2.4) + '" fill="#fffdf6"' + op(.85) + '/>'; } feature('massage', mv, '', [x0 + pw * .72, y0 + 58], pick('massage').label, true); }
    if (pick('swim')) { var sp = inward(nearest(x1, cy), 7), sw = ''; for (var a2 = 0; a2 < 3; a2++) sw += '<path d="M' + n1(sp[0] - 22 - a2 * 22) + ' ' + n1(sp[1] - 15) + ' q-10 15 0 30" stroke="#fffdf6" stroke-width="3" fill="none" stroke-linecap="round" stroke-opacity="' + (.9 - a2 * .22) + '"/>'; feature('swim-jet', sw, '<circle cx="' + n1(sp[0]) + '" cy="' + n1(sp[1]) + '" r="5" fill="#fffaf0" stroke="' + WC.ink + '" stroke-width="1.2"/>', [sp[0] - 46, sp[1] - 32], pick('swim').label, true); }
    if (pick('cleaner')) { var rcx = x0 + pw * .6, rcy = y0 + ph * .64; feature('cleaner', '<rect x="' + n1(rcx - 16) + '" y="' + n1(rcy - 11) + '" width="32" height="22" rx="6" fill="#4b5964"' + op(.6) + '/><rect x="' + n1(rcx - 11) + '" y="' + n1(rcy - 7) + '" width="22" height="14" rx="4" fill="#5cc0dc"' + op(.75) + '/>', box(rcx - 16, rcy - 11, 32, 22, r, { width: .9, amt: .4, color: WC.ink, single: true }), [rcx, rcy - 30], pick('cleaner').label, true); }
    if (pick('lights')) { var col2 = pick('lights').key === 'lights-colour', lv = '', li2 = ''; [.25, .5, .74].forEach(function(f, j){ var lp = inward(nearest(x0 + pw * f, y1), 9); lv += '<circle cx="' + n1(lp[0]) + '" cy="' + n1(lp[1] - 12) + '" r="42" fill="url(#' + uid + (col2 ? 'Hue' + (j % 4) : 'Glow') + ')"/>'; li2 += '<circle cx="' + n1(lp[0]) + '" cy="' + n1(lp[1]) + '" r="4.5" fill="#fffaf0" stroke="' + WC.ink + '" stroke-width="1"/>'; }); feature(pick('lights').key, lv, li2, [x0 + pw * .5, y1 - 52], pick('lights').label, true); }
    if (pick('feature')) { var wp = outward(nearest(x0 + pw * .35, y0), copW * .5); feature('water-feature', '<rect x="' + n1(wp[0] - 32) + '" y="' + n1(wp[1] - 12) + '" width="64" height="18" rx="3" fill="#a3968a"' + op(.7) + '/>', box(wp[0] - 32, wp[1] - 12, 64, 18, r, { width: .9, amt: .4, color: WC.ink, single: true }), [wp[0], wp[1] + 52], pick('feature').label); inPoolC.push('<path d="M' + n1(wp[0] - 24) + ' ' + n1(wp[1] + 6) + ' h48 l6 26 h-60z" fill="#fffdf6"' + op(.55) + '/>'); }
    if (pick('cover')) {
      var ck = pick('cover').key;
      if (ck === 'cover-slatted') { var sl = '<rect x="' + n1(x1 - pw * .3) + '" y="' + n1(y0) + '" width="' + n1(pw * .3) + '" height="' + n1(ph) + '" fill="#eef4f5"' + op(.7) + '/>', sli = ''; for (var k2 = 0; k2 < 16; k2++) sli += line(x1 - pw * .3 + k2 * pw * .3 / 16, y0 + 2, x1 - pw * .3 + k2 * pw * .3 / 16, y1 - 2, r, { width: .6, color: WC.ink, single: true, amt: .4 }); feature(ck, sl, '<g clip-path="url(#' + uid + 'Pool)">' + sli + '</g>' + box(x1 + copW + 4, y0 - 6, 18, ph + 12, r, { width: 1, amt: .5, color: WC.ink, single: true }), [x1 - pw * .15, y0 + 36], pick('cover').label, true); colour.push('<rect x="' + n1(x1 + copW + 4) + '" y="' + n1(y0 - 6) + '" width="18" height="' + n1(ph + 12) + '" rx="4" fill="#c5ced3"' + op(.75) + '/>'); }
      else if (ck === 'cover-pit') { var pitI = box(x1 - 4, y0 - 8, copW + 16, ph + 16, r, { width: 1, amt: .5, color: WC.ink, single: true }); for (var pk = 1; pk * 22 < ph + 16; pk++) pitI += line(x1 - 4, y0 - 8 + pk * 22, x1 + copW + 12, y0 - 8 + pk * 22, r, { width: .6, color: WC.ink, single: true, amt: .3 }); feature(ck, '<rect x="' + n1(x1 - 4) + '" y="' + n1(y0 - 8) + '" width="' + (copW + 16) + '" height="' + n1(ph + 16) + '" rx="3" fill="#d9d1c2"' + op(.85) + '/>', pitI, [x1 + copW + 32, y0 + 24], pick('cover').label); }
      else { var dx = x1 + copW + 12; feature(ck, wcShadowRect(dx, y0 + ph * .03, 24, ph * .94) + '<rect x="' + n1(dx) + '" y="' + n1(y0 + ph * .03) + '" width="24" height="' + n1(ph * .94) + '" rx="11" fill="#b9c6ce"' + op(.8) + '/><rect x="' + n1(dx + 8) + '" y="' + n1(y0 + ph * .06) + '" width="6" height="' + n1(ph * .88) + '" fill="#fffdf6"' + op(.6) + '/>', box(dx, y0 + ph * .03, 24, ph * .94, r, { width: 1, amt: .5, color: WC.ink, single: true }), [dx + 44, y0 + 26], pick('cover').label); }
    }
    if (pick('alarm')) { var ap = outward(nearest(x0 + pw * .92, y1), copW * .5); feature('alarm', '<rect x="' + n1(ap[0] - 7) + '" y="' + n1(ap[1] - 5) + '" width="14" height="10" rx="2" fill="#fffaf0"/><circle cx="' + n1(ap[0]) + '" cy="' + n1(ap[1]) + '" r="2" fill="#d4553f"/>', box(ap[0] - 7, ap[1] - 5, 14, 10, r, { width: .9, amt: .3, color: WC.ink, single: true }), [ap[0] + 22, ap[1] + 24], pick('alarm').label); }
    if (yard) {
      var px = yard.x + 10, py = yard.y + 10, pw2 = yard.w - 20, ph2 = 78;
      var roomC = wcShadowRect(px, py, pw2, ph2) + '<rect x="' + n1(px) + '" y="' + n1(py) + '" width="' + n1(pw2) + '" height="' + ph2 + '" fill="#b98a5e"' + op(.8) + '/><rect x="' + n1(px) + '" y="' + n1(py) + '" width="' + n1(pw2) + '" height="' + n1(ph2 / 2) + '" fill="#8a5f3a"' + op(.3) + '/>';
      var roomI = box(px, py, pw2, ph2, r, { width: 1.1, amt: .5, color: WC.ink, single: true }) + line(px, py + ph2 / 2, px + pw2, py + ph2 / 2, r, { width: 1, color: WC.ink, single: true, amt: .4 });
      for (var pl = 1; pl < 9; pl++) roomI += line(px + pl * pw2 / 9, py + 3, px + pl * pw2 / 9, py + ph2 - 3, r, { width: .5, color: WC.ink, single: true, amt: .4 });
      roomI += '<rect x="' + n1(px + pw2 / 2 - 44) + '" y="' + n1(py + ph2 / 2 - 12) + '" width="88" height="24" rx="2" fill="#fffaf0"/><text x="' + n1(px + pw2 / 2) + '" y="' + n1(py + ph2 / 2 + 5) + '" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="14" fill="' + WC.ink + '">Plant room</text>';
      var pipeTo = outward(nearest(x1, y0 + ph * .2), copW);
      inkL.push('<path d="M' + n1(px) + ' ' + n1(py + ph2 * .8) + ' C' + n1(px - 40) + ' ' + n1(py + ph2) + ' ' + n1(pipeTo[0] + 40) + ' ' + n1(pipeTo[1] - 10) + ' ' + n1(pipeTo[0]) + ' ' + n1(pipeTo[1]) + '" stroke="' + WC.ink + '" stroke-opacity=".55" stroke-width="1" stroke-dasharray="5 5" fill="none"/>');
      feature(pick('filter') ? pick('filter').key : 'plant-room', roomC, roomI, [px + pw2 - 6, py + ph2 + 14], pick('filter') ? pick('filter').label : pick('plant') ? pick('plant').label : 'Plant room');
      var ny = py + ph2 + 26;
      if (pick('heat')) {
        var hk = pick('heat').key, hc, hi;
        if (hk === 'heat-boiler') { hc = wcShadowRect(px + 6, ny, 58, 52) + '<rect x="' + n1(px + 6) + '" y="' + n1(ny) + '" width="58" height="52" rx="4" fill="#efece6"/><circle cx="' + n1(px + 50) + '" cy="' + n1(ny + 12) + '" r="7" fill="#6f7a82"' + op(.6) + '/><rect x="' + n1(px + 14) + '" y="' + n1(ny + 30) + '" width="26" height="6" rx="2" fill="#d4553f"' + op(.6) + '/>'; hi = box(px + 6, ny, 58, 52, r, { width: 1, amt: .4, color: WC.ink, single: true }); }
        else if (hk === 'heat-solar') { hc = ''; hi = ''; for (var sp2 = 0; sp2 < 3; sp2++) { hc += '<rect x="' + n1(px + sp2 * 38) + '" y="' + n1(ny) + '" width="34" height="60" fill="#3a5d93"' + op(.7) + '/>'; hi += box(px + sp2 * 38, ny, 34, 60, r, { width: .9, amt: .4, color: WC.ink, single: true }) + line(px + sp2 * 38, ny + 30, px + sp2 * 38 + 34, ny + 30, r, { width: .6, color: '#fffaf0', single: true, amt: .3 }); } }
        else { hc = wcShadowRect(px + 2, ny, 92, 58) + '<rect x="' + n1(px + 2) + '" y="' + n1(ny) + '" width="92" height="58" rx="5" fill="#eef0f1"/><circle cx="' + n1(px + 48) + '" cy="' + n1(ny + 29) + '" r="21" fill="#5b6871"' + op(.55) + '/>'; hi = box(px + 2, ny, 92, 58, r, { width: 1, amt: .4, color: WC.ink, single: true }) + ink(circlePts(px + 48, ny + 29, 21, 21, 0, Math.PI * 2, 18), true, r, { step: 6, amt: .4, width: .9, color: WC.ink, single: true }) + line(px + 30, ny + 29, px + 66, ny + 29, r, { width: .7, color: WC.ink, single: true, amt: .3 }) + line(px + 48, ny + 11, px + 48, ny + 47, r, { width: .7, color: WC.ink, single: true, amt: .3 }); }
        feature(hk, hc, hi, [px + yard.w - 24, ny + 30], pick('heat').label);
        ny += 86;
      }
      if (pick('auto')) feature('automation', '<rect x="' + n1(px + 8) + '" y="' + n1(ny) + '" width="34" height="56" rx="7" fill="#2d343a"' + op(.75) + '/><rect x="' + n1(px + 11) + '" y="' + n1(ny + 6) + '" width="28" height="42" rx="3" fill="#62c2dc"' + op(.8) + '/>', box(px + 8, ny, 34, 56, r, { width: .9, amt: .3, color: WC.ink, single: true }), [px + 66, ny + 28], pick('auto').label);
    }
    var COMP = { skimmer: 'Skimmer', return: 'Return inlet', light: 'Light', steps: 'Steps', cover: 'Cover pit', drain: 'Main drain', topup: 'Auto top-up', jet: 'Jet' }, seenComp = {};
    (Array.isArray(layout.components) ? layout.components : []).slice(0, 24).forEach(function(cmp){
      var type = String(cmp && cmp.type || ''); if (!COMP[type]) return;
      var px3 = x0 + (Number(cmp.x) - 130) / 540 * pw, py3 = y0 + (Number(cmp.y) - 90) / 290 * ph;
      if (!isFinite(px3) || !isFinite(py3)) return;
      px3 = Math.max(x0 - copW, Math.min(x1 + copW, px3)); py3 = Math.max(y0 - copW, Math.min(y1 + copW, py3));
      var mk = box(px3 - 6, py3 - 6, 12, 12, r, { width: 1, amt: .3, color: WC.ink, single: true });
      if (seenComp[type]) { inkL.push('<g class="pc-sketch-feature" data-sketch-key="comp-' + esc(type) + '-x">' + mk + '</g>'); return; }
      feature('comp-' + type, '<rect x="' + n1(px3 - 6) + '" y="' + n1(py3 - 6) + '" width="12" height="12" fill="#fffaf0"/>', mk, [px3 + 16, py3 - 16], COMP[type]);
      seenComp[type] = legend.length;
    });

    // Terrace life and planted pockets
    colour.push(wcLounger(x0 + 6, y1 + copW + 11, true, '#8a6bc0', r) + wcLounger(x0 + 46, y1 + copW + 11, true, '#8a6bc0', r));
    inkL.push(wcLoungerInk(x0 + 6, y1 + copW + 11, true, r) + wcLoungerInk(x0 + 46, y1 + copW + 11, true, r));
    var tX = tx0 + 62, tY = cy + Math.min(70, ph * .28);
    colour.push('<circle cx="' + n1(tX + 5) + '" cy="' + n1(tY + 6) + '" r="34" fill="' + WC.shadow + '"' + op(.22) + '/><circle cx="' + n1(tX) + '" cy="' + n1(tY) + '" r="16" fill="#b7865a"' + op(.8) + '/>');
    [[0, -27], [0, 27], [-27, 0], [27, 0]].forEach(function(o){ colour.push('<rect x="' + n1(tX + o[0] - 9) + '" y="' + n1(tY + o[1] - 9) + '" width="18" height="18" rx="4" fill="#fffaf0"/>'); inkL.push(box(tX + o[0] - 9, tY + o[1] - 9, 18, 18, r, { width: .8, amt: .3, color: WC.ink, single: true })); });
    inkL.push(ink(circlePts(tX, tY, 16, 16, 0, Math.PI * 2, 14), true, r, { step: 6, amt: .4, width: .9, color: WC.ink, single: true }));
    function bed(bx, by, rx, ry, count){
      colour.push('<path d="' + blob(bx + 6, by + 7, rx, ry, r, .15) + '" fill="' + WC.shadow + '"' + op(.25) + '/><path d="' + blob(bx, by, rx, ry, r, .15) + '" fill="#6f8a55"' + op(.7) + '/>');
      colour.push(wcBoulder(bx - rx * .5, by, Math.min(rx, ry) * .5, r) + wcBoulder(bx - rx * .1, by - ry * .45, Math.min(rx, ry) * .32, r));
      for (var k3 = 0; k3 < count; k3++) { var kk = r(); colour.push(wcPlant(bx + (r() - .25) * rx * 1.1, by + (r() - .5) * ry, 13 + r() * 6, kk < .35 ? 'spiky' : kk < .75 ? 'bloom' : 'shrub', r)); }
      inkL.push(ink(densify(circlePts(bx, by, rx * 1.02, ry * 1.02, .3, Math.PI * 1.6, 14), false, 12), false, r, { step: 12, amt: 1.2, width: .8, color: WC.ink, single: true }));
    }
    bed(tx0 + 66, ty0 + 40, 58, 32, 7);
    bed(x1 - pw * .22, ty1 - 44, 62, 30, 7);
    // Garden border, painted loosely, kept off the paving and the plant yard
    function clear(x, y, pad){ if (x > tx0 - pad && x < tx1 + pad && y > ty0 - pad && y < ty1 + pad) return false; if (yard && x > yard.x - pad && x < yard.x + yard.w + pad && y > yard.y - pad && y < yard.y + yard.h + pad) return false; return y < artB - 4; }
    var garden = [];
    for (var gy2 = vy + 22; gy2 < artB; gy2 += 32) for (var gx2 = vx + 26 + (Math.round((gy2 - vy) / 32) % 2) * 16; gx2 < vr - 10; gx2 += 32) {
      var jx = gx2 + (r() - .5) * 18, jy = gy2 + (r() - .5) * 18; if (!clear(jx, jy, 6)) continue;
      var edge = !clear(jx, jy, 44), kd = r(), size = 20 + r() * 10;
      if (!edge && r() < .1) garden.push(wcBoulder(jx, jy, 16 + r() * 8, r));
      else garden.push(wcPlant(jx, jy, edge ? size * .85 : size, edge ? (kd < .4 ? 'bloom' : kd < .65 ? 'spiky' : 'shrub') : (kd < .15 ? 'bloom' : 'shrub'), r));
      if (r() < .18) inkL.push(ink(circlePts(jx, jy, size * .8, size * .75, r() * 3, r() * 3 + 2.4, 8), false, r, { step: 8, amt: .8, width: .7, color: WC.ink, single: true }).replace('stroke-width="0.7"', 'stroke-width="0.7" stroke-opacity=".5"'));
    }
    // A few flicks of pigment
    var splat = '';
    for (var sp3 = 0; sp3 < 34; sp3++) { var spc = [WC.greens[1], wat[1], WC.blooms[0], WC.stoneGlaze, WC.blooms[1]][sp3 % 5]; splat += '<circle cx="' + n1(vx + 40 + r() * (vw - 80)) + '" cy="' + n1(vy + 30 + r() * (artB - vy - 40)) + '" r="' + n1(.6 + r() * 2.4) + '" fill="' + spc + '"' + op(.35 + r() * .3) + '/>'; }

    // Depth notes, lettered on the coping
    over.push('<g class="pc-sketch-dims" font-family="Georgia,serif" font-style="italic" font-size="15" fill="' + WC.ink + '"><text x="' + n1(x0 + stepsW + 8) + '" y="' + n1(y0 - copW - 10) + '">shallow ' + esc(metres(shallow)) + '</text><text x="' + n1(x1 - 8) + '" y="' + n1(y0 - copW - 10) + '" text-anchor="end">deep ' + esc(metres(deep)) + '</text></g>');
    var placed = [];
    over.push('<g class="pc-sketch-marks">' + marks.map(function(mm){
      var mx2 = Math.max(vx + 40, Math.min(vr - 40, mm.x)), my2 = Math.max(vy + 36, Math.min(artB - 24, mm.y)), tries = 0;
      while (tries++ < 12 && placed.some(function(p){ return Math.hypot(p[0] - mx2, p[1] - my2) < 30; })) { mx2 += 26; if (tries % 3 === 0) { mx2 -= 78; my2 += 28; } }
      placed.push([mx2, my2]);
      return '<g class="pc-sketch-mark" data-sketch-mark="' + mm.n + '"><circle cx="' + n1(mx2) + '" cy="' + n1(my2) + '" r="12" fill="#fffaf0" fill-opacity=".92"/>' + ink(circlePts(mx2, my2, 12, 12, 0, Math.PI * 2, 12), true, r, { step: 6, amt: .4, width: 1.1, color: WC.ink, single: true }) + '<text x="' + n1(mx2) + '" y="' + n1(my2 + 4.5) + '" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="' + WC.ink + '">' + mm.n + '</text></g>';
    }).join('') + '</g>');
    // Lettered in the margin, like a signed sheet
    var who = String(opts.customer || '').trim(); if (who.length > 34) who = who.slice(0, 33) + '…';
    over.push('<g class="pc-sketch-title" fill="' + WC.ink + '"><text x="' + n1(vr - 56) + '" y="' + n1(vb - 50) + '" text-anchor="end" font-family="\'Snell Roundhand\',\'Segoe Script\',\'Brush Script MT\',cursive" font-size="34">Your pool</text>' +
      '<text x="' + n1(vr - 56) + '" y="' + n1(vb - 26) + '" text-anchor="end" font-family="Georgia,serif" font-size="12.5" letter-spacing="1.6">' + esc(((who ? 'DESIGNED FOR ' + who.toUpperCase() + '  ·  ' : '') + metres(L) + ' × ' + metres(Wd) + '  ·  ' + shapeName(layout.shape)).toUpperCase()) + '</text>' +
      '<text x="' + n1(vx + 56) + '" y="' + n1(vb - 26) + '" font-family="Georgia,serif" font-style="italic" font-size="12.5" fill-opacity=".75">' + esc((opts.quoteId ? 'Proposal ' + opts.quoteId + ' · ' : '') + 'an artist’s impression, not to scale') + '</text></g>');

    var svg = '<svg class="pc-sketch pc-sketch-watercolour" viewBox="' + n1(vx) + ' ' + n1(vy) + ' ' + n1(vw) + ' ' + n1(vh) + '" role="img" aria-label="' + esc('Watercolour plan of ' + (who ? who + '’s' : 'your') + ' ' + shapeName(layout.shape).toLowerCase() + ' pool, ' + metres(L) + ' by ' + metres(Wd) + (legend.length ? ', showing ' + legend.map(function(l){ return l.label; }).join(', ') : '')) + '" data-sketch-seed="' + seed + '"><defs>' + defs.join('') + '</defs>' +
      '<rect x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '" fill="' + WC.paper + '"/><rect x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '" filter="url(#' + uid + 'Mottle)"/>' +
      '<g mask="url(#' + uid + 'Fade)"><g class="pc-sketch-terrace" data-sketch-key="coping-' + info.coping + '" filter="url(#' + uid + 'Wc)">' + colour.slice(0, groundEnd).join('') + '</g>' +
      '<g class="pc-sketch-planting" filter="url(#' + uid + 'Wc)">' + colour.slice(groundEnd).join('') + garden.join('') + '</g>' +
      '<g class="pc-sketch-water" data-sketch-key="water-' + info.finish + '" clip-path="url(#' + uid + 'Pool)" filter="url(#' + uid + 'Wc)">' + inPoolC.join('') + '</g>' +
      '<g class="pc-sketch-coping">' + splat + '</g>' +
      '<g class="pc-sketch-ink">' + inkL.join('') + '</g></g>' +
      '<rect x="' + n1(vx) + '" y="' + n1(vy) + '" width="' + n1(vw) + '" height="' + n1(vh) + '" filter="url(#' + uid + 'Paper)"/>' + over.join('') + '</svg>';
    return { svg: svg, legend: legend, finish: info.finish, coping: info.coping, keys: ['water-' + info.finish, 'coping-' + info.coping].concat(legend.map(function(l){ return l.key; })) };
  }
  function shapeName(s){ s = String(s || 'rectangle').toLowerCase(); return ({ rectangle: 'Rectangle', roman: 'Roman end', oval: 'Oval', kidney: 'Kidney', lshape: 'L-shape', 'l-shape': 'L-shape', hopper: 'Rectangle with hopper', custom: 'Freeform' })[s] || 'Rectangle'; }

  root.PoolShedPoolSketch = Object.freeze({ draw: draw, interpret: interpret, version: '1.150.0' });
})(typeof window !== 'undefined' ? window : globalThis);
