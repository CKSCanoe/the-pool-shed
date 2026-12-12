// v1.153 Life in the watercolour painting. A light, transparent layer laid exactly over the painting (same viewBox):
// people in swimwear walking round, jumping in and swimming lengths; a dog trotting round; swallows, butterflies and a
// robin in the garden; dragonflies, ducks, a frog and a kingfisher on a natural pool; and each component working (water
// from the returns, the skimmer drawing in, jets, the waterfall, a robot cleaner, the heat pump fan). "How it works"
// draws the water's journey through the pipes with captions; "Evening" dims the garden and lights the pool.
// The layer uses SVG's own animation, so the painting underneath is never repainted. It starts paused for anyone who
// prefers reduced motion, pauses when off screen, and can be paused with a button.
(function(root){
  'use strict';
  function hash(s){ var h = 2166136261; s = String(s || 'life'); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed){ var a = seed >>> 0; return function(){ a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function n1(v){ return String(Math.round(v * 10) / 10); }
  function f4(v){ return String(Math.round(Math.max(0, Math.min(1, v)) * 10000) / 10000); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var INK = '#4a3f35', SHADOW = '#2e2a4a', FOAM = '#ffffff';

  // ---- Who is in the picture
  var SKINS = Object.freeze({ t1: ['Very light', '#f5d9c6', '#dfb59b'], t2: ['Light', '#ecc3a0', '#d09d79'], t3: ['Medium', '#cf9a6d', '#ad784e'], t4: ['Olive', '#b88357', '#936238'], t5: ['Brown', '#8c5a3a', '#6b4026'], t6: ['Deep brown', '#5d3c29', '#43281a'] });
  var SKIN_KEYS = ['t1', 't2', 't3', 't4', 't5', 't6'];
  var PEOPLE = Object.freeze([['none', 'No one'], ['woman', 'A woman'], ['man', 'A man'], ['couple', 'A couple'], ['two-women', 'Two women'], ['two-men', 'Two men'], ['family', 'A family with children'], ['older', 'An older couple']]);
  var DOGS = Object.freeze([['', 'No dog'], ['golden', 'Golden retriever'], ['black', 'Black labrador'], ['chocolate', 'Chocolate labrador'], ['cream', 'Cream doodle'], ['spaniel', 'Spaniel']]);
  var HAIRS = ['#2a1c13', '#4f321e', '#7c5230', '#b98a4c', '#dcbc78', '#161616', '#9c3b1e'], GREYS = ['#c9c4bc', '#a9a49c', '#e2ded6'];
  var SUITS = ['#e04f6a', '#2f7fd6', '#f2a53a', '#2fa58a', '#7b5cd6', '#1f2b3d', '#e86f3c', '#d94f9a', '#e9c22e'];
  function has(list, v){ for (var i = 0; i < list.length; i++) if (list[i][0] === v) return true; return false; }
  function sceneOf(layout){
    var s = (layout && layout.scene && typeof layout.scene === 'object') ? layout.scene : {};
    return {
      on: s.on !== false,
      people: has(PEOPLE, s.people) ? s.people : 'couple',
      skin: s.skin === 'mixed' || SKINS[s.skin] ? s.skin : 'mixed',
      dog: has(DOGS, s.dog) ? s.dog : '',
      wildlife: s.wildlife !== false,
      working: s.working !== false
    };
  }

  // ---- Choreography: a list of steps becomes one motion path with its timing, so every move is in step.
  function choreo(start, steps){
    var pts = [start], lens = [0], phases = [], t = 0;
    steps.forEach(function(st){
      var l0 = lens[lens.length - 1];
      (st.to || []).forEach(function(p){ var q = pts[pts.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < .4) return; pts.push(p); lens.push(lens[lens.length - 1] + d); });
      var l1 = lens[lens.length - 1], dur = st.dur != null ? st.dur : (l1 - l0) / st.speed;
      phases.push({ kind: st.kind, t0: t, t1: t + Math.max(.05, dur), l0: l0, l1: l1, at: pts[pts.length - 1], splash: st.splash, ripple: st.ripple });
      t += Math.max(.05, dur);
    });
    return { pts: pts, total: lens[lens.length - 1] || 1, D: Math.round(t * 100) / 100, phases: phases };
  }
  function motion(ch, begin){
    var kt = ['0'], kp = [f4(ch.phases[0].l0 / ch.total)];
    ch.phases.forEach(function(ph){ kt.push(f4(ph.t1 / ch.D)); kp.push(f4(ph.l1 / ch.total)); });
    kt[kt.length - 1] = '1';
    // keyTimes must rise; nudge any equal neighbours apart a hair
    for (var i = 1; i < kt.length; i++) if (Number(kt[i]) <= Number(kt[i - 1])) kt[i] = f4(Number(kt[i - 1]) + .0001);
    return '<animateMotion dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" rotate="auto" calcMode="linear" keyTimes="' + kt.join(';') + '" keyPoints="' + kp.join(';') + '" path="M' + ch.pts.map(function(p){ return n1(p[0]) + ' ' + n1(p[1]); }).join('L') + '"/>';
  }
  function showWhen(ch, begin, test){
    var vals = [], kts = [];
    ch.phases.forEach(function(ph){ var v = test(ph.kind) ? 1 : 0; if (vals.length && vals[vals.length - 1] === v) return; vals.push(v); kts.push(f4(ph.t0 / ch.D)); });
    kts[0] = '0';
    return { first: vals[0], anim: vals.length > 1 ? '<animate attributeName="opacity" calcMode="discrete" dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" values="' + vals.join(';') + '" keyTimes="' + kts.join(';') + '"/>' : '' };
  }
  function layer(ch, begin, test, art){ var w = showWhen(ch, begin, test); return w.first === 0 && !w.anim ? '' : '<g opacity="' + w.first + '">' + w.anim + art + '</g>'; }
  // A single event inside an actor's loop: values over [0, 1] given as [time-in-seconds, value] pairs.
  function timed(attr, ch, begin, pairs, extra){
    var kt = [], vals = [];
    pairs.forEach(function(p){ var f = Math.max(0, Math.min(1, p[0] / ch.D)); if (kt.length && f <= Number(kt[kt.length - 1])) f = Number(kt[kt.length - 1]) + .0002; if (f > 1) return; kt.push(f4(f)); vals.push(p[1]); });
    if (kt[0] !== '0') { kt.unshift('0'); vals.unshift(vals[0]); }
    if (kt[kt.length - 1] !== '1') { kt.push('1'); vals.push(vals[vals.length - 1]); }
    return '<animate' + (extra || '') + ' attributeName="' + attr + '" dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" values="' + vals.join(';') + '" keyTimes="' + kt.join(';') + '"/>';
  }
  function splashAt(ch, begin, ph, size, r){
    var x = ph.at[0], y = ph.at[1], t = ph.t1, out = '<g class="life-splash">';
    for (var i = 0; i < 3; i++) { var t0 = t + i * .22; out += '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="1" fill="none" stroke="' + FOAM + '" stroke-width="' + n1(2.2 - i * .5) + '" opacity="0">' + timed('r', ch, begin, [[t0, 1], [t0 + 1.5, size * (1.1 + i * .45)]]) + timed('opacity', ch, begin, [[t0 - .01, 0], [t0, .95], [t0 + 1.5, 0]]) + '</circle>'; }
    for (var d = 0; d < 9; d++) { var a = d / 9 * Math.PI * 2 + r() * .4, rr = size * (.5 + r() * .45); out += '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(1.2 + r() * 1.2) + '" fill="' + FOAM + '" opacity="0">' + timed('cx', ch, begin, [[t, x], [t + .6, x + Math.cos(a) * rr]]) + timed('cy', ch, begin, [[t, y], [t + .6, y + Math.sin(a) * rr]]) + timed('opacity', ch, begin, [[t - .01, 0], [t, 1], [t + .65, 0]]) + '</circle>'; }
    return out + '</g>';
  }

  // ---- Artwork. Every figure faces right (+x) and is turned along its path. 16 units ≈ 0.45 m (shoulder width).
  function person(o){
    var S = o.skin[1], SD = o.skin[2], H = o.hair, U = o.suit, wd = o.child ? .62 : o.older ? 1.05 : .86;
    var shadow = '<ellipse cx="-3" cy="3.6" rx="7.5" ry="9.6" fill="' + SHADOW + '" fill-opacity=".17"/>';
    var limb = function(cx, cy, rx, ry, fill, vals, d){ return '<g><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"/>' + (vals ? '<animateTransform attributeName="transform" type="translate" values="' + vals + '" dur="' + (d || wd) + 's" repeatCount="indefinite"/>' : '') + '</g>'; };
    var hair = o.style === 'long' ? '<ellipse cx="-2.3" rx="5.3" ry="4.5" fill="' + H + '"/><circle cx=".9" r="3.8" fill="' + H + '"/>' : o.style === 'bun' ? '<circle cx=".9" r="3.8" fill="' + H + '"/><circle cx="-3.5" r="2.15" fill="' + H + '"/>' : o.style === 'bald' ? '<path d="M-3.2 -2.2 A3.8 3.8 0 0 0 -3.2 2.2" stroke="' + H + '" stroke-width="1.6" fill="none"/>' : o.style === 'crop' ? '<circle cx=".7" r="3.65" fill="' + H + '" fill-opacity=".9"/>' : '<circle cx="1" r="3.8" fill="' + H + '"/>';
    var torso = o.sex === 'm' ? '<ellipse cx="-1.5" rx="4.4" ry="6.6" fill="' + U + '"/><ellipse rx="4.4" ry="7.4" fill="' + S + '"/><ellipse cx="-1.6" rx="2.4" ry="6" fill="' + SD + '" fill-opacity=".35"/>'
      : '<ellipse rx="4.4" ry="7.4" fill="' + S + '"/><ellipse cx="-.6" rx="4" ry="5.9" fill="' + U + '"/><path d="M1.4 -5.4 L-.6 -4.6 M1.4 5.4 L-.6 4.6" stroke="' + U + '" stroke-width="1"/>';
    var glaze = '<ellipse cx="1" cy="-2" rx="2.2" ry="3.4" fill="#ffffff" fill-opacity=".17"/>';
    var head = '<circle cx="1.8" r="4" fill="' + S + '"/>' + hair;
    var pen = '<g fill="none" stroke="' + INK + '" stroke-opacity=".5" stroke-width=".45"><ellipse rx="4.5" ry="7.5"/><circle cx="1.8" r="4.05"/></g>';
    var walk = shadow + limb(0, -3.3, 3.3, 1.9, S, '5 0;-5 0;5 0') + limb(0, 3.3, 3.3, 1.9, S, '-5 0;5 0;-5 0') + limb(0, -8.4, 4.2, 2.1, S, '-3.5 0;3.5 0;-3.5 0') + limb(0, 8.4, 4.2, 2.1, S, '3.5 0;-3.5 0;3.5 0') + torso + glaze + head + pen;
    var stand = shadow + limb(0, -8.4, 3.6, 2.1, S) + limb(0, 8.4, 3.6, 2.1, S) + torso + glaze + head + pen;
    var dive = shadow + limb(-6.5, -2.6, 3.2, 1.8, S) + limb(-6.5, 2.6, 3.2, 1.8, S) + torso + limb(8.5, -2.3, 5.4, 1.8, S) + limb(8.5, 2.3, 5.4, 1.8, S) + glaze + head + pen;
    var cap = o.cap || H;
    var crawl = '<ellipse cx="-9" rx="12" ry="4.2" fill="' + S + '" fill-opacity=".38"/><ellipse cx="-4.5" rx="4" ry="4" fill="' + U + '" fill-opacity=".5"/>' +
      '<path d="M3 -5.5 L-23 -14 M3 5.5 L-23 14" stroke="' + FOAM + '" stroke-opacity=".42" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
      '<circle cx="-21" cy="-2" r="1.7" fill="' + FOAM + '"><animate attributeName="opacity" values=".15;.9;.15" dur=".5s" repeatCount="indefinite"/></circle><circle cx="-21" cy="2" r="1.7" fill="' + FOAM + '"><animate attributeName="opacity" values=".9;.15;.9" dur=".5s" repeatCount="indefinite"/></circle>' +
      '<g><ellipse cx="9" cy="-3.8" rx="6.2" ry="1.7" fill="' + S + '"/><circle cx="15.6" cy="-3.8" r="1.9" fill="' + FOAM + '" fill-opacity=".85"/><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.42;.5;.92;1" dur="1.2s" repeatCount="indefinite"/></g>' +
      '<g opacity="0"><ellipse cx="9" cy="3.8" rx="6.2" ry="1.7" fill="' + S + '"/><circle cx="15.6" cy="3.8" r="1.9" fill="' + FOAM + '" fill-opacity=".85"/><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.42;.5;.92;1" dur="1.2s" repeatCount="indefinite"/></g>' +
      '<circle cx="3" r="3.9" fill="' + cap + '"/><circle cx="3" r="6.2" fill="none" stroke="' + FOAM + '" stroke-opacity=".38" stroke-width=".9"/>';
    var sweep = function(sign){ return '<g><ellipse cx="6" cy="' + (sign * 3.2) + '" rx="5" ry="1.6" fill="' + S + '" fill-opacity=".85"/><animateTransform attributeName="transform" type="rotate" values="0;' + (sign * 38) + ';0" dur="1.7s" repeatCount="indefinite"/></g>'; };
    var breast = '<circle r="5" fill="none" stroke="' + FOAM + '" stroke-width="1.1"><animate attributeName="r" values="5;14" dur="1.7s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".6;0" dur="1.7s" repeatCount="indefinite"/></circle>' +
      '<ellipse cx="-6" rx="8" ry="4.4" fill="' + S + '" fill-opacity=".36"/><ellipse cx="-3" rx="3.6" ry="3.8" fill="' + U + '" fill-opacity=".45"/>' + sweep(-1) + sweep(1) +
      '<g><circle cx="2.4" r="4" fill="' + S + '"/>' + hair.replace(/cx="(-?[\d.]+)"/, function(m, v){ return 'cx="' + (Number(v) + .6) + '"'; }) + '<animateTransform attributeName="transform" type="translate" values="0 0;1.2 0;0 0" dur="1.7s" repeatCount="indefinite"/></g>';
    return { walk: walk, stand: stand, dive: dive, crawl: crawl, breast: breast };
  }
  var DOG_COLOURS = { golden: ['#d9a35a', '#b07834', '#f2d7a2'], black: ['#33302d', '#181614', '#57524d'], chocolate: ['#6d4329', '#4a2b19', '#8f5f3e'], cream: ['#ecd8b2', '#c9ab7e', '#f9eed6'], spaniel: ['#f3ece2', '#8a4a28', '#fffaf3'] };
  function dog(kind){
    var c = DOG_COLOURS[kind] || DOG_COLOURS.golden, C = c[0], D = c[1], L = c[2];
    var leg = function(x, y, vals){ return '<g><ellipse cx="' + x + '" cy="' + y + '" rx="2.6" ry="1.7" fill="' + D + '"/>' + (vals ? '<animateTransform attributeName="transform" type="translate" values="' + vals + '" dur=".42s" repeatCount="indefinite"/>' : '') + '</g>'; };
    var tail = function(d){ return '<g transform="translate(-13 0)"><path d="M0 0 Q-6 -1 -11 -3.5" stroke="' + (kind === 'spaniel' ? D : C) + '" stroke-width="3" fill="none" stroke-linecap="round"/><animateTransform attributeName="transform" type="rotate" additive="sum" values="-28;28;-28" dur="' + d + 's" repeatCount="indefinite"/></g>'; };
    var patches = kind === 'spaniel' ? '<ellipse cx="4" cy="-1.5" rx="4" ry="3" fill="' + D + '"/><ellipse cx="-7" cy="2" rx="3.4" ry="2.6" fill="' + D + '"/>' : '<ellipse cx="-1" rx="10" ry="2.6" fill="' + D + '" fill-opacity=".3"/>';
    var body = '<ellipse rx="13.5" ry="5.8" fill="' + C + '"/>' + patches + (kind === 'cream' ? '<g fill="' + L + '" fill-opacity=".7"><circle cx="-6" cy="-2" r="1.6"/><circle cx="2" cy="2.4" r="1.5"/><circle cx="7" cy="-1.6" r="1.4"/><circle cx="-2" cy="-3" r="1.3"/></g>' : '');
    var head = function(nod){ return '<g><ellipse cx="15" rx="5" ry="4.3" fill="' + C + '"/><ellipse cx="19.6" rx="2.8" ry="2.1" fill="' + L + '"/><circle cx="22" r="1" fill="#1a1412"/><ellipse cx="13.6" cy="-4.4" rx="2.9" ry="1.7" fill="' + D + '"/><ellipse cx="13.6" cy="4.4" rx="2.9" ry="1.7" fill="' + D + '"/>' + (nod ? '<animateTransform attributeName="transform" type="translate" values="0 0;2 0;0 0" dur=".9s" repeatCount="indefinite"/>' : '') + '</g>'; };
    var shadow = '<ellipse cx="-2" cy="3.6" rx="15" ry="7" fill="' + SHADOW + '" fill-opacity=".16"/>', pen = '<g fill="none" stroke="' + INK + '" stroke-opacity=".45" stroke-width=".45"><ellipse rx="13.6" ry="5.9"/><ellipse cx="15" rx="5.1" ry="4.4"/></g>';
    return {
      walk: shadow + leg(8, -4.6, '3 0;-3 0;3 0') + leg(8, 4.6, '-3 0;3 0;-3 0') + leg(-8, -4.6, '-3 0;3 0;-3 0') + leg(-8, 4.6, '3 0;-3 0;3 0') + tail(.38) + body + head(false) + pen,
      stand: shadow + leg(8, -4.6) + leg(8, 4.6) + leg(-8, -4.6) + leg(-8, 4.6) + tail(.5) + body + head(true) + pen
    };
  }
  function swallow(){
    var wing = function(s){ return '<path d="M1 0 Q-2 ' + (s * -8) + ' -9 ' + (s * -14) + ' Q-1 ' + (s * -8) + ' 3.5 ' + (s * -1) + 'Z" fill="#1f2a44"/>'; };
    return '<g><g>' + wing(1) + wing(-1) + '<animateTransform attributeName="transform" type="scale" values="1 1;1 .3;1 1" dur=".3s" repeatCount="indefinite"/></g><path d="M-3 0 L-12 -3 M-3 0 L-12 3" stroke="#1f2a44" stroke-width="1.3" fill="none"/><ellipse rx="5" ry="1.8" fill="#24314f"/><circle cx="4.6" r="1.9" fill="#24314f"/><circle cx="5.6" cy=".4" r=".8" fill="#b8402a"/><ellipse cx="0" cy=".2" rx="3" ry=".8" fill="#f2ebe0" fill-opacity=".7"/></g>';
  }
  var BUTTERFLIES = [['#e2502e', '#2a2420'], ['#f7f3e8', '#3a3a3a'], ['#f0dd5c', '#c9b436'], ['#a8332c', '#2b2420']];
  function butterfly(i){
    var c = BUTTERFLIES[i % BUTTERFLIES.length], w = function(s){ return '<ellipse cx="1.6" cy="' + (s * 3.6) + '" rx="3" ry="4" fill="' + c[0] + '" transform="rotate(' + (s * -20) + ' 1.6 ' + (s * 3.6) + ')"/><ellipse cx="-1.8" cy="' + (s * 3) + '" rx="2.3" ry="3" fill="' + c[0] + '"/><circle cx="2.4" cy="' + (s * 5.4) + '" r="1" fill="' + c[1] + '"/>'; };
    return '<g><g>' + w(1) + w(-1) + '<animateTransform attributeName="transform" type="scale" values="1 1;1 .22;1 1" dur=".24s" repeatCount="indefinite"/></g><path d="M-3.5 0 H3.5" stroke="#2a2420" stroke-width="1.1" stroke-linecap="round"/></g>';
  }
  function robin(){ return '<g><ellipse cx="-1" cy="2.4" rx="4.6" ry="3.4" fill="' + SHADOW + '" fill-opacity=".15"/><path d="M-4 0 L-8 -1.6 L-8 1.6Z" fill="#6f5640"/><ellipse rx="4.2" ry="3" fill="#8a6b4a"/><ellipse cx="2" rx="2.4" ry="2.4" fill="#e0662f"/><circle cx="3.4" r="2.1" fill="#8a6b4a"/><path d="M5.2 0 L6.8 0" stroke="#3a2a1c" stroke-width=".8"/></g>'; }
  function dragonfly(blue){
    var col = blue ? '#3a8fd8' : '#d64a2a', w = function(x, y){ return '<ellipse cx="' + x + '" cy="' + y + '" rx="1.4" ry="5.6" fill="#ffffff" fill-opacity=".55" stroke="' + INK + '" stroke-opacity=".3" stroke-width=".3"/>'; };
    return '<g><g>' + w(2, -5.6) + w(2, 5.6) + w(-.8, -5.2) + w(-.8, 5.2) + '<animate attributeName="opacity" values="1;.45;1" dur=".09s" repeatCount="indefinite"/></g><path d="M-10 0 H5" stroke="' + col + '" stroke-width="1.5" stroke-linecap="round"/><circle cx="5.6" r="1.6" fill="' + col + '"/></g>';
  }
  function duck(male){
    var body = male ? '#a9a39a' : '#9a7a55', head = male ? '#2f6b3f' : '#8a6a46';
    return '<g><path d="M4 -5 L-18 -12 M4 5 L-18 12" stroke="' + FOAM + '" stroke-opacity=".45" stroke-width="1.1" fill="none"/><circle r="9" fill="none" stroke="' + FOAM + '" stroke-width=".9"><animate attributeName="r" values="8;16" dur="2.2s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".5;0" dur="2.2s" repeatCount="indefinite"/></circle>' +
      '<ellipse rx="9" ry="5" fill="' + body + '"/><path d="M-6 -3.5 Q-1 -1 3 -3.6 M-6 3.5 Q-1 1 3 3.6" stroke="' + (male ? '#6d5a48' : '#6b5134') + '" stroke-width="1.2" fill="none"/><path d="M-8.6 -1.4 L-11.5 0 L-8.6 1.4Z" fill="' + (male ? '#2b2b2b' : '#5a4430') + '"/>' +
      (male ? '<ellipse cx="4.6" rx="2" ry="3.6" fill="#7a4a34"/><path d="M6 -2.8 A3.4 3.4 0 0 1 6 2.8" stroke="#ffffff" stroke-width=".9" fill="none"/>' : '') + '<circle cx="7.6" r="3.2" fill="' + head + '"/><ellipse cx="11.2" rx="2.3" ry="1.2" fill="' + (male ? '#e8c23a' : '#d9883a') + '"/>' +
      '<animateTransform attributeName="transform" type="rotate" values="-3;3;-3" dur="2.4s" repeatCount="indefinite"/></g>';
  }
  function frog(){ return '<g><ellipse cx="-3.5" cy="-3" rx="2.6" ry="1.4" fill="#4f8a3a"/><ellipse cx="-3.5" cy="3" rx="2.6" ry="1.4" fill="#4f8a3a"/><ellipse rx="4.6" ry="3.7" fill="#6ea64c"/><circle cx="-1" cy="-1" r=".8" fill="#3d6a2c"/><circle cx="-2" cy="1.4" r=".7" fill="#3d6a2c"/><circle cx="2.8" cy="-1.9" r="1.2" fill="#8cc061"/><circle cx="2.8" cy="1.9" r="1.2" fill="#8cc061"/><circle cx="3.1" cy="-1.9" r=".5" fill="#1a1a1a"/><circle cx="3.1" cy="1.9" r=".5" fill="#1a1a1a"/></g>'; }
  function kingfisher(){ var w = function(s){ return '<path d="M1 0 Q-1 ' + (s * -6) + ' -5 ' + (s * -9) + ' Q0 ' + (s * -5) + ' 3 ' + (s * -1) + 'Z" fill="#1688c9"/>'; }; return '<g><g>' + w(1) + w(-1) + '<animateTransform attributeName="transform" type="scale" values="1 1;1 .25;1 1" dur=".12s" repeatCount="indefinite"/></g><ellipse rx="4.8" ry="2" fill="#1a8fd0"/><ellipse cx="1" cy=".6" rx="2.6" ry="1" fill="#e8823a"/><circle cx="4.4" r="2.1" fill="#1677b0"/><path d="M6.2 0 L10 0" stroke="#222222" stroke-width="1" stroke-linecap="round"/></g>'; }
  function bee(){ return '<g><ellipse cx="0" cy="-2" rx="1.6" ry="2.2" fill="#ffffff" fill-opacity=".6"><animate attributeName="opacity" values="1;.3;1" dur=".08s" repeatCount="indefinite"/></ellipse><ellipse cx="0" cy="2" rx="1.6" ry="2.2" fill="#ffffff" fill-opacity=".6"/><ellipse rx="2.4" ry="1.5" fill="#e8b92e"/><path d="M-.8 -1.4 V1.4 M.8 -1.4 V1.4" stroke="#2a2420" stroke-width=".6"/></g>'; }

  // ---- The whole layer
  function build(g){
    var sc = sceneOf(g.layout), B = g.box, x0 = B.x0, y0 = B.y0, x1 = B.x1, y1 = B.y1, cx = B.cx, cy = B.cy, pw = x1 - x0, ph = y1 - y0;
    if (!sc.on) return '';
    var r = rng(hash(g.seed + '|life')), ppm = g.ppm, s = Math.max(1.1, Math.min(2.8, ppm * .45 / 16 * 1.25)), samples = g.samples, N = samples.length;
    var T = g.terr, inT = function(p, pad){ return [Math.max(T[0] + pad, Math.min(T[2] - pad, p[0])), Math.max(T[1] + pad, Math.min(T[3] - pad, p[1]))]; };
    // A point on a ring round the pool, stepped aside from flower beds, trees and buildings so nobody walks through them.
    var avoid = g.avoid || [], blocked = function(p){ for (var a = 0; a < avoid.length; a++) { var o = avoid[a], dx = (p[0] - o.x) / (o.rx + 14), dy = (p[1] - o.y) / (o.ry + 14); if (dx * dx + dy * dy < 1) return true; } return false; };
    var ring = function(i, off){ var j = ((i % N) + N) % N, p = inT(g.outward(j, off), 8); if (!avoid.length || !blocked(p)) return p;
      for (var k = 1; k <= 12; k++) { var near = off - k * 6, far = off + k * 8; if (near > g.copW + 6) { var q = inT(g.outward(j, near), 8); if (!blocked(q)) return q; } var q2 = inT(g.outward(j, far), 8); if (!blocked(q2)) return q2; }
      return inT(g.outward(j, g.copW + 8), 8); };
    var walkOff = g.copW * .55 + 2, dogOff = g.copW + Math.max(26, .9 * ppm);
    function around(a, b, off, dir){ var out = [], n = ((b - a) % N + N) % N; if (dir < 0) n = N - n; if (dir == null && n > N / 2) { dir = -1; n = N - n; } else if (dir == null) dir = 1; for (var k = 1; k <= n; k += 2) out.push(ring(a + dir * k, off)); out.push(ring(b, off)); return out; }
    var hooks = g.hooks || [], hookOf = function(t){ for (var i = 0; i < hooks.length; i++) if (hooks[i].t === t) return hooks[i]; return null; };
    var defs = [], parts = { comps: [], people: [], animals: [], wild: [], works: [], dusk: [] }, uid = g.uid + 'L';
    var walkSpeed = 1.15 * ppm, swimSpeed = .95 * ppm;
    // Where swimmers get out: steps, a ladder, a swim entry strip, else the middle of the shallow end.
    var exitHook = hookOf('steps') || hookOf('swimentry') || hookOf('ladder');
    var hop = g.hopper || null, shallowMid = hop ? hop.shallowMid : [x0, cy]; // a hopper pool's deep end can be at any wall
    var exitI = exitHook ? g.nearest(exitHook.x, exitHook.y) : g.nearest(shallowMid[0], shallowMid[1]);
    var swimZone = function(p){ return !g.nat || g.nat.zoneOf(p[0], p[1]) === 's'; };
    var inWater = function(i, d){ return g.inward(((i % N) + N) % N, d); };
    if (g.nat) { var best = null; for (var q = 0; q < N; q += 2) { var ip = inWater(q, 1.1 * ppm); if (swimZone(ip)) { var sc2 = Math.hypot(samples[q][0] - x0, samples[q][1] - y1); if (!best || sc2 < best[1]) best = [q, sc2]; } } if (best && !(exitHook && swimZone(inWater(exitI, .9 * ppm)))) exitI = best[0]; }
    var deepI = hop ? (hop.horiz ? g.nearest(hop.centre[0], y1) : g.nearest(x1, hop.centre[1])) : g.nearest(x1 - pw * .16, y1), sideI = g.nearest(cx, y1), farI = hop ? (hop.horiz ? g.nearest(hop.centre[0], y0) : g.nearest(x0, hop.centre[1])) : g.nearest(x1 - pw * .2, y0);
    if (g.nat) { [deepI, sideI, farI].forEach(function(v, idx){ var tries = 0, i2 = v; while (!swimZone(inWater(i2, ppm)) && tries++ < N) i2 = (i2 + 3) % N; if (idx === 0) deepI = i2; else if (idx === 1) sideI = i2; else farI = i2; }); }
    var loungeHook = hookOf('lounger'), tableHook = hookOf('table');
    var homeA = loungeHook ? g.nearest(loungeHook.x, loungeHook.y) : g.nearest(x0 + pw * .1, y1), homeB = tableHook ? g.nearest(tableHook.x, tableHook.y) : g.nearest(x0, cy - ph * .2);

    // --- People
    var skinPick = function(i){ return SKINS[sc.skin === 'mixed' ? SKIN_KEYS[(hash(g.seed) + i * 2) % SKIN_KEYS.length] : sc.skin]; };
    var suit = function(i){ return SUITS[(hash(g.seed) + i * 3) % SUITS.length]; }, hairC = function(i){ return HAIRS[(hash(g.seed + 'h') + i * 2) % HAIRS.length]; };
    var cast = [], P = sc.people;
    var mk = function(sex, i, extra){ var o = { sex: sex, skin: skinPick(i), hair: hairC(i), suit: suit(i), style: sex === 'f' ? ['long', 'bun', 'long', 'crop'][i % 4] : ['short', 'crop', 'short'][i % 3] }; for (var k in extra) o[k] = extra[k]; return o; };
    if (P === 'woman') cast = [mk('f', 0, { role: 'jump' })];
    else if (P === 'man') cast = [mk('m', 0, { role: 'jump' })];
    else if (P === 'couple') cast = [mk('f', 0, { role: 'jump' }), mk('m', 1, { role: 'lengths' })];
    else if (P === 'two-women') cast = [mk('f', 0, { role: 'jump' }), mk('f', 1, { role: 'lengths', style: 'bun' })];
    else if (P === 'two-men') cast = [mk('m', 0, { role: 'jump' }), mk('m', 1, { role: 'lengths' })];
    else if (P === 'family') cast = [mk('f', 0, { role: 'lengths' }), mk('m', 1, { role: 'jump' }), mk('f', 2, { role: 'kid', child: true, style: 'bun' }), mk('m', 3, { role: 'kid', child: true, style: 'short', late: true })];
    else if (P === 'older') cast = [mk('f', 0, { role: 'gentle', older: true, hair: GREYS[0], style: 'bun', cap: '#f2ede4' }), mk('m', 1, { role: 'gentle', older: true, hair: GREYS[1], style: 'bald', late: true })];
    var poseT = 0;
    cast.forEach(function(o, idx){
      var art = person(o), k = s * (o.child ? .72 : 1), sp = walkSpeed * (o.child ? 1.25 : o.older ? .75 : 1), start = ring(o.role === 'lengths' || o.role === 'gentle' && o.late ? homeB : homeA, walkOff + (idx % 2) * 6);
      var steps = [], edgeI, jumpTo, ch, swimPts;
      if (o.role === 'jump' || o.role === 'kid') {
        edgeI = o.role === 'kid' ? (sideI + (o.late ? 5 : 0)) % N : deepI;
        var startI = o.role === 'kid' ? homeB : homeA;
        jumpTo = inWater(edgeI, (o.role === 'kid' ? .9 : 1.25) * ppm);
        steps.push({ kind: 'stand', dur: o.late ? 2.4 : 1.6 });
        steps.push({ kind: 'walk', to: around(startI, edgeI, walkOff).concat([g.outward(edgeI, 3)]), speed: sp });
        steps.push({ kind: 'stand', dur: o.role === 'kid' ? .7 : 1.3 });
        steps.push({ kind: 'jump', to: [jumpTo], dur: o.role === 'kid' ? .6 : .75, splash: true });
        if (o.role === 'kid') { var c0 = jumpTo, play = []; for (var a = 1; a <= 7; a++) { var ang = a / 7 * Math.PI * 2, p = [c0[0] + Math.cos(ang) * .8 * ppm, c0[1] - .6 * ppm + Math.sin(ang) * .6 * ppm]; play.push(g.inPool(p[0], p[1]) ? p : c0); } steps.push({ kind: 'breast', to: play, speed: .45 * ppm }); }
        swimPts = [inWater(exitI, .9 * ppm)];
        steps.push({ kind: o.role === 'kid' ? 'breast' : 'crawl', to: swimPts, speed: o.role === 'kid' ? .6 * ppm : swimSpeed });
        steps.push({ kind: 'stand', dur: .5 });
        steps.push({ kind: 'walk', to: [g.outward(exitI, 3)], dur: 1.4 });
        steps.push({ kind: 'walk', to: around(exitI, startI, walkOff).concat([start]), speed: sp });
        steps.push({ kind: 'stand', dur: 2.2 });
      } else {
        // lengths (or a gentle swim): in by the steps, swim up and back, out by the steps
        var homeI = homeB, laneY = g.nat ? null : cy + (o.role === 'gentle' ? (o.late ? .14 : -.14) : .12) * ph;
        var inAt = inWater(exitI, .9 * ppm), lane = function(fx){ var p = [x0 + pw * fx, laneY]; if (g.nat) { var ii = g.nearest(x0 + pw * fx, cy), q2 = [ (samples[ii][0] + cx) / 2, cy + (o.late ? 14 : -14) ]; p = q2; } return g.inPool(p[0], p[1]) ? p : [cx, cy]; };
        var farX = g.nat ? (swimZone([x1 - pw * .12, cy]) ? .88 : .12) : .9, nearX = g.nat ? (farX > .5 ? .55 : .45) : .1;
        if (g.nat) { nearX = 0; for (var fx = .1; fx < .9; fx += .05) if (swimZone([x0 + pw * fx, cy])) { if (!nearX) nearX = fx; } }
        steps.push({ kind: 'stand', dur: o.late ? 3 : 1.2 });
        steps.push({ kind: 'walk', to: around(homeI, exitI, walkOff).concat([g.outward(exitI, 3)]), speed: sp });
        steps.push({ kind: 'walk', to: [inAt], dur: 1.8, ripple: true });
        var laps = o.role === 'gentle' ? 1 : 2, st2 = o.role === 'gentle' ? 'breast' : 'crawl', pts2 = [];
        for (var l = 0; l < laps; l++) pts2.push(lane(farX), lane(nearX || .2));
        steps.push({ kind: st2, to: pts2.concat([inAt]), speed: swimSpeed * (o.role === 'gentle' ? .6 : 1) });
        steps.push({ kind: 'walk', to: [g.outward(exitI, 3)], dur: 1.6 });
        steps.push({ kind: 'walk', to: around(exitI, homeI, walkOff).concat([start]), speed: sp });
        steps.push({ kind: 'stand', dur: 2.6 });
      }
      ch = choreo(start, steps);
      var begin = -((idx * 7.3 + (o.late ? 3.1 : 0)) % ch.D);
      if (idx === 0) { var jp = ch.phases.filter(function(p){ return p.kind === 'jump'; })[0]; poseT = jp ? (jp.t0 + jp.t1 * 2) / 3 : ch.D * .3; }
      var jumpScale = '';
      ch.phases.forEach(function(ph){ if (ph.kind === 'jump') jumpScale = '<animateTransform attributeName="transform" type="scale" dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" values="1;1;1.5;.82;1;1" keyTimes="0;' + f4(ph.t0 / ch.D) + ';' + f4((ph.t0 + ph.t1) / 2 / ch.D) + ';' + f4(ph.t1 / ch.D) + ';' + f4(ph.t1 / ch.D + .0004) + ';1"/>'; });
      var body = layer(ch, begin, function(k2){ return k2 === 'walk'; }, art.walk) + layer(ch, begin, function(k2){ return k2 === 'stand'; }, art.stand) + layer(ch, begin, function(k2){ return k2 === 'jump'; }, art.dive) + layer(ch, begin, function(k2){ return k2 === 'crawl'; }, art.crawl) + layer(ch, begin, function(k2){ return k2 === 'breast'; }, art.breast);
      parts.people.push('<g class="life-person" data-life-who="' + (o.child ? 'child' : o.sex === 'f' ? 'woman' : 'man') + '">' + motion(ch, begin) + '<g>' + jumpScale + '<g transform="scale(' + n1(k * 100) / 100 + ')">' + body + '</g></g></g>');
      ch.phases.forEach(function(ph){ if (ph.splash) parts.people.push(splashAt(ch, begin, ph, 1.1 * ppm * (o.child ? .7 : 1), r)); if (ph.ripple) parts.people.push('<circle cx="' + n1(ph.at[0]) + '" cy="' + n1(ph.at[1]) + '" r="2" fill="none" stroke="' + FOAM + '" stroke-width="1.4" opacity="0">' + timed('r', ch, begin, [[ph.t1 - .6, 2], [ph.t1 + 1.2, .8 * ppm]]) + timed('opacity', ch, begin, [[ph.t1 - .61, 0], [ph.t1 - .6, .8], [ph.t1 + 1.2, 0]]) + '</circle>'); });
    });

    // --- The dog trots round, stops to sniff, looks at the water
    if (sc.dog) {
      var dA = dog(sc.dog), d0 = (homeA + Math.floor(N * .55)) % N, dStart = ring(d0, dogOff), dsp = 1.35 * ppm, quarter = Math.floor(N / 3);
      var dch = choreo(dStart, [{ kind: 'walk', to: around(d0, d0 + quarter, dogOff, 1), speed: dsp }, { kind: 'stand', dur: 2.6 }, { kind: 'walk', to: around(d0 + quarter, d0 + 2 * quarter, dogOff, 1), speed: dsp }, { kind: 'walk', to: [g.outward((d0 + 2 * quarter) % N, g.copW + 6)], dur: 1 }, { kind: 'stand', dur: 2.4 }, { kind: 'walk', to: [ring(d0 + 2 * quarter, dogOff)].concat(around(d0 + 2 * quarter, d0, dogOff, 1)), speed: dsp }, { kind: 'stand', dur: 1.8 }]);
      parts.animals.push('<g class="life-dog" data-life-dog="' + esc(sc.dog) + '">' + motion(dch, -4) + '<g transform="scale(' + n1(s * 100) / 100 + ')">' + layer(dch, -4, function(k2){ return k2 === 'walk'; }, dA.walk) + layer(dch, -4, function(k2){ return k2 === 'stand'; }, dA.stand) + '</g></g>');
    }

    // --- Wildlife (outdoors only)
    var A = g.art, garden = function(){ for (var t = 0; t < 40; t++) { var p = [A[0] + 30 + r() * (A[2] - A[0] - 60), A[1] + 30 + r() * (A[3] - A[1] - 60)]; if (p[0] > T[0] - 14 && p[0] < T[2] + 14 && p[1] > T[1] - 14 && p[1] < T[3] + 14) continue; if (g.yard && p[0] > g.yard.x - 10 && p[0] < g.yard.x + g.yard.w + 10 && p[1] > g.yard.y - 10 && p[1] < g.yard.y + g.yard.h + 10) continue; return p; } return [A[0] + 40, A[1] + 40]; };
    function flyer(art, pts, speed, size, idle, begin, cls, shadow){
      var ch2 = choreo(pts[0], [{ kind: 'fly', to: pts.slice(1), speed: speed }, { kind: 'rest', dur: idle }]);
      var vis = showWhen(ch2, begin, function(k2){ return k2 === 'fly'; });
      var g2 = '<g class="' + cls + '" opacity="' + vis.first + '">' + vis.anim + motion(ch2, begin) + '<g transform="scale(' + n1(size * 100) / 100 + ')">' + art + '</g></g>';
      if (shadow) { var sh = pts.map(function(p){ return [p[0] + shadow[0], p[1] + shadow[1]]; }), chs = choreo(sh[0], [{ kind: 'fly', to: sh.slice(1), speed: speed }, { kind: 'rest', dur: idle }]); chs.D = ch2.D; var vs = showWhen(chs, begin, function(k2){ return k2 === 'fly'; }); g2 = '<g class="' + cls + '-shadow" opacity="' + vs.first + '">' + vs.anim + motion(chs, begin) + '<g transform="scale(' + n1(size * 100) / 100 + ')"><ellipse rx="6" ry="2" fill="' + SHADOW + '" fill-opacity=".12"/></g></g>' + g2; }
      return { svg: g2, ch: ch2 };
    }
    if (sc.wildlife && !g.indoor) {
      var VX = g.vb[0], VY = g.vb[1], VW = g.vb[2], VH = g.vb[3];
      // swallows sweep across the garden; one skims the pool to drink
      for (var b = 0; b < 3; b++) {
        var yA = VY + VH * (.15 + r() * .55), yB = VY + VH * (.15 + r() * .55), from = [VX - 40, yA], to = [VX + VW + 40, yB], mid = [VX + VW * (.35 + r() * .3), (yA + yB) / 2 + (r() - .5) * 160];
        var path = b === 0 ? [from, [cx - pw * .35, cy - ph * .1], [cx, cy + ph * .1], [cx + pw * .35, cy - ph * .1], to] : [from, mid, to];
        if (b % 2) path = path.slice().reverse().map(function(p){ return p; });
        var fl = flyer(swallow(), path, (5.5 + r() * 2) * ppm, 1.3 * s, 6 + r() * 7, -(b * 4.1), 'life-bird', [26, 34]);
        parts.wild.push(fl.svg);
        if (b === 0) { var tTouch = fl.ch.phases[0].t0 + (fl.ch.phases[0].t1 - fl.ch.phases[0].t0) * .5; parts.wild.push('<circle cx="' + n1(cx) + '" cy="' + n1(cy + ph * .1) + '" r="2" fill="none" stroke="' + FOAM + '" stroke-width="1.4" opacity="0">' + timed('r', fl.ch, -(b * 4.1), [[tTouch, 2], [tTouch + 1.6, .9 * ppm]]) + timed('opacity', fl.ch, -(b * 4.1), [[tTouch - .01, 0], [tTouch, .85], [tTouch + 1.6, 0]]) + '</circle>'); }
      }
      // butterflies drift between the flowers
      // butterflies drift along the flower borders, never over the pool
      var band = function(t, lat){ var i0 = [T[0] - 18, T[1] - 18, T[2] + 18, T[3] + 18], o0 = [A[0] + 26, A[1] + 26, A[2] - 26, A[3] - 26], m = [(i0[0] + o0[0]) / 2, (i0[1] + o0[1]) / 2, (i0[2] + o0[2]) / 2, (i0[3] + o0[3]) / 2], W2 = m[2] - m[0], H2 = m[3] - m[1], per = 2 * (W2 + H2), d = ((t % 1) + 1) % 1 * per, p, half;
        if (d < W2) { p = [m[0] + d, m[1]]; half = (i0[1] - o0[1]) / 2; p[1] += lat * half; } else if (d < W2 + H2) { p = [m[2], m[1] + d - W2]; half = (o0[2] - i0[2]) / 2; p[0] += lat * half; } else if (d < 2 * W2 + H2) { p = [m[2] - (d - W2 - H2), m[3]]; half = (o0[3] - i0[3]) / 2; p[1] += lat * half; } else { p = [m[0], m[3] - (d - 2 * W2 - H2)]; half = (i0[0] - o0[0]) / 2; p[0] += lat * half; }
        if (g.yard && p[0] > g.yard.x - 12 && p[0] < g.yard.x + g.yard.w + 12 && p[1] > g.yard.y - 12 && p[1] < g.yard.y + g.yard.h + 12) p = [p[0], g.yard.y + g.yard.h + 22]; return p; };
      for (var bf = 0; bf < (g.nat ? 4 : 3); bf++) { var tb = r(), bp = [band(tb, r() * 1.4 - .7)]; for (var bq = 0; bq < 7; bq++) { tb += (r() < .5 ? -1 : 1) * (.015 + r() * .035); bp.push(band(tb, r() * 1.4 - .7)); } bp.push(bp[0]); parts.wild.push(flyer(butterfly(bf), bp, .6 * ppm, ppm / 30, .01, -(bf * 3.7), 'life-butterfly').svg); }
      // a robin hops about the edge of the paving
      if (!g.nat) { var rb0 = band(r(), r() - .5), hops = [rb0], rsteps = []; for (var h = 0; h < 6; h++) { var lp = hops[hops.length - 1], np = [lp[0] + (r() - .5) * 44, lp[1] + (r() - .5) * 30]; if (Math.hypot(np[0] - rb0[0], np[1] - rb0[1]) > 40) np = [(np[0] + rb0[0]) / 2, (np[1] + rb0[1]) / 2]; hops.push(np); rsteps.push({ kind: 'hop', to: [np], dur: .22 }, { kind: 'peck', dur: .9 + r() * 1.4 }); } rsteps.push({ kind: 'hop', to: [rb0], dur: .3 }, { kind: 'peck', dur: 1.2 }); var rch = choreo(rb0, rsteps); parts.wild.push('<g class="life-robin">' + motion(rch, -2) + '<g transform="scale(' + n1(ppm / 22 * 100) / 100 + ')">' + robin() + '</g></g>'); }
      if (g.nat) {
        var zone = function(want, tries){ for (var t2 = 0; t2 < (tries || 60); t2++) { var p2 = [x0 + r() * pw, y0 + r() * ph]; if (want.indexOf(g.nat.zoneOf(p2[0], p2[1])) >= 0) return p2; } return [cx, cy]; };
        // dragonflies dart and hover over the planting
        for (var df = 0; df < 3; df++) { var dp = zone(['p', 'l']), dsteps = []; for (var dd = 0; dd < 7; dd++) { dsteps.push({ kind: 'hover', dur: .8 + r() * 1.6 }, { kind: 'dart', to: [zone(dd % 3 ? ['p', 'l'] : ['p', 'l', 's'])], dur: .35 + r() * .3 }); } dsteps.push({ kind: 'dart', to: [dp], dur: .4 }); var dch2 = choreo(dp, dsteps); parts.wild.push('<g class="life-dragonfly">' + motion(dch2, -(df * 2.3)) + '<g transform="scale(' + n1(ppm / 30 * 100) / 100 + ')">' + dragonfly(df % 2 === 0) + '</g></g>'); }
        // a pair of mallards paddle slowly round the lily zone
        var lz = []; for (var lzq = 0; lzq < 7; lzq++) lz.push(zone(['l', 's'])); lz.sort(function(a2, b2){ return Math.atan2(a2[1] - cy, a2[0] - cx) - Math.atan2(b2[1] - cy, b2[0] - cx); }); lz.push(lz[0]);
        [true, false].forEach(function(male, mi){ var off = mi ? 16 : 0, pts3 = lz.map(function(p){ return [p[0] - off, p[1] + off * .5]; }); var dk = choreo(pts3[0], [{ kind: 'swim', to: pts3.slice(1), speed: .28 * ppm }]); parts.wild.push('<g class="life-duck">' + motion(dk, -(mi * 2.2)) + '<g transform="scale(' + n1(s * 100) / 100 + ')">' + duck(male) + '</g></g>'); });
        // a frog hops from lily pad to lily pad
        var pads = (g.nat.lilies || []).slice(0, 6); if (pads.length >= 2) { var fsteps = []; for (var fp = 1; fp <= pads.length; fp++) fsteps.push({ kind: 'sit', dur: 2.4 + r() * 2.5 }, { kind: 'hop', to: [pads[fp % pads.length]], dur: .45, ripple: true }); var fch = choreo(pads[0], fsteps); var fscale = ''; fch.phases.forEach(function(ph){ if (ph.kind === 'hop') fscale += ''; }); parts.wild.push('<g class="life-frog">' + motion(fch, -1) + '<g transform="scale(' + n1(ppm / 24 * 100) / 100 + ')">' + frog() + '</g></g>'); fch.phases.forEach(function(ph){ if (ph.ripple) parts.wild.push('<circle cx="' + n1(ph.at[0]) + '" cy="' + n1(ph.at[1]) + '" r="2" fill="none" stroke="' + FOAM + '" stroke-width="1.1" opacity="0">' + timed('r', fch, -1, [[ph.t1, 2], [ph.t1 + 1.2, 16]]) + timed('opacity', fch, -1, [[ph.t1 - .01, 0], [ph.t1, .8], [ph.t1 + 1.2, 0]]) + '</circle>'); }); }
        // a kingfisher flashes across and dives
        var kd = zone(['l']), kpath = [[VX - 30, kd[1] - 120], [kd[0] - 60, kd[1] - 20], kd, [kd[0] + 70, kd[1] - 30], [VX + VW + 30, kd[1] - 140]];
        var kf = flyer(kingfisher(), kpath, 9 * ppm, ppm / 22, 16, -6, 'life-kingfisher');
        parts.wild.push(kf.svg); var kt = 0, acc = 0, tot = 0; for (var kk = 1; kk < kpath.length; kk++) tot += Math.hypot(kpath[kk][0] - kpath[kk - 1][0], kpath[kk][1] - kpath[kk - 1][1]); for (var kk2 = 1; kk2 <= 2; kk2++) acc += Math.hypot(kpath[kk2][0] - kpath[kk2 - 1][0], kpath[kk2][1] - kpath[kk2 - 1][1]); kt = (acc / tot) * kf.ch.phases[0].t1;
        parts.wild.push(splashAt(kf.ch, -6, { at: kd, t1: kt }, .6 * ppm, r));
        // bees round the moist edge
        if (g.nat.bog) { var bg = g.nat.bog; for (var be = 0; be < 3; be++) { var bpts = []; for (var bq2 = 0; bq2 < 8; bq2++) bpts.push([bg[0] + r() * (bg[2] - bg[0]), bg[1] + r() * (bg[3] - bg[1])]); bpts.push(bpts[0]); parts.wild.push(flyer(bee(), bpts, .9 * ppm, ppm / 22, .01, -be, 'life-bee').svg); } }
      }
    }

    // --- Components working
    var pipesIn = [], pipesOut = [];
    if (sc.working) hooks.forEach(function(hk){
      var tr = ' transform="translate(' + n1(hk.x) + ' ' + n1(hk.y) + ')' + (hk.ang ? ' rotate(' + n1(hk.ang) + ')' : '') + ' scale(' + n1((hk.k || s * .9) * 100) / 100 + ')"', a = '';
      var flow = function(dir, col){ var o2 = ''; ['M0 4 q-5 20 -12 46', 'M0 4 q0 22 0 50', 'M0 4 q5 20 12 46'].forEach(function(d, i){ o2 += '<path d="' + d + '" fill="none" stroke="' + (col || FOAM) + '" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 11"><animate attributeName="stroke-dashoffset" values="0;' + (dir * -32) + '" dur="' + (1.1 + i * .15) + 's" repeatCount="indefinite"/></path>'; }); return o2; };
      if (hk.t === 'return') { a = flow(1); pipesOut.push(hk); }
      else if (hk.t === 'skimmer' || hk.t === 'gravelskimmer') { a = flow(-1) + '<g><ellipse rx="3" ry="1.6" fill="#b5873f"/><animateMotion dur="9s" repeatCount="indefinite" keyTimes="0;.7;1" keyPoints="0;1;1" calcMode="linear" path="M8 60 Q3 30 0 6"/><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.05;.66;.7;1" dur="9s" repeatCount="indefinite"/></g>'; pipesIn.push(hk); }
      else if (hk.t === 'drain') { a = '<g><path d="M-14 0 A14 14 0 0 1 14 0 M-8 0 A8 8 0 0 0 8 0" fill="none" stroke="' + FOAM + '" stroke-opacity=".45" stroke-width="1.6"/><animateTransform attributeName="transform" type="rotate" values="0;-360" dur="6s" repeatCount="indefinite"/></g>'; pipesIn.push(hk); }
      else if (hk.t === 'floorinlet') { a = '<circle r="4" fill="none" stroke="' + FOAM + '" stroke-width="1.4"><animate attributeName="r" values="4;22" dur="2.4s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".7;0" dur="2.4s" repeatCount="indefinite"/></circle>'; pipesOut.push(hk); }
      else if (hk.t === 'light') { a = '<circle cy="12" r="26" fill="url(#' + uid + (hk.hue != null ? 'Hue' + hk.hue : 'Glow') + ')"><animate attributeName="opacity" values=".35;.65;.35" dur="4s" repeatCount="indefinite"/></circle>'; parts.dusk.push('<circle cx="' + n1(hk.x) + '" cy="' + n1(hk.y) + '" r="' + n1(1.7 * ppm) + '" fill="url(#' + uid + (hk.hue != null ? 'Hue' + hk.hue : 'Glow') + ')"/>'); }
      else if (hk.t === 'jet') { for (var bb = 0; bb < 6; bb++) a += '<circle cx="' + n1((r() - .5) * 10) + '" cy="6" r="' + n1(1.4 + r() * 1.6) + '" fill="' + FOAM + '"><animate attributeName="cy" values="6;' + n1(26 + r() * 16) + '" dur="' + n1(1 + r() * .6) + 's" begin="' + n1(-r()) + 's" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="' + n1(1 + r() * .6) + 's" begin="' + n1(-r()) + 's" repeatCount="indefinite"/></circle>'; }
      else if (hk.t === 'swimjet') { for (var sj = 0; sj < 3; sj++) a += '<path d="M-14 0 q14 8 28 0" fill="none" stroke="' + FOAM + '" stroke-width="2.6" stroke-linecap="round"><animateTransform attributeName="transform" type="translate" values="0 6;0 80" dur="1.5s" begin="' + (-sj * .5) + 's" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".9;0" dur="1.5s" begin="' + (-sj * .5) + 's" repeatCount="indefinite"/></path>'; pipesOut.push(hk); }
      else if (hk.t === 'bubbler' || hk.t === 'airlift') { a = '<circle r="5" fill="' + FOAM + '" fill-opacity=".6"><animate attributeName="r" values="4;7;4" dur=".8s" repeatCount="indefinite"/></circle>'; for (var rr = 0; rr < 2; rr++) a += '<circle r="5" fill="none" stroke="' + FOAM + '" stroke-width="1.3"><animate attributeName="r" values="5;20" dur="1.8s" begin="' + (-rr * .9) + 's" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".7;0" dur="1.8s" begin="' + (-rr * .9) + 's" repeatCount="indefinite"/></circle>'; }
      else if (hk.t === 'waterfall' || hk.t === 'overflow') { for (var wf = -16; wf <= 16; wf += 6) a += '<path d="M' + wf + ' 2 v18" stroke="' + FOAM + '" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="4 6"><animate attributeName="stroke-dashoffset" values="0;-20" dur=".6s" repeatCount="indefinite"/></path>'; a += '<ellipse cy="26" rx="18" ry="4" fill="none" stroke="' + FOAM + '" stroke-width="1.2"><animate attributeName="rx" values="14;26" dur="1.4s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".8;0" dur="1.4s" repeatCount="indefinite"/></ellipse>'; }
      else if (hk.t === 'deckjet') { for (var dj = 0; dj < 4; dj++) a += '<circle r="1.8" fill="' + FOAM + '"><animateMotion dur="1.3s" begin="' + (-dj * .33) + 's" repeatCount="indefinite" path="M0 -6 Q4 30 0 70"/></circle>'; a += '<circle cy="70" r="3" fill="none" stroke="' + FOAM + '" stroke-width="1.2"><animate attributeName="r" values="3;12" dur=".65s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".8;0" dur=".65s" repeatCount="indefinite"/></circle>'; }
      else if (hk.t === 'slide') { a = '<path d="M-6 -30 Q4 -10 -2 10" fill="none" stroke="' + FOAM + '" stroke-opacity=".8" stroke-width="2" stroke-dasharray="3 7"><animate attributeName="stroke-dashoffset" values="0;-20" dur=".5s" repeatCount="indefinite"/></path>'; }
      else if (hk.t === 'shower') { for (var sh2 = 0; sh2 < 7; sh2++) { var an = r() * Math.PI * 2, rd = 3 + r() * 9; a += '<circle cx="' + n1(Math.cos(an) * rd) + '" cy="' + n1(Math.sin(an) * rd) + '" r="1.1" fill="#bfe6f5"><animate attributeName="opacity" values="0;1;0" dur="' + n1(.5 + r() * .5) + 's" begin="' + n1(-r()) + 's" repeatCount="indefinite"/></circle>'; } }
      else if (hk.t === 'topup') { a = '<circle cy="10" r="2" fill="none" stroke="' + FOAM + '" stroke-width="1.1"><animate attributeName="r" values="2;12" dur="3s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".8;0" dur="3s" repeatCount="indefinite"/></circle>'; }
      else if (hk.t === 'heatpump') { a = '<g><path d="M0 0 L0 -15 M0 0 L13 7.5 M0 0 L-13 7.5" stroke="#3b444a" stroke-width="4" stroke-linecap="round" stroke-opacity=".7"/><animateTransform attributeName="transform" type="rotate" values="0;360" dur="1.1s" repeatCount="indefinite"/></g>'; }
      else if (hk.t === 'cleaner') {
        // the robot cleaner works its way up and down the pool floor
        var zz = [], lanes = Math.max(3, Math.round(ph / (1.1 * ppm))), m = .9 * ppm;
        for (var ln = 0; ln < lanes; ln++) { var ly = y0 + m + (ph - 2 * m) * ln / Math.max(1, lanes - 1), xa = x0 + m, xb = x1 - m, A2 = [ln % 2 ? xb : xa, ly], B2 = [ln % 2 ? xa : xb, ly]; if (!g.inPool(A2[0], A2[1])) A2 = [cx, ly]; if (!g.inPool(B2[0], B2[1])) B2 = [cx, ly]; if (g.nat && (g.nat.zoneOf(A2[0], A2[1]) !== 's' || g.nat.zoneOf(B2[0], B2[1]) !== 's')) continue; zz.push(A2, B2); }
        if (zz.length >= 2) { var back = zz.slice().reverse(), rc = choreo(zz[0], [{ kind: 'go', to: zz.slice(1).concat(back.slice(1)), speed: .28 * ppm }]); parts.comps.push('<g class="life-cleaner">' + motion(rc, -3) + '<g transform="scale(' + n1(Math.max(.6, .5 * ppm / 32) * 100) / 100 + ')"><rect x="-16" y="-11" width="32" height="22" rx="6" fill="#4b5964" fill-opacity=".75"/><rect x="-11" y="-7" width="22" height="14" rx="4" fill="#5cc0dc"/><path d="M-16 -11 H16 M-16 11 H16" stroke="#2c343a" stroke-width="2.4"/></g></g>'); }
        return;
      }
      else if (hk.t === 'pump' || hk.t === 'gravelpipes') { pipesOut.push(hk); return; }
      else return;
      parts.comps.push('<g class="life-comp" data-life-comp="' + esc(hk.t) + '"' + tr + '>' + a + '</g>');
    });
    defs.push('<radialGradient id="' + uid + 'Glow"><stop offset="0" stop-color="#fffbe6" stop-opacity=".95"/><stop offset=".45" stop-color="#bff3ff" stop-opacity=".55"/><stop offset="1" stop-color="#bff3ff" stop-opacity="0"/></radialGradient>');
    ['#ff8fd0', '#8fd0ff', '#b38fff', '#8fffc8'].forEach(function(c, i){ defs.push('<radialGradient id="' + uid + 'Hue' + i + '"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".4" stop-color="' + c + '" stop-opacity=".6"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>'); });
    defs.push('<radialGradient id="' + uid + 'Warm"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient>');

    // --- How it works: the water's journey, step by step, with captions
    var WD = 20, steps2 = [], room = g.room ? [g.room.x + g.room.w / 2, g.room.y + g.room.h / 2] : [T[2] - 30, T[1] + 30];
    function cap(n, text, at, i, total){
      var t0 = i / total, t1 = Math.min(1, (i + 1.6) / total), w = Math.min(320, text.length * 6.9 + 44), bx = Math.max(g.vb[0] + 12, Math.min(g.vb[0] + g.vb[2] - w - 12, at[0] - w / 2)), by = Math.max(g.vb[1] + 12, Math.min(g.vb[1] + g.vb[3] - 52, at[1] - 54));
      return '<g class="life-caption" opacity="0"><animate attributeName="opacity" dur="' + WD + 's" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;' + f4(t0) + ';' + f4(t0 + .02) + ';' + f4(Math.max(t0 + .03, t1 - .02)) + ';' + f4(t1) + ';1"/><rect x="' + n1(bx) + '" y="' + n1(by) + '" width="' + n1(w) + '" height="36" rx="10" fill="#fffaf0" fill-opacity=".95" stroke="' + INK + '" stroke-opacity=".35"/><circle cx="' + n1(bx + 18) + '" cy="' + n1(by + 18) + '" r="11" fill="' + INK + '"/><text x="' + n1(bx + 18) + '" y="' + n1(by + 22.5) + '" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#fffaf0">' + n + '</text><text x="' + n1(bx + 36) + '" y="' + n1(by + 23) + '" font-family="Georgia,serif" font-style="italic" font-size="14" fill="' + INK + '">' + esc(text) + '</text></g>';
    }
    // Pipes run round under the paving, the way they are laid, never across the water.
    function route(a, b){ var ia = g.nearest(a[0], a[1]), ib = g.nearest(b[0], b[1]), aIn = g.inPool(a[0], a[1]) || Math.hypot(samples[ia][0] - a[0], samples[ia][1] - a[1]) < g.copW + 8, bIn = g.inPool(b[0], b[1]) || Math.hypot(samples[ib][0] - b[0], samples[ib][1] - b[1]) < g.copW + 8; if (!aIn && !bIn) return [a, b]; var off = g.copW + 12, pts = [a, ring(ia, off)].concat(around(ia, ib, off)); pts.push(b); return pts; }
    function pipe(a, b, col, dir, direct){ var pts = direct ? [a, b] : route(a, b), d = 'M' + pts.map(function(p){ return n1(p[0]) + ' ' + n1(p[1]); }).join('L'); return '<path d="' + d + '" stroke="' + col + '" stroke-opacity=".45" stroke-width="7" fill="none" stroke-linecap="round"/><path d="' + d + '" stroke="#ffffff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-dasharray="1 13"><animate attributeName="stroke-dashoffset" values="0;' + (dir * -28) + '" dur=".9s" repeatCount="indefinite"/></path>'; }
    if (g.nat) {
      var pz = g.nat.plantedAt ? g.nat.plantedAt(x0 + pw * .1, cy) : [x0 + pw * .1, cy], swimC = [cx + pw * .15, cy], pumpAt = hookOf('pump') ? [hookOf('pump').x, hookOf('pump').y] : room;
      for (var ar = -1; ar <= 1; ar++) steps2.push(pipe([swimC[0], swimC[1] + ar * ph * .22], [pz[0], pz[1] + ar * ph * .22], '#2f8f7a', 1, true));
      steps2.push(pipe(pz, pumpAt, '#2f8f7a', 1), pipe(pumpAt, [x1 - pw * .1, cy], '#3d8fc4', 1));
      var capsN = [['Water drifts gently from the swim zone into the planted gravel', swimC], ['The gravel and the plant roots clean it: no chlorine, no salt', pz], ['A low-energy pump sends the clean water back to swim in', pumpAt], ['Lilies shade the water and keep algae down', [cx - pw * .1, cy - ph * .3]]];
      capsN.forEach(function(c2, i){ steps2.push(cap(i + 1, c2[0], c2[1], i, capsN.length)); });
    } else {
      var inP = pipesIn.length ? pipesIn : [{ x: x1 - pw * .2, y: y0 }], outP = pipesOut.length ? pipesOut : [{ x: x0 + pw * .25, y: y1 }, { x: x0 + pw * .7, y: y1 }], heat = hookOf('heatpump');
      inP.forEach(function(h2){ steps2.push(pipe([h2.x, h2.y], room, '#3d8fc4', 1)); });
      outP.forEach(function(h2){ steps2.push(pipe(heat ? [heat.x, heat.y] : room, [h2.x, h2.y], heat ? '#e0794a' : '#3d8fc4', 1)); });
      if (heat) steps2.push(pipe(room, [heat.x, heat.y], '#3d8fc4', 1));
      var caps = [['Skimmers and the main drain draw the water out', [inP[0].x, inP[0].y]], ['The filter in the plant room cleans it', room]];
      if (heat) caps.push(['The heat pump warms it', [heat.x, heat.y]]);
      caps.push(['Return inlets send it back clean' + (heat ? ' and warm' : '') + ', keeping it moving', [outP[0].x, outP[0].y]]);
      var cover = hookOf('roller') || hookOf('cover');
      if (cover) {
        var cw = cover.x > cx ? -1 : 1, startX = cw < 0 ? x1 : x0;
        defs.push('<clipPath id="' + uid + 'Pool"><path d="' + g.poolPath + '"/></clipPath>');
        var t0c = (caps.length) / (caps.length + 1) * WD;
        steps2.push('<g clip-path="url(#' + uid + 'Pool)"><rect x="' + n1(cw < 0 ? x1 : x0) + '" y="' + n1(y0 - 4) + '" width="0" height="' + n1(ph + 8) + '" fill="#e9f1f3" fill-opacity=".9"><animate attributeName="width" dur="' + WD + 's" repeatCount="indefinite" values="0;0;' + n1(pw + 8) + ';' + n1(pw + 8) + ';0" keyTimes="0;' + f4(t0c / WD) + ';' + f4((t0c + 2.6) / WD) + ';' + f4((t0c + 3.4) / WD) + ';1"/>' + (cw < 0 ? '<animate attributeName="x" dur="' + WD + 's" repeatCount="indefinite" values="' + n1(x1) + ';' + n1(x1) + ';' + n1(x0 - 4) + ';' + n1(x0 - 4) + ';' + n1(x1) + '" keyTimes="0;' + f4(t0c / WD) + ';' + f4((t0c + 2.6) / WD) + ';' + f4((t0c + 3.4) / WD) + ';1"/>' : '') + '</rect></g>');
        caps.push(['The cover rolls out to keep the heat in and the leaves out', [startX, y0 + ph * .3]]);
      }
      caps.forEach(function(c2, i){ steps2.push(cap(i + 1, c2[0], c2[1], i, caps.length)); });
    }
    parts.works = steps2;

    // --- Evening: the garden dims and the lights come on
    var dusk = '<rect x="' + n1(g.vb[0]) + '" y="' + n1(g.vb[1]) + '" width="' + n1(g.vb[2]) + '" height="' + n1(g.vb[3]) + '" fill="#1b2350" fill-opacity=".42"/>';
    if (!parts.dusk.length && g.lightsDefault) g.lightsDefault.forEach(function(lp){ parts.dusk.push('<circle cx="' + n1(lp[0]) + '" cy="' + n1(lp[1]) + '" r="' + n1(1.7 * ppm) + '" fill="url(#' + uid + (lp[2] != null ? 'Hue' + lp[2] : 'Glow') + ')"/>'); });
    if (tableHook) parts.dusk.push('<circle cx="' + n1(tableHook.x) + '" cy="' + n1(tableHook.y) + '" r="' + n1(1.3 * ppm) + '" fill="url(#' + uid + 'Warm)"><animate attributeName="opacity" values=".8;1;.85;1;.8" dur="3s" repeatCount="indefinite"/></circle>');
    if (g.indoor) for (var cl = 0; cl < 6; cl++) parts.dusk.push('<circle cx="' + n1(T[0] + (T[2] - T[0]) * (cl % 3 + .5) / 3) + '" cy="' + n1(T[1] + (T[3] - T[1]) * (Math.floor(cl / 3) + .5) / 2) + '" r="' + n1(2 * ppm) + '" fill="url(#' + uid + 'Warm)" fill-opacity=".7"/>');
    var eveningOk = g.indoor || hooks.some(function(h){ return h.t === 'light'; }); // the evening view is for a pool with lights

    return '<svg class="pc-life" viewBox="' + g.vb.map(n1).join(' ') + '" aria-hidden="true" focusable="false" data-life-pose="' + n1(poseT) + '" data-life-evening="' + (eveningOk ? 'yes' : 'no') + '" data-life-mode="scene">' +
      '<defs>' + defs.join('') + '</defs>' +
      '<g class="life-dusk" display="none">' + dusk + '<g style="mix-blend-mode:screen">' + parts.dusk.join('') + '</g></g>' +
      '<g class="life-comps">' + parts.comps.join('') + '</g>' +
      '<g class="life-wild">' + parts.wild.join('') + '</g>' +
      '<g class="life-people">' + parts.animals.join('') + parts.people.join('') + '</g>' +
      '<g class="life-works" display="none">' + parts.works.join('') + '</g></svg>';
  }

  // Buttons under the painting. The host places them; the controller below makes them work.
  function controls(lifeSvg, o){
    if (!lifeSvg) return '';
    var evening = /data-life-evening="yes"/.test(lifeSvg);
    return '<div class="pc-life-controls" role="group" aria-label="' + esc((o && o.label) || 'Painting animation') + '">' +
      '<button type="button" data-life-action="play" aria-pressed="true">Pause</button>' +
      '<button type="button" data-life-action="works" aria-pressed="false">How it works</button>' +
      (evening ? '<button type="button" data-life-action="evening" aria-pressed="false">Evening</button>' : '') + '</div>';
  }

  // ---- Controller (browser only)
  var STATE = {};
  function stateOf(id){ return STATE[id] || (STATE[id] = { epoch: Date.now(), paused: null, pausedAt: 0, mode: 'scene', evening: false }); }
  function reduced(){ try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } }
  function svgOf(stage){ return stage ? stage.querySelector('svg.pc-life') : null; }
  function label(stage){
    var st = stateOf(stage.getAttribute('data-life-id') || 'x'), wrap = (stage.closest && stage.closest('.pc-life-wrap')) || stage.parentNode || stage, find = function(a){ return wrap.querySelector('[data-life-action="' + a + '"]'); };
    var p = find('play'), w = find('works'), e = find('evening');
    if (p) { p.textContent = st.paused ? 'Play' : 'Pause'; p.setAttribute('aria-pressed', st.paused ? 'false' : 'true'); }
    if (w) { w.textContent = st.mode === 'works' ? 'Back to the garden' : 'How it works'; w.setAttribute('aria-pressed', st.mode === 'works' ? 'true' : 'false'); }
    if (e) { e.textContent = st.evening ? 'Daytime' : 'Evening'; e.setAttribute('aria-pressed', st.evening ? 'true' : 'false'); }
  }
  function apply(stage){
    var svg = svgOf(stage); if (!svg || !svg.pauseAnimations) return;
    var id = stage.getAttribute('data-life-id') || 'x', st = stateOf(id);
    if (st.paused == null) st.paused = reduced();
    var works = svg.querySelector('.life-works'), people = svg.querySelector('.life-people'), dusk = svg.querySelector('.life-dusk');
    if (works) works.setAttribute('display', st.mode === 'works' ? 'inline' : 'none');
    if (people) people.setAttribute('display', st.mode === 'works' ? 'none' : 'inline');
    if (dusk) dusk.setAttribute('display', st.evening ? 'inline' : 'none');
    svg.setAttribute('data-life-mode', st.mode);
    var t = st.paused ? (st.pausedAt || Number(svg.getAttribute('data-life-pose')) || 0) : (Date.now() - st.epoch) / 1000;
    try { svg.setCurrentTime(t); } catch (_) {}
    if (st.paused || st.offscreen) svg.pauseAnimations(); else svg.unpauseAnimations();
    label(stage);
  }
  function wire(){
    if (typeof document === 'undefined' || wire.done) return; wire.done = true;
    document.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-life-action]') : null; if (!b) return;
      var holder = b.closest('.pc-life-wrap') || b.parentNode.parentNode, stage = holder && holder.querySelector ? holder.querySelector('.pc-life-stage') : null; if (!stage) return;
      var st = stateOf(stage.getAttribute('data-life-id') || 'x'), svg = svgOf(stage), a = b.getAttribute('data-life-action');
      if (a === 'play') { if (st.paused) { st.paused = false; st.epoch = Date.now() - (st.pausedAt || 0) * 1000; } else { st.paused = true; st.pausedAt = svg && svg.getCurrentTime ? svg.getCurrentTime() : 0; } }
      if (a === 'works') { st.mode = st.mode === 'works' ? 'scene' : 'works'; st.epoch = Date.now(); st.pausedAt = 0; if (reduced() && st.paused) { st.paused = false; } }
      if (a === 'evening') st.evening = !st.evening;
      apply(stage);
    });
    var io = root.IntersectionObserver ? new root.IntersectionObserver(function(list){ list.forEach(function(en){ var stage = en.target, st = stateOf(stage.getAttribute('data-life-id') || 'x'); st.offscreen = !en.isIntersecting; var svg = svgOf(stage); if (!svg || !svg.pauseAnimations) return; if (st.offscreen || st.paused) svg.pauseAnimations(); else svg.unpauseAnimations(); }); }) : null;
    var scan = function(){ var list = document.querySelectorAll('.pc-life-stage:not([data-life-ready])'); for (var i = 0; i < list.length; i++) { list[i].setAttribute('data-life-ready', '1'); apply(list[i]); if (io) io.observe(list[i]); } };
    var pending = false;
    new MutationObserver(function(){ if (pending) return; pending = true; (root.requestAnimationFrame || setTimeout)(function(){ pending = false; scan(); }); }).observe(document.documentElement, { childList: true, subtree: true });
    if (document.readyState !== 'loading') scan(); else document.addEventListener('DOMContentLoaded', scan);
  }
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') wire();

  root.PoolShedPoolLife = Object.freeze({ build: build, controls: controls, scene: sceneOf, people: PEOPLE, dogs: DOGS, skins: SKINS, version: '1.154.0' });
})(typeof window !== 'undefined' ? window : globalThis);
