// v1.153 Life in the watercolour painting. A light, transparent layer laid exactly over the painting (same viewBox):
// people in swimwear walking round, jumping in and swimming lengths; a dog trotting round; swallows, butterflies and a
// robin in the garden; dragonflies, ducks, a frog and a kingfisher on a natural pool; and each component working (water
// from the returns, the skimmer drawing in, jets, the waterfall, a robot cleaner, the heat pump fan). "How it works"
// draws the water's journey through the pipes with captions; "Evening" dims the garden and lights the pool.
// The layer uses SVG's own animation, so the painting underneath is never repainted. It starts paused for anyone who
// prefers reduced motion, pauses when off screen, and can be paused with a button.
// v1.156 Piano music: three original tunes played by a piano made in the browser, only when the customer asks.
// v1.156 How it works follows the parts actually placed, one step at a time, with cut-aways of the natural pool filters;
// pool lights glow the water at night and never past the coping.
// v1.155 Redrawn in the painting's watercolour style: everything alive at its real size, people with soft shadows and
// a lifelike walk and strokes, splashes of foam, drops and broken rings, and many more dog breeds.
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
      working: s.working !== false,
      music: s.music === '' || PIECES[s.music] ? s.music : 'calm'
    };
  }

  // ---- Choreography: a list of steps becomes one motion path with its timing, so every move is in step.
  function choreo(start, steps){
    var pts = [start], lens = [0], phases = [], t = 0;
    steps.forEach(function(st){
      var l0 = lens[lens.length - 1], i0 = pts.length - 1;
      (st.to || []).forEach(function(p){ var q = pts[pts.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < .4) return; pts.push(p); lens.push(lens[lens.length - 1] + d); });
      var l1 = lens[lens.length - 1], dur = st.dur != null ? st.dur : (l1 - l0) / st.speed;
      phases.push({ kind: st.kind, t0: t, t1: t + Math.max(.05, dur), l0: l0, l1: l1, i0: i0, i1: pts.length - 1, at: pts[pts.length - 1], splash: st.splash, ripple: st.ripple });
      t += Math.max(.05, dur);
    });
    return { pts: pts, total: lens[lens.length - 1] || 1, D: Math.round(t * 100) / 100, phases: phases };
  }
  // v1.159 Movement that flows: people, the dog and the birds follow smooth curves instead of snapping round corners;
  // anyone setting off from a standstill picks up speed and slows again before they stop (jumps and flight keep their
  // pace). The curve is drawn as short straight steps so the timing can follow the real distance along it exactly.
  var CORNER = 12, AVOID = [], MPATHS = null, MCACHE = {}, MUID = 'm', MN = 0;
  // Between stops the route is smoothed as one flowing curve (corner cutting, three passes), so a run of short straight
  // pieces round the pool becomes one easy bend; a U-turn first swings out to the side so it turns in a loop, not a flip.
  // At stops (where someone stands still) they arrive facing the way they came, wait, then turn on the spot along a tiny
  // circle to face the way they go next, including back round to the way the loop sets off.
  function smoothRoute(pts, R, stops, marks){
    var n = pts.length, out = [], ins = new Array(n), outs = new Array(n), K = 3, S = 1 << K;
    var rd = function(q){ return [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]; };
    var unit = function(a, b){ var d = Math.hypot(b[0] - a[0], b[1] - a[1]); return d < .3 ? null : [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    var rho = Math.max(2, R * .1), cuts = [0];
    for (var i = 1; i < n - 1; i++) if (stops && stops[i]) cuts.push(i);
    cuts.push(n - 1);
    var pieces = [], tol = Math.max(1, R * .06), Lmax = Math.max(8, R * 1.2);
    var mg = Math.min(9, R * .25), push = function(q){ var moved = false; for (var o = 0; o < AVOID.length; o++) { var e = AVOID[o], ex = e.rx + mg, ey = e.ry + mg, dx = (q[0] - e.x) / ex, dy = (q[1] - e.y) / ey, d = Math.hypot(dx, dy); if (d < 1 && d > 1e-6) { q = [e.x + dx / d * ex, e.y + dy / d * ey]; moved = true; } } return [q, moved]; };
    for (var c = 0; c + 1 < cuts.length; c++) {
      var a0 = cuts[c], a1 = cuts[c + 1], keepV = {};
      // 1. keep only the real corners (and every point where one movement hands over to the next)
      keepV[a0] = keepV[a1] = 1; for (var v0 = a0 + 1; v0 < a1; v0++) if (marks && marks[v0]) keepV[v0] = 1;
      // (distance to the stretch itself, not the endless line through it, so an out-and-back length is never lost)
      var rdp = function(lo, hi){ var A = pts[lo], B = pts[hi], dx = B[0] - A[0], dy = B[1] - A[1], LL = dx * dx + dy * dy || 1, far = -1, fd = tol;
        for (var k = lo + 1; k < hi; k++) { var tt = Math.max(0, Math.min(1, ((pts[k][0] - A[0]) * dx + (pts[k][1] - A[1]) * dy) / LL)), dd = Math.hypot(pts[k][0] - A[0] - dx * tt, pts[k][1] - A[1] - dy * tt); if (dd > fd) { fd = dd; far = k; } }
        if (far > 0) { keepV[far] = 1; rdp(lo, far); rdp(far, hi); } };
      var fixed = []; for (var v1 = a0; v1 <= a1; v1++) if (keepV[v1]) fixed.push(v1);
      for (var f1 = 0; f1 + 1 < fixed.length; f1++) rdp(fixed[f1], fixed[f1 + 1]);
      // little side-steps and zig-zags (shorter than a stride or two) are smoothed away
      if (R > 0) for (var sweep = 0; sweep < 3; sweep++) { var kl = []; for (var v3 = a0; v3 <= a1; v3++) if (keepV[v3]) kl.push(v3);
        for (var k4 = 1; k4 + 1 < kl.length; k4++) { var vv = kl[k4]; if (marks && marks[vv]) continue; var pa = pts[kl[k4 - 1]], pb = pts[kl[k4 + 1]], pc2 = pts[vv]; if (Math.min(Math.hypot(pc2[0] - pa[0], pc2[1] - pa[1]), Math.hypot(pc2[0] - pb[0], pc2[1] - pb[1])) < Lmax * .3) { delete keepV[vv]; k4++; } } }
      var seg = [], src = [];
      for (var v = a0; v <= a1; v++) {
        if (!keepV[v]) continue;
        var p = pts[v], prv = seg[seg.length - 1];
        if (prv) { var gl = Math.hypot(p[0] - prv[0], p[1] - prv[1]), parts = R > 0 ? Math.ceil(gl / Lmax) : 1; for (var s2 = 1; s2 < parts; s2++) { seg.push([prv[0] + (p[0] - prv[0]) * s2 / parts, prv[1] + (p[1] - prv[1]) * s2 / parts]); src.push(-1); } }
        // a U-turn swings out to the side first, so it turns in a loop instead of flipping round
        var nvI = -1; for (var v2 = v + 1; v2 <= a1; v2++) if (keepV[v2]) { nvI = v2; break; }
        if (prv && nvI > 0 && v > a0 && R > 0) { var ui = unit(prv, p), uo = unit(p, pts[nvI]); if (ui && uo && ui[0] * uo[0] + ui[1] * uo[1] < -.8) { var w = R * .5; seg.push(p); src.push(v); seg.push([p[0] - ui[1] * w, p[1] + ui[0] * w]); src.push(-1); continue; } }
        seg.push(p); src.push(v);
      }
      var sm = seg, idx = src.map(function(x, k){ return k; });
      // 2. cut the corners three times over: a smooth curve through the middle of each bend
      if (R > 0 && seg.length > 2) for (var it = 0; it < K; it++) { var nx = [sm[0]]; for (var k = 0; k + 1 < sm.length; k++) { var A = sm[k], B = sm[k + 1]; nx.push([A[0] * .75 + B[0] * .25, A[1] * .75 + B[1] * .25], [A[0] * .25 + B[0] * .75, A[1] * .25 + B[1] * .75]); } nx.push(sm[sm.length - 1]);
        idx = idx.map(function(x, k){ return k === 0 ? 0 : k === sm.length - 1 ? nx.length - 1 : 2 * x; }); sm = nx; }
      // 3. keep off beds, trees and buildings (not for birds, which pass a radius of their own), then let the pushed
      // stretch relax so it bends evenly round them rather than in kinks
      if (sm !== seg && R === CORNER && AVOID.length) { var any = false; sm = sm.map(function(q){ var r2 = push(q); any = any || r2[1]; return r2[0]; });
        for (var rl = 0; any && rl < 6; rl++) sm = sm.map(function(q, k){ if (!k || k === sm.length - 1) return q; var a2 = sm[k - 1], b2 = sm[k + 1]; return push([q[0] * .5 + (a2[0] + b2[0]) * .25, q[1] * .5 + (a2[1] + b2[1]) * .25])[0]; }); }
      // drop points that lie on a straight run (they add size, not shape), keeping every corner's marker
      if (sm.length > 3) { var keep = {}, slim = [sm[0]], re = { 0: 0 }; idx.forEach(function(x){ keep[Math.min(sm.length - 1, x)] = 1; }); keep[sm.length - 1] = 1;
        for (var k3 = 1; k3 < sm.length; k3++) { var lk = slim[slim.length - 1], u1 = unit(lk, sm[k3]), u2 = k3 + 1 < sm.length ? unit(sm[k3], sm[k3 + 1]) : null;
          if (!keep[k3] && u1 && u2 && Math.abs(u1[0] * u2[1] - u1[1] * u2[0]) < .03 && u1[0] * u2[0] + u1[1] * u2[1] > 0) continue; re[k3] = slim.length; slim.push(sm[k3]); }
        idx = idx.map(function(x){ return re[Math.min(sm.length - 1, x)]; }); sm = slim; }
      pieces.push({ pts: sm, at: src.map(function(v, k){ return [v, Math.min(sm.length - 1, idx[k])]; }) });
    }
    var put = function(q){ q = rd(q); var l = out[out.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) out.push(q); return out.length - 1; };
    var arc = function(p, ui, uo){ var dot = ui[0] * uo[0] + ui[1] * uo[1], ang = Math.acos(Math.max(-1, Math.min(1, dot))); if (ang < .12) return [p];
      var sd = (ui[0] * uo[1] - ui[1] * uo[0]) >= 0 ? 1 : -1, cc = [p[0] - sd * ui[1] * rho, p[1] + sd * ui[0] * rho], th = Math.atan2(ui[1], ui[0]), st = Math.max(2, Math.ceil(ang / .13)), a2 = [];
      for (var k = 0; k <= st; k++) { var t2 = th + sd * ang * k / st; a2.push([cc[0] + sd * rho * Math.sin(t2), cc[1] - sd * rho * Math.cos(t2)]); }
      return a2; };
    var dirIn = function(P){ for (var k = P.length - 1; k > 0; k--) { var u = unit(P[k - 1], P[k]); if (u) return u; } return null; }, dirOut = function(P){ for (var k = 1; k < P.length; k++) { var u = unit(P[0], P[k]); if (u) return u; } return null; };
    var closes = n > 2 && stops && stops[n - 1] && Math.hypot(pts[n - 1][0] - pts[0][0], pts[n - 1][1] - pts[0][1]) < 3;
    ins[0] = outs[0] = put(pts[0]);
    pieces.forEach(function(pc, pi){
      var base = out.length - 1, map = {};
      for (var k = 1; k < pc.pts.length - 1; k++) map[k] = put(pc.pts[k]);
      pc.at.forEach(function(e){ if (e[0] > 0 && e[1] > 0 && e[1] < pc.pts.length - 1 && e[0] < n - 1) ins[e[0]] = outs[e[0]] = map[e[1]] != null ? map[e[1]] : out.length - 1; });
      var vEnd = cuts[pi + 1], pEnd = pts[vEnd], next = pieces[pi + 1], ui = dirIn(pc.pts), uo = next ? dirOut(next.pts) : (closes ? dirOut(pieces[0].pts) : null);
      if (stops && stops[vEnd] && ui && uo) { var ar = arc(pEnd, ui, uo); ins[vEnd] = put(ar[0]); for (var k2 = 1; k2 < ar.length; k2++) put(ar[k2]); outs[vEnd] = out.length - 1; }
      else ins[vEnd] = outs[vEnd] = put(pEnd);
    });
    // the loop begins where the last turn on the spot ends, so it carries straight on with no step
    if (closes && out.length > 2) out[0] = out[out.length - 1].slice();
    for (var q = 0; q < n; q++) { if (ins[q] == null) ins[q] = q ? ins[q - 1] : 0; if (outs[q] == null) outs[q] = ins[q]; }
    for (var q2 = 1; q2 < n; q2++) { if (ins[q2] < outs[q2 - 1]) ins[q2] = outs[q2 - 1]; if (outs[q2] < ins[q2]) outs[q2] = ins[q2]; }
    return { pts: out, ins: ins, outs: outs };
  }
  function motion(ch, begin, rot, R){
    var ph = ch.phases, np = ph.length, still = function(p){ return p.i1 === p.i0 || p.l1 - p.l0 < .5; }, stops = {};
    ph.forEach(function(p){ if (still(p) && p.i0 === p.i1) stops[p.i1] = 1; });
    var Rr = R == null ? CORNER : R, memo = ch._route || (ch._route = {}), marks = {};
    var sm = memo[Rr] || (memo[Rr] = (ph.forEach(function(p){ marks[p.i0] = marks[p.i1] = 1; }), smoothRoute(ch.pts, Rr, stops, marks))), P = sm.pts, L = [0];
    for (var i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    var tot = L[L.length - 1] || 1, atIn = function(v){ return L[sm.ins[v]] / tot; }, atOut = function(v){ return L[sm.outs[v]] / tot; };
    var kt = ['0'], kp = [f4(still(ph[0]) ? atIn(ph[0].i0) : atOut(ph[0].i0))], ks = [];
    ph.forEach(function(p, j){
      if (still(p) && p.i0 === p.i1 && sm.outs[p.i1] !== sm.ins[p.i1]) {
        var turnT = Math.min(.45 + .25 * (sm.outs[p.i1] - sm.ins[p.i1]) / 12, (p.t1 - p.t0) * .65);
        kt.push(f4((p.t1 - turnT) / ch.D)); kp.push(f4(atIn(p.i1))); ks.push('0 0 1 1');
        kt.push(f4(p.t1 / ch.D)); kp.push(f4(atOut(p.i1))); ks.push('.45 0 .55 1'); return;
      }
      kt.push(f4(p.t1 / ch.D)); kp.push(f4(still(ph[(j + 1) % np]) ? atIn(p.i1) : atOut(p.i1)));
      var keep = p.kind === 'jump' || p.kind === 'fly' || still(p), ei = !keep && still(ph[(j - 1 + np) % np]), eo = !keep && still(ph[(j + 1) % np]);
      ks.push(keep ? '0 0 1 1' : ei && eo ? '.42 0 .58 1' : ei ? '.42 0 .8 .8' : eo ? '.2 .2 .58 1' : '0 0 1 1');
    });
    kt[kt.length - 1] = '1';
    // keyTimes must rise; nudge any equal neighbours apart a hair
    for (var k = 1; k < kt.length; k++) if (Number(kt[k]) <= Number(kt[k - 1])) kt[k] = f4(Number(kt[k - 1]) + .0001);
    // v1.160 each route is written once, in <defs>, and shared by the figure, its shadow and its wake
    var d = 'M' + P.map(function(q){ return q[0] + ' ' + q[1]; }).join('L'), head = '<animateMotion dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" rotate="' + (rot || 'auto') + '" calcMode="spline" keyTimes="' + kt.join(';') + '" keyPoints="' + kp.join(';') + '" keySplines="' + ks.join(';') + '"';
    if (!MPATHS) return head + ' path="' + d + '"/>';
    var id = MCACHE[d]; if (!id) { id = MCACHE[d] = MUID + (MN++); MPATHS.push('<path id="' + id + '" d="' + d + '"/>'); }
    return head + '><mpath href="#' + id + '"/></animateMotion>';
  }
  function showWhen(ch, begin, test){
    var seg = [], still = function(p){ return !p || p.i1 === p.i0 || p.l1 - p.l0 < .5; };
    ch.phases.forEach(function(ph, j){ var v = test(ph.kind) ? 1 : 0; if (seg.length && seg[seg.length - 1][1] === v) return; seg.push([ph.t0, v, ch.phases[j - 1], ph]); });
    if (seg.length < 2) return { first: seg[0][1], anim: '' };
    // v1.159 poses blend rather than cut. v1.160 the new pose comes in fully before the old one goes, so the figure never
    // looks see-through; and coming to a stop, the stride fades into standing over the last, slowest moments (and out
    // again as they set off), so feet never slide on the paving.
    var D = ch.D, v0 = seg[0][1], vl = seg[seg.length - 1][1], wrap = v0 !== vl, pairs = [];
    var win = function(k){ var a = seg[k][0] - (k ? seg[k - 1][0] : 0), b = (k + 1 < seg.length ? seg[k + 1][0] : D) - seg[k][0], from = seg[k][2], to = seg[k][3], pre = .1, post = .1;
      if (from && !still(from) && still(to)) { pre = Math.min(.42, (from.t1 - from.t0) * .45); post = .04; } else if (from && still(from) && !still(to)) { pre = .04; post = Math.min(.42, (to.t1 - to.t0) * .45); }
      return [Math.max(.005, Math.min(pre, a / 2.2)), Math.max(.005, Math.min(post, b / 2.2))]; };
    var edge = function(T, w, from, toV){ var m = T - w[0] + (w[0] + w[1]) * .55; return toV ? [[T - w[0], 0], [m, 1]] : [[m, 1], [T + w[1], 0]]; };
    var xs = 0;
    if (wrap) { xs = Math.min(.1, seg[1][0] / 2.2, (D - seg[seg.length - 1][0]) / 2.2); pairs.push([0, .5], [xs, v0]); } else pairs.push([0, v0]);
    for (var k = 1; k < seg.length; k++) { var w = win(k), e = edge(seg[k][0], w, seg[k - 1][1], seg[k][1]); pairs.push(e[0], e[1]); }
    if (wrap) pairs.push([D - xs, vl], [D, .5]); else pairs.push([D, vl]);
    var kt = [], vals = [];
    pairs.forEach(function(p){ var f = Number(f4(p[0] / D)); if (kt.length && f <= kt[kt.length - 1]) f = kt[kt.length - 1] + .0001; if (f > 1) return; kt.push(f); vals.push(p[1]); });
    kt[0] = 0; if (kt[kt.length - 1] !== 1) { if (kt[kt.length - 1] > .9999) kt[kt.length - 1] = 1; else { kt.push(1); vals.push(vals[vals.length - 1]); } }
    return { first: vals[0], anim: '<animate attributeName="opacity" dur="' + D + 's" begin="' + begin + 's" repeatCount="indefinite" values="' + vals.join(';') + '" keyTimes="' + kt.map(function(v){ return f4(v); }).join(';') + '"/>' };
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
  // ---- Watercolour drawing kit. Every figure is drawn in centimetres at its real size, facing right (+x), and painted
  // the way the garden is: loose hand-drawn shapes, a wash whose pigment pools darker at the edge, a pale glaze where the
  // light falls and a broken pen line just off the colour. No filters, so it stays smooth on a phone.
  function hx(c){ c = String(c).replace('#', ''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
  function mix(a, b, t){ var A = hx(a), B = hx(b); return '#' + A.map(function(v, i){ var x = Math.round(v + (B[i] - v) * t); return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  function curve(pts){
    var n = pts.length, d = 'M' + n1(pts[0][0]) + ' ' + n1(pts[0][1]);
    for (var i = 0; i < n; i++) { var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += 'C' + n1(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + n1(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + n1(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + n1(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + n1(p2[0]) + ' ' + n1(p2[1]); }
    return d + 'Z';
  }
  function blobPts(cx, cy, rx, ry, R, wob, n){ var out = [], a0 = R() * 6.283; n = n || 9; for (var i = 0; i < n; i++) { var a = a0 + i / n * 6.283, k = 1 + (R() - .5) * (wob == null ? .14 : wob); out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return out; }
  function blob(cx, cy, rx, ry, R, wob, n){ return curve(blobPts(cx, cy, rx, ry, R, wob, n)); }
  // A tapered limb (arm, leg, tail, wing feather) from a to b, wa wide at a and wb wide at b. Always 8 points, so two
  // limbs can be morphed into each other to make them move.
  function limb(a, b, wa, wb){
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, vx = -uy, vy = ux, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], wm = (wa + wb) / 2 * 1.06;
    return curve([[a[0] - ux * wa * .45, a[1] - uy * wa * .45], [a[0] + vx * wa / 2, a[1] + vy * wa / 2], [m[0] + vx * wm / 2, m[1] + vy * wm / 2], [b[0] + vx * wb / 2, b[1] + vy * wb / 2], [b[0] + ux * wb * .55, b[1] + uy * wb * .55], [b[0] - vx * wb / 2, b[1] - vy * wb / 2], [m[0] - vx * wm / 2, m[1] - vy * wm / 2], [a[0] - vx * wa / 2, a[1] - vy * wa / 2]]);
  }
  function edgeOf(col){ return mix(col, '#2b1d12', .42); }
  function wash(d, col, op, edge){ return '<path d="' + d + '" fill="' + col + '" fill-opacity="' + (op == null ? .9 : op) + '"' + (edge === 0 ? '' : ' stroke="' + edgeOf(col) + '" stroke-opacity="' + (edge || .42) + '" stroke-width="1.1" stroke-linejoin="round"') + '/>'; }
  function glaze(d, op){ return '<path d="' + d + '" fill="#ffffff" fill-opacity="' + (op || .26) + '"/>'; }
  function pen(d, w){ return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-opacity=".5" stroke-width="' + (w || .7) + '" stroke-linecap="round" stroke-dasharray="22 4 9 3" transform="translate(.6 -.5)"/>'; }
  function ease(n){ var a = []; for (var i = 0; i < n; i++) a.push('.45 0 .55 1'); return a.join(';'); }
  function cycle(attr, vals, dur, delay, kt){ var n = vals.length - 1, k = kt || []; if (!kt) for (var i = 0; i <= n; i++) k.push(f4(i / n)); return '<animate attributeName="' + attr + '" values="' + vals.join(';') + '" keyTimes="' + k.join(';') + '" calcMode="spline" keySplines="' + ease(n) + '" dur="' + dur + 's"' + (delay ? ' begin="' + n1(delay * 100) / 100 + 's"' : '') + ' repeatCount="indefinite"/>'; }
  function turn(type, vals, dur, delay, kt){ var n = vals.length - 1, k = kt || []; if (!kt) for (var i = 0; i <= n; i++) k.push(f4(i / n)); return '<animateTransform attributeName="transform" type="' + type + '" values="' + vals.join(';') + '" keyTimes="' + k.join(';') + '" calcMode="spline" keySplines="' + ease(n) + '" dur="' + dur + 's"' + (delay ? ' begin="' + n1(delay * 100) / 100 + 's"' : '') + ' repeatCount="indefinite"/>'; }

  // ---- Splashes and ripples, in the scene's own units: the water darkens and blooms with white foam, drops flick out
  // and fall back, and broken rings spread and soften, easing out the way real water does.
  function timedT(type, ch, begin, pairs){
    var kt = [], vals = [];
    pairs.forEach(function(p){ var f = Math.max(0, Math.min(1, p[0] / ch.D)); if (kt.length && f <= Number(kt[kt.length - 1])) f = Number(kt[kt.length - 1]) + .0002; if (f > 1) return; kt.push(f4(f)); vals.push(p[1]); });
    if (kt[0] !== '0') { kt.unshift('0'); vals.unshift(vals[0]); }
    if (kt[kt.length - 1] !== '1') { kt.push('1'); vals.push(vals[vals.length - 1]); }
    var ks = []; for (var i = 1; i < kt.length; i++) ks.push('.15 .6 .35 1');
    return '<animateTransform attributeName="transform" type="' + type + '" dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" calcMode="spline" keySplines="' + ks.join(';') + '" values="' + vals.join(';') + '" keyTimes="' + kt.join(';') + '"/>';
  }
  function bloom(ch, begin, t, dur, s0, s1, o, art){ return '<g opacity="0">' + timed('opacity', ch, begin, [[t - .01, 0], [t, o], [t + dur * .35, o], [t + dur, 0]]) + '<g transform="scale(' + s0 + ')">' + timedT('scale', ch, begin, [[t, s0], [t + dur, s1]]) + art + '</g></g>'; }
  function brokenRing(R, rad, w, op){ var dash = []; for (var i = 0; i < 6; i++) dash.push(n1(4 + R() * 26), n1(2 + R() * 7)); return '<path d="' + blob(0, 0, rad, rad * .92, R, .1, 12) + '" fill="none" stroke="' + FOAM + '" stroke-opacity="' + (op || .85) + '" stroke-width="' + (w || 1.5) + '" stroke-linecap="round" stroke-dasharray="' + dash.join(' ') + '" vector-effect="non-scaling-stroke"/>'; }
  function rippleAt(ch, begin, x, y, t, size, r, rings){
    var out = '<g class="life-ripple" transform="translate(' + n1(x) + ' ' + n1(y) + ')">' + bloom(ch, begin, t, 1.8, .2, 1, .16, '<path d="' + blob(0, 0, size * .7, size * .62, r, .2, 10) + '" fill="#1f7f99"/>');
    for (var i = 0; i < (rings || 2); i++) out += bloom(ch, begin, t + i * .28, 1.7 + i * .4, .12, 1 + i * .32, .8 - i * .2, brokenRing(r, size, 1.4 - i * .3));
    return out + '</g>';
  }
  function splashAt(ch, begin, ph, size, r){
    var t = ph.t1, out = '<g class="life-splash" transform="translate(' + n1(ph.at[0]) + ' ' + n1(ph.at[1]) + ')">';
    out += bloom(ch, begin, t, 2.4, .3, 1.2, .22, '<path d="' + blob(0, 0, size * .9, size * .78, r, .22, 11) + '" fill="#1f7f99"/>');
    out += bloom(ch, begin, t, 1.5, .2, 1.25, .9, '<path d="' + blob(0, 0, size * .62, size * .56, r, .3, 11) + '" fill="#dff4f7" fill-opacity=".6"/><path d="' + blob(size * .04, -size * .03, size * .45, size * .4, r, .5, 12) + '" fill="' + FOAM + '"/>');
    for (var i = 0; i < 2; i++) out += bloom(ch, begin, t + .1 + i * .3, 1.5 + i * .4, .15, 1.2 + i * .5, .85 - i * .2, brokenRing(r, size, 1.7 - i * .4));
    // flicked drops: two sprays thrown out together, a fast near one and a slower far one
    [[.5, .55, 9], [.85, .85, 7]].forEach(function(sp){
      var drops = '';
      for (var d = 0; d < sp[2]; d++) { var a = d / sp[2] * 6.283 + r() * .5, dist = size * (sp[0] + r() * .2) / 3, rd = size * (.006 + r() * .009); drops += '<ellipse cx="' + n1(Math.cos(a) * dist) + '" cy="' + n1(Math.sin(a) * dist) + '" rx="' + n1(rd * 1.5) + '" ry="' + n1(rd) + '" transform="rotate(' + Math.round(a * 57.3) + ' ' + n1(Math.cos(a) * dist) + ' ' + n1(Math.sin(a) * dist) + ')"/>'; }
      out += bloom(ch, begin, t, sp[1], .4, 3, 1, '<g fill="' + FOAM + '">' + drops + '</g>');
    });
    return out + '</g>';
  }

  // ---- People, from above, in swimwear. Children have bigger heads for their size; older swimmers move more slowly.
  // The body and head are painted once (in the layer's defs) and reused in every pose; arms and legs are soft brush
  // strokes with a darker pigment edge, so they can swing and step cheaply.
  function bone(a, b){ return 'M' + n1(a[0]) + ' ' + n1(a[1]) + 'L' + n1(b[0]) + ' ' + n1(b[1]); }
  function brush(segs, col, dur, delay, kt){
    var edge = '', paint = '';
    segs.forEach(function(sg){ var ds = sg[0], an = ds.length > 1 ? cycle('d', ds, dur, delay, kt) : '', c = sg[2] || col;
      if (!sg[3]) edge += '<path d="' + ds[0] + '" stroke="' + edgeOf(c) + '" stroke-opacity=".38" stroke-width="' + n1(sg[1] + 1.8) + '">' + an + '</path>';
      paint += '<path d="' + ds[0] + '" stroke="' + c + '" stroke-width="' + n1(sg[1]) + '">' + an + '</path>'; });
    return '<g fill="none" stroke-linecap="round">' + edge + paint + '</g>';
  }
  function person(o, id){
    var R = rng(hash(o.sex + o.style + o.suit + o.hair + (o.child ? 'c' : '') + (o.older ? 'o' : '')));
    var S = o.skin[1], SD = o.skin[2], H = o.hair, U = o.suit, T = o.older ? 1.06 : 1, hd = o.child ? 1.2 : 1, per = o.child ? .8 : o.older ? 1.4 : 1.15;
    var sh = 22.5 * T, dp = 11.5 * T, defs = '', bank = {};
    var ref = function(k, svg){ if (svg != null) { bank[k] = svg; if (id) defs += '<g id="' + id + k + '">' + svg + '</g>'; return ''; } return id ? '<use href="#' + id + k + '"/>' : bank[k]; };
    var jit = function(p){ return [p[0] + (R() - .5) * 1.2, p[1] + (R() - .5) * 1.2]; };
    var torso = curve([[dp * .95, 0], [dp * .88, sh * .42], [dp * .62, sh * .78], [dp * .2, sh * .99], [-dp * .45, sh * .97], [-dp * .9, sh * .72], [-dp, sh * .3], [-dp, -sh * .3], [-dp * .9, -sh * .72], [-dp * .45, -sh * .97], [dp * .2, -sh * .99], [dp * .62, -sh * .78], [dp * .88, -sh * .42]].map(jit));
    var shadow = '<path d="' + blob(-5, 7, 21, 27, R, .12) + '" fill="' + SHADOW + '" fill-opacity=".14"/>';
    var suitTop = o.sex === 'm' ? '' : o.suitStyle === 'bikini' ? wash(blob(3, 0, 4.6, sh * .66, R, .1), U, .92)
      : wash(curve([[dp * .8, 0], [dp * .62, sh * .42], [-dp * .1, sh * .6], [-dp * .85, sh * .5], [-dp * .9, 0], [-dp * .85, -sh * .5], [-dp * .1, -sh * .6], [dp * .62, -sh * .42]].map(jit)), U, .92) + '<path d="M4 ' + n1(sh * .4) + 'L-3 ' + n1(sh * .66) + 'M4 ' + n1(-sh * .4) + 'L-3 ' + n1(-sh * .66) + '" stroke="' + U + '" stroke-width="2.6" stroke-linecap="round"/>';
    var back = '<path d="' + blob(-dp * .35, sh * .72, 4, 4.5, R, .3, 7) + blob(-dp * .35, -sh * .72, 4, 4.5, R, .3, 7) + '" fill="' + SD + '" fill-opacity=".35"/>' + (o.sex === 'm' ? '<path d="M' + n1(-dp * .8) + ' 0H' + n1(dp * .2) + '" stroke="' + SD + '" stroke-opacity=".3" stroke-width="1.6" stroke-linecap="round"/>' : '');
    ref('b', wash(torso, S, .95) + back + suitTop + glaze(blob(4, -sh * .45, 4.6, 5.5, R, .3)) + glaze(blob(4, sh * .4, 3.4, 4.2, R, .3), .16) + pen(torso));
    var hx0 = 1.5, hr = 9.6 * hd, hw = 7.7 * hd, headD = blob(hx0, 0, hr, hw, R, .08, 10);
    var hair = (function(st){
      if (st === 'long') return wash(limb([-3, 0], [-22 * hd, 0], 13 * hd, 7 * hd), H, .95) + wash(blob(hx0 - 2, 0, hr * .88, hw * 1.04, R, .1), H, .95) + '<path d="M' + n1(hx0 + 5) + ' ' + n1(-hw * .5) + 'Q' + n1(hx0 - 6) + ' 0 ' + n1(-18 * hd) + ' 1" stroke="' + mix(H, '#ffffff', .35) + '" stroke-opacity=".45" stroke-width="1.2" fill="none"/>';
      if (st === 'bun') return wash(blob(hx0 - 1.8, 0, hr * .86, hw * 1.03, R, .08), H, .95) + wash(blob(hx0 - 10 * hd, 0, 4.3 * hd, 4.3 * hd, R, .15), H, .95);
      if (st === 'bald') return '<path d="M' + n1(hx0 - 2) + ' ' + n1(-hw * .95) + 'Q' + n1(hx0 - hr * 1.15) + ' 0 ' + n1(hx0 - 2) + ' ' + n1(hw * .95) + '" stroke="' + H + '" stroke-width="2.6" stroke-linecap="round" fill="none"/>';
      if (st === 'crop') return wash(blob(hx0 - .6, 0, hr * .9, hw * 1.02, R, .1), H, .9) + '<path d="' + blob(hx0 - 3, 0, 3, 3.6, R, .5, 7) + '" fill="' + mix(H, '#000000', .25) + '" fill-opacity=".3"/>';
      return wash(blob(hx0 - 1.6, 0, hr * .86, hw * 1.03, R, .1), H, .95);
    })(o.style);
    var face = wash(headD, S, .95) + '<path d="' + blob(hx0 + hr * .88, 0, 1.6, 1.4, R, .2, 6) + '" fill="' + SD + '" fill-opacity=".7"/><path d="' + blob(hx0 - 1, hw + .4, 1.5, 1.2, R, .2, 6) + blob(hx0 - 1, -hw - .4, 1.5, 1.2, R, .2, 6) + '" fill="' + S + '"/>';
    ref('h', face + hair + glaze(blob(hx0 + 2, -2.5, 3, 2.2, R, .3), .2) + pen(headD, .6));
    var cap = o.cap || (o.style === 'long' || o.style === 'bun' ? H : null);
    if (cap) ref('c', wash(blob(hx0 - 1, 0, hr * .95, hw * 1.05, R, .06), cap, .97) + glaze(blob(hx0, -2.4, 3.4, 2.2, R, .3), .3));
    var hip = function(s){ return [-4, s * 8.5 * T]; }, shoulder = function(s){ return [-1, s * (sh - 4)]; }, ankle = function(s, fx){ return [fx, s * 10.5 * T]; };
    var thigh = function(s, fx){ var h = hip(s); return [h[0] + (fx - h[0]) * .42, s * 9.6 * T]; };
    var legSegs = function(s, xs, delay){ var segs = [[xs.map(function(fx){ return bone(hip(s), ankle(s, fx)); }), 8.6 * T], [xs.map(function(fx){ return bone(hip(s), thigh(s, fx)); }), 12.6 * T, null, 1]];
      if (o.sex === 'm') segs.push([xs.map(function(fx){ var h = hip(s); return bone(h, [h[0] + (fx - h[0]) * .3, s * 9.4 * T]); }), 13.6 * T, U]);
      return brush(segs, S, per, delay) + brush([[xs.map(function(fx){ return bone([fx - 1, s * 10.6 * T], [fx + 5, s * 10.9 * T]); }), 5.6, SD, 1]], SD, per, delay); };
    var armSegs = function(s, hands, outs, kt, dur, delay){ return brush([[hands.map(function(hx, i){ return bone(shoulder(s), [hx, s * (sh + (outs ? outs[i] : 3))]); }), 6.8 * T]], S, dur || per, delay, kt); };
    var hipsSvg = o.sex === 'm' ? wash(blob(-10 * T, 0, 10 * T, 17.5 * T, R, .1), U, .93) : wash(blob(-9 * T, 0, 8.5 * T, 15 * T, R, .1), U, .93);
    var F = 25 * T, Bk = -23 * T;
    // Walking: legs step through, arms swing against them, the body sways a little and the head stays level.
    var walk = shadow + legSegs(1, [F, Bk, F]) + legSegs(-1, [Bk, F, Bk]) + hipsSvg + '<g>' + turn('rotate', ['-2.5', '2.5', '-2.5'], per) + ref('b') + armSegs(1, [-24, 21, -24], [0, 0, 0]) + armSegs(-1, [21, -24, 21], [0, 0, 0]) + '<g>' + turn('rotate', ['2', '-2', '2'], per) + ref('h') + '</g></g>';
    var stand = shadow + legSegs(1, [6]) + legSegs(-1, [-2]) + hipsSvg + '<g>' + turn('scale', ['1', '1.012', '1'], 3.4) + ref('b') + armSegs(1, [-6], [-.5]) + armSegs(-1, [-3], [-.5]) + '<g>' + turn('rotate', ['0', '0', '-16', '-16', '0', '0', '14', '14', '0'], 7.5) + ref('h') + '</g></g>';
    var straight = function(fx, hx){ return brush([[[bone(hip(1), [fx, 3.5])], 8.6 * T], [[bone(hip(-1), [fx, -3.5])], 8.6 * T]], S) + hipsSvg + brush([[[bone(shoulder(1), [hx, 4.5])], 6.8 * T], [[bone(shoulder(-1), [hx, -4.5])], 6.8 * T]], S); };
    // In the air: stretched out, arms together over the head, legs together.
    var dive = '<path d="' + blob(-6, 8, 34, 16, R, .12) + '" fill="' + SHADOW + '" fill-opacity=".12"/>' + straight(-40 * T, 40 * T) + ref('b') + ref('h');
    // Front crawl: the body glides just under the surface, one arm reaches over the water while the other pulls beneath
    // it, the head turns to breathe, the feet kick up foam and a soft wake trails behind.
    var cp = 1.25 * (o.child ? .8 : 1), headOn = ref(cap ? 'c' : 'h');
    var wake = '<path d="' + limb([-6, 14], [-82, 40], 7, 1.5) + limb([-6, -14], [-82, -40], 7, 1.5) + '" fill="' + FOAM + '" fill-opacity=".16"/>';
    var under = '<g opacity=".5">' + brush([[[bone(hip(1), [-44 * T, 5])], 8.6 * T], [[bone(hip(-1), [-44 * T, -5])], 8.6 * T]], S) + hipsSvg + ref('b') + '</g>';
    var kick = '<path d="' + blob(-50 * T, 2, 5, 4, R, .45, 7) + blob(-55 * T, -3, 3.6, 2.8, R, .45, 7) + '" fill="' + FOAM + '">' + cycle('fill-opacity', ['.85', '.2', '.85'], .42) + '</path>';
    var bow = '<path d="M' + n1(hx0 + 13) + ' -11Q' + n1(hx0 + 22) + ' 0 ' + n1(hx0 + 13) + ' 11" stroke="' + FOAM + '" stroke-opacity=".45" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    var crawlArm = function(s, delay){ var P = [[40, 9], [10, 17], [-26, 16], [6, 31], [40, 9]], kt = ['0', '.28', '.55', '.78', '1']; return '<g>' + cycle('opacity', ['1', '.5', '.5', '1', '1'], cp, delay, kt) + brush([[P.map(function(p){ return bone(shoulder(s), [p[0], s * p[1]]); }), 6.8 * T]], S, cp, delay, kt) + '</g>'; };
    var crawl = wake + under + kick + crawlArm(1, 0) + crawlArm(-1, -cp / 2) + '<g>' + turn('rotate', ['0', '0', '-30', '0', '0'], cp * 2, 0, ['0', '.3', '.42', '.56', '1']) + headOn + '</g>' + bow;
    // Breaststroke: arms sweep out and back in, the legs draw up and kick together, the head lifts to breathe, and a
    // broken ring spreads from each stroke.
    var bp = 1.7 * (o.older ? 1.1 : 1), bkt = ['0', '.32', '.55', '.8', '1'];
    var bArms = brush([1, -1].map(function(s){ return [[[38, 6], [22, 31], [6, 13], [30, 8], [38, 6]].map(function(p){ return bone(shoulder(s), [p[0], s * p[1]]); }), 6.8 * T]; }), S, bp, 0, bkt);
    var bLegs = brush([1, -1].map(function(s){ return [[[-42, 5], [-40, 5], [-20, 24], [-34, 30], [-42, 5]].map(function(p){ return bone(hip(s), [p[0] * T, s * p[1]]); }), 8.6 * T]; }), S, bp, 0, ['0', '.3', '.55', '.72', '1']);
    var ring = '<g opacity="0">' + cycle('opacity', ['0', '.7', '0'], bp, 0, ['0', '.5', '1']) + turn('scale', ['.4', '.4', '1.6'], bp, 0, ['0', '.5', '1']) + '<path d="' + blob(0, 0, 26, 24, R, .12, 12) + '" fill="none" stroke="' + FOAM + '" stroke-width="1.4" stroke-dasharray="16 5 24 6 9 4" vector-effect="non-scaling-stroke"/></g>';
    var breast = '<path d="' + limb([-6, 12], [-60, 30], 6, 1.5) + limb([-6, -12], [-60, -30], 6, 1.5) + '" fill="' + FOAM + '" fill-opacity=".12"/>' + ring + '<g opacity=".5">' + bLegs + hipsSvg + ref('b') + '</g><g opacity=".8">' + bArms + '</g><g>' + turn('translate', ['0 0', '0 0', '3 0', '0 0', '0 0'], bp, 0, bkt) + ref('h') + '</g>';
    // The long soft shadow a standing person throws across the paving (as in a photo taken from above): it shows the
    // whole figure, legs scissoring and arms swinging, and always falls the same way as the painting's shadows.
    var Ls = 115 * T, hipS = Ls * .46, shS = Ls * .8;
    var castOf = function(moveIt){ var leg = function(a){ return bone([hipS, 0], [2, a]); }, armS = function(a){ return bone([shS - 2, a * .5], [Ls * .5, a]); };
      return '<g opacity=".3" fill="#7d78a6">' + brush([[moveIt ? [leg(9), leg(-9), leg(9)] : [leg(4)], 9, null, 1], [moveIt ? [leg(-9), leg(9), leg(-9)] : [leg(-4)], 9, null, 1], [moveIt ? [armS(-12), armS(9), armS(-12)] : [armS(9)], 6.5, null, 1], [moveIt ? [armS(9), armS(-12), armS(9)] : [armS(-9)], 6.5, null, 1]], '#7d78a6', per) + '<path d="' + blob((hipS + shS) / 2 + 2, 0, (shS - hipS) / 2 + 4, 11 * T, R, .12, 9) + blob(Ls * .9, 0, 8.5 * hd, 7.5 * hd, R, .1, 8) + '"/></g>'; };
    return { walk: walk, stand: stand, dive: dive, crawl: crawl, breast: breast, defs: defs, castWalk: castOf(true), castStand: castOf(false) };
  }

  // ---- Dogs: each breed at its real size and shape, with its own coat, ears, tail and markings, trotting with the
  // diagonal legs moving together.
  var DOG_BREEDS = {
    golden: ['Golden retriever', 92, 30, ['#d9a35a', '#b07834', '#f2d7a2'], 'drop', 'plume', 'feather', 1],
    black: ['Black labrador', 90, 31, ['#33302d', '#181614', '#5a554f'], 'drop', 'otter', 'smooth', 1],
    chocolate: ['Chocolate labrador', 90, 31, ['#6d4329', '#4a2b19', '#94643f'], 'drop', 'otter', 'smooth', 1],
    yellow: ['Yellow labrador', 90, 31, ['#e2c08a', '#c49a5e', '#f4e2bd'], 'drop', 'otter', 'smooth', 1],
    cream: ['Cream labradoodle', 84, 30, ['#ecd8b2', '#c9ab7e', '#f9eed6'], 'drop', 'plume', 'curly', 1],
    cockapoo: ['Cockapoo', 58, 22, ['#d9a070', '#b07a48', '#f0c9a0'], 'long', 'plume', 'curly', .9],
    spaniel: ['Springer spaniel', 72, 25, ['#f3ece2', '#7a3e22', '#fffaf3'], 'long', 'thin', 'patches', 1],
    cavalier: ['Cavalier King Charles', 50, 20, ['#f4eee4', '#a8552a', '#fffaf2'], 'long', 'plume', 'blenheim', .8],
    beagle: ['Beagle', 62, 23, ['#c98a4a', '#2a2420', '#f6f1e8'], 'long', 'flag', 'tricolour', .9],
    corgi: ['Corgi', 64, 26, ['#d4823a', '#a85e22', '#f7f1e6'], 'prick', 'stub', 'corgi', .8],
    dachshund: ['Dachshund', 62, 18, ['#9a4f26', '#6a3014', '#c47a48'], 'long', 'thin', 'smooth', 1.1],
    frenchie: ['French bulldog', 42, 24, ['#c9a273', '#8a6a48', '#e6cfac'], 'bat', 'stub', 'smooth', .45],
    pug: ['Pug', 38, 22, ['#d8b98a', '#2a2420', '#efdcbc'], 'drop', 'curl', 'pug', .4],
    collie: ['Border collie', 80, 25, ['#24211f', '#141210', '#f4f1ea'], 'semi', 'plume', 'collie', 1.05],
    gsd: ['German shepherd', 98, 30, ['#b9813f', '#221d19', '#d8a76a'], 'prick', 'plume', 'saddle', 1.1],
    dalmatian: ['Dalmatian', 90, 27, ['#f4f1ea', '#1f1c1a', '#ffffff'], 'drop', 'thin', 'spots', 1],
    jack: ['Jack Russell', 44, 17, ['#f4f1ea', '#b5793e', '#ffffff'], 'semi', 'carrot', 'jack', .85],
    westie: ['West Highland terrier', 42, 20, ['#f6f3ec', '#d8d2c6', '#ffffff'], 'prick', 'carrot', 'fluffy', .7],
    staffie: ['Staffie', 62, 27, ['#7a5a42', '#4e3826', '#f4efe6'], 'semi', 'thin', 'brindle', .75],
    whippet: ['Whippet', 74, 20, ['#c9a07a', '#a07a56', '#f4ece0'], 'rose', 'thin', 'smooth', 1.15]
  };
  var DOGS = Object.freeze([['', 'No dog']].concat(Object.keys(DOG_BREEDS).map(function(k){ return [k, DOG_BREEDS[k][0]]; })));
  function dog(kind, id, still){
    var B = DOG_BREEDS[kind] || DOG_BREEDS.golden, L = B[1], W = B[2], C = B[3][0], D = B[3][1], Lt = B[3][2], ears = B[4], tailT = B[5], coat = B[6], muz = B[7];
    var R = rng(hash('dog' + kind)), small = L < 55, per = small ? .4 : L > 85 ? .62 : .52, legs = coat === 'corgi' || kind === 'dachshund' || kind === 'frenchie' || kind === 'pug' ? .55 : 1;
    var hl = L * (.2 + .06 * muz), hw = W * (kind === 'frenchie' || kind === 'pug' || kind === 'staffie' ? .78 : .64), hxc = L / 2 - hl * .5, nb = hxc - hl * .42;
    var rump = -L / 2, bodyPts = [[nb, W * .3], [nb - L * .12, W * .5], [-L * .05, W * .47], [-L * .2, W * .42], [rump + L * .12, W * .46], [rump + L * .02, W * .3], [rump - 1, 0], [rump + L * .02, -W * .3], [rump + L * .12, -W * .46], [-L * .2, -W * .42], [-L * .05, -W * .47], [nb - L * .12, -W * .5], [nb, -W * .3], [nb + 2, 0]];
    var fluffy = coat === 'curly' || coat === 'fluffy' || coat === 'feather';
    var bodyD = curve(bodyPts.map(function(p){ var k = fluffy ? 1.6 : .7; return [p[0] + (R() - .5) * k, p[1] + (R() - .5) * k]; }));
    var clip = id ? id + 'Dc' : '', headD = blob(hxc, 0, hl * .52, hw / 2, R, .08, 10), muzD = blob(hxc + hl * .42, 0, hl * .3 * Math.max(.6, muz), hw * .3, R, .1, 8);
    var markings = (function(){
      var m = '', dab = function(x, y, rx, ry, col, op){ return '<path d="' + blob(x, y, rx, ry, R, .35, 8) + '" fill="' + col + '" fill-opacity="' + (op || .92) + '"/>'; };
      if (coat === 'tricolour') m = dab(-L * .1, 0, L * .28, W * .55, D) + dab(nb - 2, 0, L * .07, W * .4, Lt, .95);
      else if (coat === 'saddle') m = dab(-L * .12, 0, L * .26, W * .5, D, .88);
      else if (coat === 'corgi' || coat === 'collie') m = dab(nb + 1, 0, L * .08, W * .5, Lt, .95) + (coat === 'collie' ? dab(rump + 4, 0, 4, W * .25, D, 0) : '');
      else if (coat === 'patches' || coat === 'blenheim') m = dab(-L * .18, W * .1, L * .14, W * .34, D) + dab(L * .08, -W * .12, L * .1, W * .26, D) + (coat === 'patches' ? [0, 1, 2, 3, 4, 5].map(function(){ return dab((R() - .5) * L * .7, (R() - .5) * W * .7, 1.4, 1.1, D, .6); }).join('') : '');
      else if (coat === 'spots') for (var i = 0; i < 34; i++) m += dab((R() - .5) * L * .95, (R() - .5) * W, 1.3 + R() * 1.3, 1.1 + R(), D, .9);
      else if (coat === 'jack') m = dab(rump + L * .16, W * .05, L * .12, W * .3, D, .9);
      else if (coat === 'brindle') for (var j = 0; j < 9; j++) m += '<path d="' + limb([-L * .4 + j * L * .09, -W * .5], [-L * .38 + j * L * .09, W * .5], 2.2, 1.6) + '" fill="' + D + '" fill-opacity=".35"/>';
      else if (coat === 'curly' || coat === 'fluffy') for (var k = 0; k < 18; k++) m += '<path d="' + blob((R() - .5) * L * .85, (R() - .5) * W * .8, 2.2, 1.8, R, .5, 6) + '" fill="' + (k % 2 ? Lt : D) + '" fill-opacity=".38"/>';
      else if (coat === 'feather') m = '<path d="' + blob(-L * .05, 0, L * .3, W * .26, R, .3) + '" fill="' + D + '" fill-opacity=".28"/>';
      else m = '<path d="' + blob(-L * .05, 0, L * .32, W * .22, R, .25) + '" fill="' + D + '" fill-opacity=".3"/>';
      return m;
    })();
    var shine = glaze(blob(-L * .02, -W * .22, L * .2, W * .12, R, .3), .2);
    var paw = function(x, y, a, b2, delay){ var d0 = blob(0, 0, 4.2 * Math.max(.7, legs), 3.2, R, .2, 7), pd = '<path d="' + d0 + '" fill="' + (coat === 'tricolour' || coat === 'corgi' || coat === 'collie' || coat === 'jack' || kind === 'staffie' ? Lt : D) + '"/>'; return '<g transform="translate(' + n1(x) + ' ' + n1(y) + ')"><g>' + (still ? '' : turn('translate', [a + ' 0', b2 + ' 0', a + ' 0'], per, delay)) + pd + '</g></g>'; };
    var st = L * .07 * legs, fx = nb - L * .1, bx = rump + L * .16, py = W * .44;
    var paws = paw(fx, py, st, -st, 0) + paw(bx, -py, st, -st, 0) + paw(fx, -py, -st, st, 0) + paw(bx, py, -st, st, 0);
    var tail = (function(){
      var at = [rump + 1, 0], tl = L * (tailT === 'stub' ? .05 : tailT === 'carrot' ? .16 : tailT === 'curl' ? .1 : .34), col = coat === 'tricolour' || coat === 'collie' ? D : coat === 'spots' ? C : C, tip = tailT === 'flag' || coat === 'collie' ? Lt : null, t2 = '';
      if (tailT === 'stub') return '';
      if (tailT === 'curl') t2 = '<path d="M0 0 m-1 -4 a4.2 4.2 0 1 0 0.1 0" fill="none" stroke="' + C + '" stroke-width="3.4"/>';
      else if (tailT === 'plume') t2 = wash(limb([0, 0], [-tl, 2], 6, 5), C, .9) + '<path d="' + blob(-tl * .55, 1, tl * .5, 5.5, R, .4, 11) + '" fill="' + Lt + '" fill-opacity=".35"/>';
      else t2 = wash(limb([0, 0], [-tl, 1], tailT === 'otter' ? 6.5 : tailT === 'carrot' ? 4.4 : 3, tailT === 'otter' ? 2.2 : 1.2), col, .92) + (tip ? '<path d="' + blob(-tl, 1, 3, 1.8, R, .2, 6) + '" fill="' + tip + '"/>' : '');
      return '<g transform="translate(' + n1(at[0]) + ' 0)"><g>' + (still ? '' : turn('rotate', ['-26', '26', '-26'], per * .8)) + t2 + '</g></g>';
    })();
    var earSvg = (function(){
      var out = '', ex = hxc - hl * .12;
      [1, -1].forEach(function(s){
        if (ears === 'prick') out += wash(limb([ex, s * hw * .3], [ex - hl * .38, s * hw * (kind === 'corgi' ? 1.02 : .82)], hl * .36, 2), kind === 'gsd' ? D : C, .95);
        else if (ears === 'bat') out += wash(blob(ex - 1, s * hw * .55, hl * .26, hw * .32, R, .12, 8), C, .95);
        else if (ears === 'long') out += wash(blob(ex - hl * .1, s * hw * .56, hl * .32, hw * .3, R, .2, 9), coat === 'tricolour' || coat === 'blenheim' || coat === 'patches' ? (coat === 'tricolour' ? C : D) : D, .95);
        else if (ears === 'semi' || ears === 'rose') out += wash(blob(ex - hl * .15, s * hw * .46, hl * .2, hw * .18, R, .2, 7), ears === 'rose' ? D : (coat === 'jack' ? D : C), .95);
        else out += wash(blob(ex - hl * .05, s * hw * .52, hl * .26, hw * .24, R, .15, 8), coat === 'pug' ? D : mix(C, D, .45), .95);
      });
      return out;
    })();
    var headMarks = coat === 'tricolour' ? '<path d="' + blob(hxc + hl * .1, 0, hl * .45, hw * .12, R, .2) + '" fill="' + Lt + '"/>' : coat === 'corgi' || coat === 'collie' ? '<path d="' + blob(hxc + hl * .1, 0, hl * .4, hw * .1, R, .2) + '" fill="' + Lt + '"/>' : coat === 'jack' || coat === 'blenheim' || coat === 'patches' ? '<path d="' + blob(hxc - hl * .1, 0, hl * .32, hw * .44, R, .2) + '" fill="' + D + '" fill-opacity=".9"/><path d="' + blob(hxc + hl * .05, 0, hl * .32, hw * .1, R, .2) + '" fill="' + Lt + '"/>' : coat === 'spots' ? [0, 1, 2].map(function(){ return '<path d="' + blob(hxc + (R() - .5) * hl * .6, (R() - .5) * hw * .6, 1.2, 1, R, .3, 6) + '" fill="' + D + '"/>'; }).join('') : '';
    var muzzle = '<path d="' + muzD + '" fill="' + (coat === 'pug' || kind === 'frenchie' || coat === 'saddle' ? D : coat === 'smooth' && kind !== 'whippet' ? mix(C, D, .25) : Lt) + '" fill-opacity=".92"/><path d="' + blob(hxc + hl * .42 + hl * .3 * Math.max(.6, muz) - 1.4, 0, 1.9, 1.6, R, .2, 6) + '" fill="#1a1412"/>';
    var headArt = earSvg + wash(headD, C, .95) + headMarks + muzzle + glaze(blob(hxc - 1, -hw * .2, hl * .2, hw * .12, R, .3), .2) + pen(headD, .6), headRef = id ? '<use href="#' + id + 'Dh"/>' : headArt;
    var headG = function(nod){ return '<g>' + (nod && !still ? turn('translate', ['0 0', '1.2 0', '0 0'], per / 2) : '') + headRef + '</g>'; };
    var shadow = '<path d="' + blob(-2, W * .2, L * .55, W * .62, R, .12) + '" fill="' + SHADOW + '" fill-opacity=".15"/>';
    var bodyArt = wash(bodyD, C, .95) + '<g' + (clip ? ' clip-path="url(#' + clip + ')"' : '') + '>' + markings + '</g>' + shine + pen(bodyD), body = id ? '<use href="#' + id + 'Db"/>' : bodyArt;
    var look = still ? '' : turn('rotate', ['0', '0', '-18', '-18', '0', '0', '16', '16', '0'], 6.5);
    return {
      walk: shadow + paws + tail + body + headG(true),
      stand: shadow + paws.replace(/<animateTransform[^>]*\/>/g, '') + tail + body + '<g transform="translate(' + n1(nb) + ' 0)"><g>' + look + '<g transform="translate(' + n1(-nb) + ' 0)">' + headG(false) + '</g></g></g>',
      len: L,
      defs: id ? '<clipPath id="' + clip + '"><path d="' + bodyD + '"/></clipPath><g id="' + id + 'Db">' + bodyArt + '</g><g id="' + id + 'Dh">' + headArt + '</g>' : ''
    };
  }
  // A little still painting of a breed for the editor's dog buttons.
  function dogPicture(kind, size){ if (!DOG_BREEDS[kind]) return ''; var a = dog(kind, 'pcDogPic' + kind, true), L = Math.max(a.len, 70), w = size || 44; // drawn to each other's size: a pug is smaller than a shepherd
    return '<svg class="pc-dog-picture" viewBox="' + n1(-L * .62) + ' ' + n1(-L * .31) + ' ' + n1(L * 1.24) + ' ' + n1(L * .62) + '" width="' + w + '" height="' + Math.round(w / 2) + '" aria-hidden="true"><defs>' + a.defs + '</defs>' + a.stand + '</svg>'; }

  // ---- Garden and pond wildlife, all at their real size (cm), facing right.
  function swallow(){
    var R = rng(41), wing = function(s){ return wash('M3 ' + (s * 1.4) + ' Q1 ' + (s * 9) + ' -6.5 ' + (s * 16.5) + ' Q-2 ' + (s * 8) + ' -1.6 ' + (s * 2.4) + 'Z', '#1d2747', .95); };
    return '<g><g>' + turn('scale', ['1 1', '1 .3', '1 1', '1 1'], 1.1, 0, ['0', '.16', '.32', '1']) + wing(1) + wing(-1) + '<path d="M1 7 Q-2 10 -5 14 M1 -7 Q-2 -10 -5 -14" stroke="#4a6aa8" stroke-opacity=".5" stroke-width=".6" fill="none"/></g>' + wash(limb([-3.5, .6], [-13, 3.4], 1.8, .45), '#1d2747', .95, 0) + wash(limb([-3.5, -.6], [-13, -3.4], 1.8, .45), '#1d2747', .95, 0) + wash(blob(.5, 0, 6, 2.5, R, .1), '#22305a', .97) + wash(blob(5.8, 0, 2.6, 2.4, R, .1), '#22305a', .97) + '<path d="' + blob(.5, -.6, 3, .9, R, .3) + '" fill="#5a7cc0" fill-opacity=".5"/><circle cx="8" cy="0" r=".8" fill="#b8402a"/></g>';
  }
  var BUTTERFLIES = [['#b8322a', '#2b2b6a', '#f2e2a0', 'peacock'], ['#e0702e', '#2a2420', '#f2d24a', 'tortoiseshell'], ['#f6f3e8', '#6a6a6a', '#2a2a2a', 'white'], ['#e3dc6e', '#c9b436', '#d9822e', 'brimstone'], ['#2a2420', '#d4462e', '#f4f1ea', 'admiral']];
  function butterfly(i){
    var c = BUTTERFLIES[i % BUTTERFLIES.length], R = rng(70 + i);
    var fw = function(s){ return curve([[.4, s * .3], [1.4, s * 1.6], [1.9, s * 3.1], [.6, s * 3], [-.6, s * 2.3], [-.4, s * .6]]); }, hw = function(s){ return curve([[-.2, s * .4], [-.9, s * 1.3], [-1.9, s * 2.2], [-1.2, s * 2.7], [-.1, s * 2.2], [.2, s * .8]]); };
    var marks = function(s){ if (c[3] === 'peacock') return '<circle cx="1.2" cy="' + (s * 2.3) + '" r=".55" fill="' + c[2] + '"/><circle cx="1.2" cy="' + (s * 2.3) + '" r=".3" fill="' + c[1] + '"/><circle cx="-1.1" cy="' + (s * 1.9) + '" r=".45" fill="' + c[1] + '"/>'; if (c[3] === 'tortoiseshell') return '<path d="' + blob(.9, s * 1.5, .5, .35, R, .3, 6) + '" fill="' + c[1] + '"/><path d="' + blob(1.5, s * 2.5, .35, .3, R, .3, 6) + '" fill="' + c[2] + '"/>'; if (c[3] === 'white') return '<path d="' + blob(1.5, s * 2.8, .45, .35, R, .3, 6) + '" fill="' + c[1] + '"/><circle cx=".8" cy="' + (s * 1.9) + '" r=".25" fill="' + c[2] + '"/>'; if (c[3] === 'brimstone') return '<circle cx=".9" cy="' + (s * 1.8) + '" r=".2" fill="' + c[2] + '"/>'; return '<path d="' + limb([.3, s * 1.2], [1.1, s * 2.7], .5, .4) + '" fill="' + c[1] + '"/><circle cx="1.5" cy="' + (s * 2.8) + '" r=".2" fill="' + c[2] + '"/>'; };
    var wings = [1, -1].map(function(s){ return wash(hw(s), c[0], .9, .55) + wash(fw(s), c[0], .92, .55) + marks(s); }).join('');
    return '<g><g>' + turn('scale', ['1 1', '1 .18', '1 1', '1 .25', '1 1', '1 1'], .62, 0, ['0', '.15', '.3', '.45', '.6', '1']) + wings + '</g>' + wash(limb([-1.7, 0], [1.3, 0], .6, .45), '#2a2420', .95, 0) + '<path d="M1.3 .2 Q2.2 .5 2.6 1 M1.3 -.2 Q2.2 -.5 2.6 -1" stroke="#2a2420" stroke-width=".18" fill="none"/></g>';
  }
  function robin(){
    var R = rng(53);
    return '<g><path d="' + blob(-1, 1.6, 6.2, 4, R, .15) + '" fill="' + SHADOW + '" fill-opacity=".14"/>' + wash(limb([-4.5, 0], [-9.5, 0], 2.6, 3.2), '#6d5640', .95) + wash(blob(-.5, 0, 5.4, 3.5, R, .12), '#8a6b4a', .96) + '<path d="' + blob(-1.5, 2.4, 3.2, 1, R, .3) + '" fill="#6d5640" fill-opacity=".6"/><path d="' + blob(-1.5, -2.4, 3.2, 1, R, .3) + '" fill="#6d5640" fill-opacity=".6"/>' +
      '<g>' + turn('translate', ['0 0', '0 0', '1.4 0', '0 0', '0 0'], 2.2, 0, ['0', '.6', '.68', '.76', '1']) + wash(blob(3.4, 0, 2.6, 3.2, R, .12), '#e0662f', .95) + wash(blob(4.4, 0, 2.3, 2.1, R, .1), '#8a6b4a', .97) + '<path d="M6.5 0 L7.8 0" stroke="#3a2a1c" stroke-width=".7" stroke-linecap="round"/><circle cx="5.2" cy="-1" r=".35" fill="#1a1412"/><circle cx="5.2" cy="1" r=".35" fill="#1a1412"/></g>' + glaze(blob(-1, -1.2, 2, .9, R, .3), .2) + '</g>';
  }
  function dragonfly(blue){
    var col = blue ? '#3a8fd8' : '#d64a2a', R = rng(blue ? 61 : 62), w = function(x, y, s){ return '<path d="' + blob(x, y, .75, 2.3, R, .1, 8) + '" fill="#ffffff" fill-opacity=".45" stroke="' + INK + '" stroke-opacity=".28" stroke-width=".16"/>'; };
    return '<g><g>' + cycle('opacity', ['1', '.5', '1'], .1) + w(1.4, 2.6) + w(1.4, -2.6) + w(.2, 2.4) + w(.2, -2.4) + '</g>' + wash(limb([-5.6, 0], [0, 0], .5, .75), col, .95, .3) + '<path d="M-5 0 H-.6" stroke="' + mix(col, '#000000', .4) + '" stroke-width=".7" stroke-dasharray=".35 .7" stroke-opacity=".6"/>' + wash(blob(1, 0, 1.2, .9, R, .1, 7), mix(col, '#2a3a2a', .3), .95, .3) + wash(blob(2.3, 0, .8, 1.05, R, .1, 7), col, .95, .3) + '</g>';
  }
  function duck(male){
    var R = rng(male ? 81 : 82), body = male ? '#b8b2a6' : '#9a7650', out = '<g>';
    out += '<path d="' + limb([-14, 10], [-70, 28], 6, 1.5) + '" fill="' + FOAM + '" fill-opacity=".2"/><path d="' + limb([-14, -10], [-70, -28], 6, 1.5) + '" fill="' + FOAM + '" fill-opacity=".2"/>';
    out += '<g opacity="0">' + cycle('opacity', ['0', '.55', '0'], 2.4) + '<g>' + turn('scale', ['.6', '1.5', '1.5'], 2.4) + '<path d="' + blob(0, 0, 26, 18, R, .12, 12) + '" fill="none" stroke="' + FOAM + '" stroke-width="1.2" stroke-dasharray="14 5 22 7 8 4" vector-effect="non-scaling-stroke"/></g></g>';
    out += '<g>' + turn('rotate', ['-2.5', '2.5', '-2.5'], 2.6) + wash(blob(-3, 0, 22, 12, R, .1, 11), body, .95);
    if (male) out += '<path d="' + blob(-6, 0, 12, 7, R, .2) + '" fill="#8f897e" fill-opacity=".45"/>' + wash(blob(-22, 0, 3.6, 4.6, R, .2), '#f2efe8', .95) + wash(blob(-25.5, 0, 2.6, 2, R, .2), '#2b2b2b', .95) + wash(blob(9, 0, 8, 10, R, .12), '#7a4630', .95) + '<path d="' + limb([13.2, -5], [13.2, 5], 1.6, 1.6) + '" fill="#ffffff" fill-opacity=".9"/>' + wash(blob(18, 0, 6.6, 5.6, R, .1), '#2f6e45', .97) + glaze(blob(18, -2, 3, 1.6, R, .3), .3) + wash(limb([23.5, 0], [29.5, 0], 4.2, 3), '#e2c03a', .97, .3) + '<path d="' + blob(-8, 7.8, 3, 1.4, R, .3) + '" fill="#3a5fb0" fill-opacity=".8"/><path d="' + blob(-8, -7.8, 3, 1.4, R, .3) + '" fill="#3a5fb0" fill-opacity=".8"/>';
    else out += [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(function(){ return '<path d="' + blob(-3 + (R() - .5) * 34, (R() - .5) * 18, 1.6, 1, R, .4, 6) + '" fill="#6b4f30" fill-opacity=".55"/>'; }).join('') + wash(blob(-22, 0, 3.4, 4, R, .2), '#7a5a3a', .95) + wash(blob(17, 0, 6.2, 5.2, R, .1), '#8a6a46', .97) + '<path d="M13 -1.6 L21.5 -1.2 M13 1.6 L21.5 1.2" stroke="#4a3520" stroke-width=".8" stroke-opacity=".7"/>' + wash(limb([22.5, 0], [28.5, 0], 4, 2.8), '#d9883a', .97, .3) + '<path d="' + blob(25.5, 0, 1.6, 1.2, R, .3, 6) + '" fill="#4a3520" fill-opacity=".7"/>';
    out += pen(blob(-3, 0, 22, 12, R, .1, 11)) + '</g></g>';
    return out;
  }
  function frog(){
    var R = rng(91);
    return '<g>' + wash(blob(-2.6, 2.7, 2.3, 1.2, R, .2, 7), '#5a9440', .95) + wash(blob(-2.6, -2.7, 2.3, 1.2, R, .2, 7), '#5a9440', .95) + wash(blob(2.3, 2.3, 1, .7, R, .2, 6), '#5a9440', .95) + wash(blob(2.3, -2.3, 1, .7, R, .2, 6), '#5a9440', .95) + wash(blob(0, 0, 3.7, 2.8, R, .12, 9), '#6ea64c', .96) +
      [0, 1, 2, 3, 4].map(function(){ return '<path d="' + blob((R() - .6) * 4.5, (R() - .5) * 3.6, .6, .45, R, .4, 6) + '" fill="#3f6e2e" fill-opacity=".7"/>'; }).join('') + '<circle cx="2.2" cy="-1.4" r=".85" fill="#9fcf6e"/><circle cx="2.2" cy="1.4" r=".85" fill="#9fcf6e"/><circle cx="2.45" cy="-1.4" r=".38" fill="#1a1a1a"/><circle cx="2.45" cy="1.4" r=".38" fill="#1a1a1a"/>' + glaze(blob(-.4, -1, 1.6, .8, R, .3), .25) + '</g>';
  }
  function kingfisher(){
    var R = rng(97), wing = function(s){ return wash('M2.5 ' + (s * 1.2) + ' Q.5 ' + (s * 7) + ' -4.5 ' + (s * 12) + ' Q-1.5 ' + (s * 6) + ' -1.2 ' + (s * 2) + 'Z', '#1a7fc0', .95); };
    return '<g><g>' + turn('scale', ['1 1', '1 .25', '1 1'], .14) + wing(1) + wing(-1) + '</g>' + wash(limb([-3.2, 0], [-7.5, 0], 2, 2.4), '#1677b0', .95) + wash(blob(0, 0, 4.6, 2.1, R, .1), '#1688c9', .97) + '<path d="' + limb([-3, 0], [3, 0], 1.1, .9) + '" fill="#4fd8e0" fill-opacity=".9"/><path d="' + blob(.8, 1.9, 2.2, .7, R, .3) + '" fill="#e8823a"/><path d="' + blob(.8, -1.9, 2.2, .7, R, .3) + '" fill="#e8823a"/>' + wash(blob(4.4, 0, 2.3, 2.2, R, .1), '#1677b0', .97) + '<path d="' + blob(4.6, 1.6, 1, .6, R, .3, 6) + '" fill="#e8823a"/><path d="' + blob(4.6, -1.6, 1, .6, R, .3, 6) + '" fill="#e8823a"/>' + wash(limb([6.3, 0], [11.5, 0], 1.1, .3), '#2a2420', .97, 0) + '</g>';
  }
  function bee(){
    var R = rng(99);
    return '<g><g>' + cycle('opacity', ['1', '.3', '1'], .08) + '<path d="' + blob(0, -.9, .5, .7, R, .2, 6) + '" fill="#ffffff" fill-opacity=".6"/><path d="' + blob(0, .9, .5, .7, R, .2, 6) + '" fill="#ffffff" fill-opacity=".6"/></g>' + wash(blob(0, 0, .85, .6, R, .25, 8), '#e2b02e', .97, .3) + '<path d="M-.35 -.55 V.55 M.25 -.58 V.58" stroke="#2a2420" stroke-width=".22"/></g>';
  }

  // ---- The whole layer
  function build(g){
    var sc = sceneOf(g.layout), B = g.box, x0 = B.x0, y0 = B.y0, x1 = B.x1, y1 = B.y1, cx = B.cx, cy = B.cy, pw = x1 - x0, ph = y1 - y0;
    if (!sc.on) return '';
    var r = rng(hash(g.seed + '|life')), ppm = g.ppm, _c = (CORNER = .5 * g.ppm, AVOID = g.avoid || []), s = Math.max(1.1, Math.min(2.8, ppm * .45 / 16 * 1.25)), samples = g.samples, N = samples.length;
    // Everything alive is drawn in centimetres at its real size. Small creatures are drawn a little larger than life
    // (or they would vanish), but never so large that a bird looks bigger than a person.
    var real = function(exag, minScale){ return Math.max(minScale, ppm / 100 * exag); };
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
    MPATHS = []; MCACHE = {}; MN = 0; MUID = uid + 'M';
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
      var art = person(o, uid + 'P' + idx), k = real(1.2, .42) * (o.child ? .72 : 1), sp = walkSpeed * (o.child ? 1.25 : o.older ? .75 : 1), start = ring(o.role === 'lengths' || o.role === 'kid' || o.role === 'gentle' && o.late ? homeB : homeA, walkOff + (idx % 2) * 6);
      var steps = [], edgeI, jumpTo, ch, swimPts;
      if (o.role === 'jump' || o.role === 'kid') {
        edgeI = o.role === 'kid' ? (sideI + (o.late ? 5 : 0)) % N : deepI;
        var startI = o.role === 'kid' ? homeB : homeA;
        jumpTo = inWater(edgeI, (o.role === 'kid' ? .9 : 1.25) * ppm);
        steps.push({ kind: 'stand', dur: o.late ? 2.4 : 1.6 });
        steps.push({ kind: 'walk', to: around(startI, edgeI, walkOff).concat([g.outward(edgeI, 3)]), speed: sp });
        steps.push({ kind: 'stand', dur: o.role === 'kid' ? .7 : 1.3 });
        steps.push({ kind: 'jump', to: [jumpTo], dur: o.role === 'kid' ? .6 : .75, splash: true });
        if (o.role === 'kid') { var c0 = jumpTo, play = []; for (var a = 1; a <= 7; a++) { var ang = a / 7 * Math.PI * 2, p = [c0[0] + Math.cos(ang) * .8 * ppm, c0[1] - .6 * ppm + Math.sin(ang) * .6 * ppm]; if (g.inPool(p[0], p[1])) play.push(p); } if (!play.length) play.push(c0); steps.push({ kind: 'breast', to: play, speed: .45 * ppm }); }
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
      defs.push(art.defs);
      ch = choreo(start, steps);
      var begin = -((idx * 7.3 + (o.late ? 3.1 : 0)) % ch.D);
      if (idx === 0) { var jp = ch.phases.filter(function(p){ return p.kind === 'jump'; })[0]; poseT = jp ? (jp.t0 + jp.t1 * 2) / 3 : ch.D * .3; }
      var jumpScale = '';
      ch.phases.forEach(function(ph){ if (ph.kind === 'jump') { var c0 = Math.max(.002, ph.t0 - .34), apex = ph.t0 + (ph.t1 - ph.t0) * .44; jumpScale = '<animateTransform attributeName="transform" type="scale" dur="' + ch.D + 's" begin="' + begin + 's" repeatCount="indefinite" calcMode="spline" values="1;1;.92;1.48;.84;1;1" keyTimes="0;' + f4(c0 / ch.D) + ';' + f4(ph.t0 / ch.D) + ';' + f4(apex / ch.D) + ';' + f4(ph.t1 / ch.D) + ';' + f4(ph.t1 / ch.D + .0004) + ';1" keySplines="0 0 1 1;.4 0 .6 1;.12 .62 .32 1;.62 0 .86 .36;0 0 1 1;0 0 1 1"/>'; } });
      var body = layer(ch, begin, function(k2){ return k2 === 'walk'; }, art.walk) + layer(ch, begin, function(k2){ return k2 === 'stand'; }, art.stand) + layer(ch, begin, function(k2){ return k2 === 'jump'; }, art.dive) + layer(ch, begin, function(k2){ return k2 === 'crawl'; }, art.crawl) + layer(ch, begin, function(k2){ return k2 === 'breast'; }, art.breast);
      parts.people.push('<g class="life-cast">' + motion(ch, begin, '0') + '<g transform="rotate(50) scale(' + n1(k * 100) / 100 + ')">' + layer(ch, begin, function(k2){ return k2 === 'walk'; }, art.castWalk) + layer(ch, begin, function(k2){ return k2 === 'stand'; }, art.castStand) + '</g></g>');
      parts.people.push('<g class="life-person" data-life-who="' + (o.child ? 'child' : o.sex === 'f' ? 'woman' : 'man') + '">' + motion(ch, begin) + '<g>' + jumpScale + '<g transform="scale(' + n1(k * 100) / 100 + ')">' + body + '</g></g></g>');
      // v1.160 the wake: where the swimmer was a moment ago, soft broken arcs that widen and fade as they fall behind
      if (ch.phases.some(function(p){ return p.kind === 'crawl' || p.kind === 'breast'; })) [.4, .9].forEach(function(lag, wi){
        var b2 = Math.round(((begin + lag - ch.D) % ch.D) * 100) / 100, vis = showWhen(ch, b2, function(k2){ return k2 === 'crawl' || k2 === 'breast'; }), sz = k * (.95 + wi * .75);
        parts.people.push('<g class="life-wake" opacity="' + vis.first + '">' + vis.anim + motion(ch, b2) + '<g transform="scale(' + n1(sz * 100) / 100 + ')" opacity="' + (wi ? '.32' : '.5') + '"><path d="M-4 -26Q-16 0 -4 26M-12 -34Q-26 0 -12 34" fill="none" stroke="' + FOAM + '" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="14 6 20 7" vector-effect="non-scaling-stroke"/></g></g>');
      });
      ch.phases.forEach(function(ph){ if (ph.splash) parts.people.push(splashAt(ch, begin, ph, 1.1 * ppm * (o.child ? .7 : 1), r)); if (ph.ripple) parts.people.push(rippleAt(ch, begin, ph.at[0], ph.at[1], ph.t1 - .6, .8 * ppm, r, 3)); });
    });

    // --- The dog trots round, stops to sniff, looks at the water
    if (sc.dog) {
      var dA = dog(sc.dog, uid), dk2 = real(1.15, .4), d0 = (homeA + Math.floor(N * .55)) % N, dStart = ring(d0, dogOff), dsp = 1.35 * ppm, quarter = Math.floor(N / 3);
      var dch = choreo(dStart, [{ kind: 'walk', to: around(d0, d0 + quarter, dogOff, 1), speed: dsp }, { kind: 'stand', dur: 2.6 }, { kind: 'walk', to: around(d0 + quarter, d0 + 2 * quarter, dogOff, 1), speed: dsp }, { kind: 'walk', to: [g.outward((d0 + 2 * quarter) % N, g.copW + 6)], dur: 1 }, { kind: 'stand', dur: 2.4 }, { kind: 'walk', to: [ring(d0 + 2 * quarter, dogOff)].concat(around(d0 + 2 * quarter, d0, dogOff, 1)), speed: dsp }, { kind: 'stand', dur: 1.8 }]);
      defs.push(dA.defs);
      parts.animals.push('<g class="life-dog" data-life-dog="' + esc(sc.dog) + '">' + motion(dch, -4) + '<g transform="scale(' + n1(dk2 * 100) / 100 + ')">' + layer(dch, -4, function(k2){ return k2 === 'walk'; }, dA.walk) + layer(dch, -4, function(k2){ return k2 === 'stand'; }, dA.stand) + '</g></g>');
    }

    // --- Wildlife (outdoors only)
    var A = g.art, garden = function(){ for (var t = 0; t < 40; t++) { var p = [A[0] + 30 + r() * (A[2] - A[0] - 60), A[1] + 30 + r() * (A[3] - A[1] - 60)]; if (p[0] > T[0] - 14 && p[0] < T[2] + 14 && p[1] > T[1] - 14 && p[1] < T[3] + 14) continue; if (g.yard && p[0] > g.yard.x - 10 && p[0] < g.yard.x + g.yard.w + 10 && p[1] > g.yard.y - 10 && p[1] < g.yard.y + g.yard.h + 10) continue; return p; } return [A[0] + 40, A[1] + 40]; };
    function flyer(art, pts, speed, size, idle, begin, cls, shadow){
      var ch2 = choreo(pts[0], [{ kind: 'fly', to: pts.slice(1), speed: speed }, { kind: 'rest', dur: idle }]);
      var vis = showWhen(ch2, begin, function(k2){ return k2 === 'fly'; });
      var g2 = '<g class="' + cls + '" opacity="' + vis.first + '">' + vis.anim + motion(ch2, begin, 'auto', CORNER * 5) + '<g transform="scale(' + n1(size * 100) / 100 + ')">' + art + '</g></g>';
      if (shadow) { var sh = pts.map(function(p){ return [p[0] + shadow[0], p[1] + shadow[1]]; }), chs = choreo(sh[0], [{ kind: 'fly', to: sh.slice(1), speed: speed }, { kind: 'rest', dur: idle }]); chs.D = ch2.D; var vs = showWhen(chs, begin, function(k2){ return k2 === 'fly'; }); g2 = '<g class="' + cls + '-shadow" opacity="' + vs.first + '">' + vs.anim + motion(chs, begin, 'auto', CORNER * 5) + '<g transform="scale(' + n1(size * 100) / 100 + ')"><path d="M4 0 Q0 9 -6 16 Q-3 4 -10 0 Q-3 -4 -6 -16 Q0 -9 4 0Z" fill="' + SHADOW + '" fill-opacity=".1"/></g></g>' + g2; }
      return { svg: g2, ch: ch2 };
    }
    if (sc.wildlife && !g.indoor) {
      var VX = g.vb[0], VY = g.vb[1], VW = g.vb[2], VH = g.vb[3];
      // swallows sweep across the garden; one skims the pool to drink
      for (var b = 0; b < 3; b++) {
        var yA = VY + VH * (.15 + r() * .55), yB = VY + VH * (.15 + r() * .55), from = [VX - 40, yA], to = [VX + VW + 40, yB], mid = [VX + VW * (.35 + r() * .3), (yA + yB) / 2 + (r() - .5) * 160];
        var path = b === 0 ? [from, [cx - pw * .35, cy - ph * .1], [cx, cy + ph * .1], [cx + pw * .35, cy - ph * .1], to] : [from, mid, to];
        if (b % 2) path = path.slice().reverse().map(function(p){ return p; });
        var fl = flyer(swallow(), path, (5.5 + r() * 2) * ppm, real(1.5, .22), 6 + r() * 7, -(b * 4.1), 'life-bird', [26, 34]);
        parts.wild.push(fl.svg);
        if (b === 0) { var tTouch = fl.ch.phases[0].t0 + (fl.ch.phases[0].t1 - fl.ch.phases[0].t0) * .5; parts.wild.push(rippleAt(fl.ch, -(b * 4.1), cx, cy + ph * .1, tTouch, .5 * ppm, r, 2)); }
      }
      // butterflies drift between the flowers
      // butterflies drift along the flower borders, never over the pool
      var band = function(t, lat){ var i0 = [T[0] - 18, T[1] - 18, T[2] + 18, T[3] + 18], o0 = [A[0] + 26, A[1] + 26, A[2] - 26, A[3] - 26], m = [(i0[0] + o0[0]) / 2, (i0[1] + o0[1]) / 2, (i0[2] + o0[2]) / 2, (i0[3] + o0[3]) / 2], W2 = m[2] - m[0], H2 = m[3] - m[1], per = 2 * (W2 + H2), d = ((t % 1) + 1) % 1 * per, p, half;
        if (d < W2) { p = [m[0] + d, m[1]]; half = (i0[1] - o0[1]) / 2; p[1] += lat * half; } else if (d < W2 + H2) { p = [m[2], m[1] + d - W2]; half = (o0[2] - i0[2]) / 2; p[0] += lat * half; } else if (d < 2 * W2 + H2) { p = [m[2] - (d - W2 - H2), m[3]]; half = (o0[3] - i0[3]) / 2; p[1] += lat * half; } else { p = [m[0], m[3] - (d - 2 * W2 - H2)]; half = (i0[0] - o0[0]) / 2; p[0] += lat * half; }
        if (g.yard && p[0] > g.yard.x - 12 && p[0] < g.yard.x + g.yard.w + 12 && p[1] > g.yard.y - 12 && p[1] < g.yard.y + g.yard.h + 12) p = [p[0], g.yard.y + g.yard.h + 22]; return p; };
      for (var bf = 0; bf < (g.nat ? 4 : 3); bf++) { var tb = r(), bp = [band(tb, r() * 1.4 - .7)]; for (var bq = 0; bq < 7; bq++) { tb += (r() < .5 ? -1 : 1) * (.015 + r() * .035); bp.push(band(tb, r() * 1.4 - .7)); } bp.push(bp[0]); parts.wild.push(flyer(butterfly(bf), bp, .6 * ppm, real(2.6, 1.7), .01, -(bf * 3.7), 'life-butterfly').svg); }
      // a robin hops about the edge of the paving
      if (!g.nat) { var rb0 = band(r(), r() - .5), hops = [rb0], rsteps = []; for (var h = 0; h < 6; h++) { var lp = hops[hops.length - 1], np = [lp[0] + (r() - .5) * 44, lp[1] + (r() - .5) * 30]; if (Math.hypot(np[0] - rb0[0], np[1] - rb0[1]) > 40) np = [(np[0] + rb0[0]) / 2, (np[1] + rb0[1]) / 2]; hops.push(np); rsteps.push({ kind: 'hop', to: [np], dur: .22 }, { kind: 'peck', dur: .9 + r() * 1.4 }); } rsteps.push({ kind: 'hop', to: [rb0], dur: .3 }, { kind: 'peck', dur: 1.2 }); var rch = choreo(rb0, rsteps); parts.wild.push('<g class="life-robin">' + motion(rch, -2) + '<g transform="scale(' + n1(real(1.8, .6) * 100) / 100 + ')">' + robin() + '</g></g>'); }
      if (g.nat) {
        var zone = function(want, tries){ for (var t2 = 0; t2 < (tries || 60); t2++) { var p2 = [x0 + r() * pw, y0 + r() * ph]; if (want.indexOf(g.nat.zoneOf(p2[0], p2[1])) >= 0) return p2; } return [cx, cy]; };
        // dragonflies dart and hover over the planting
        for (var df = 0; df < 3; df++) { var dp = zone(['p', 'l']), dsteps = []; for (var dd = 0; dd < 7; dd++) { dsteps.push({ kind: 'hover', dur: .8 + r() * 1.6 }, { kind: 'dart', to: [zone(dd % 3 ? ['p', 'l'] : ['p', 'l', 's'])], dur: .35 + r() * .3 }); } dsteps.push({ kind: 'dart', to: [dp], dur: .4 }); var dch2 = choreo(dp, dsteps); parts.wild.push('<g class="life-dragonfly">' + motion(dch2, -(df * 2.3)) + '<g transform="scale(' + n1(real(2.2, 1) * 100) / 100 + ')">' + dragonfly(df % 2 === 0) + '</g></g>'); }
        // a pair of mallards paddle slowly round the lily zone
        var lz = []; for (var lzq = 0; lzq < 7; lzq++) lz.push(zone(['l', 's'])); lz.sort(function(a2, b2){ return Math.atan2(a2[1] - cy, a2[0] - cx) - Math.atan2(b2[1] - cy, b2[0] - cx); }); lz.push(lz[0]);
        [true, false].forEach(function(male, mi){ var off = mi ? 16 : 0, pts3 = lz.map(function(p){ return [p[0] - off, p[1] + off * .5]; }); var dk = choreo(pts3[0], [{ kind: 'swim', to: pts3.slice(1), speed: .28 * ppm }]); parts.wild.push('<g class="life-duck">' + motion(dk, -(mi * 2.2)) + '<g transform="scale(' + n1(real(1.1, .3) * 100) / 100 + ')">' + duck(male) + '</g></g>'); });
        // a frog hops from lily pad to lily pad
        var pads = (g.nat.lilies || []).slice(0, 6); if (pads.length >= 2) { var fsteps = []; for (var fp = 1; fp <= pads.length; fp++) fsteps.push({ kind: 'sit', dur: 2.4 + r() * 2.5 }, { kind: 'hop', to: [pads[fp % pads.length]], dur: .45, ripple: true }); var fch = choreo(pads[0], fsteps); parts.wild.push('<g class="life-frog">' + motion(fch, -1) + '<g transform="scale(' + n1(real(2.2, 1) * 100) / 100 + ')">' + frog() + '</g></g>'); fch.phases.forEach(function(ph){ if (ph.ripple) parts.wild.push(rippleAt(fch, -1, ph.at[0], ph.at[1], ph.t1, .3 * ppm, r, 2)); }); }
        // a kingfisher flashes across and dives
        var kd = zone(['l']), kpath = [[VX - 30, kd[1] - 120], [kd[0] - 60, kd[1] - 20], kd, [kd[0] + 70, kd[1] - 30], [VX + VW + 30, kd[1] - 140]];
        var kf = flyer(kingfisher(), kpath, 9 * ppm, real(1.8, .55), 16, -6, 'life-kingfisher');
        parts.wild.push(kf.svg); var kt = 0, acc = 0, tot = 0; for (var kk = 1; kk < kpath.length; kk++) tot += Math.hypot(kpath[kk][0] - kpath[kk - 1][0], kpath[kk][1] - kpath[kk - 1][1]); for (var kk2 = 1; kk2 <= 2; kk2++) acc += Math.hypot(kpath[kk2][0] - kpath[kk2 - 1][0], kpath[kk2][1] - kpath[kk2 - 1][1]); kt = (acc / tot) * kf.ch.phases[0].t1;
        parts.wild.push(splashAt(kf.ch, -6, { at: kd, t1: kt }, .6 * ppm, r));
        // bees round the moist edge
        if (g.nat.bog) { var bg = g.nat.bog; for (var be = 0; be < 3; be++) { var bpts = []; for (var bq2 = 0; bq2 < 8; bq2++) bpts.push([bg[0] + r() * (bg[2] - bg[0]), bg[1] + r() * (bg[3] - bg[1])]); bpts.push(bpts[0]); parts.wild.push(flyer(bee(), bpts, .9 * ppm, real(4, 2.4), .01, -be, 'life-bee').svg); } }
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
      else if (hk.t === 'light') { parts.comps.push('<g clip-path="url(#' + uid + 'LPool)"><g class="life-comp" data-life-comp="light"' + tr + '><circle cy="12" r="26" fill="url(#' + uid + (hk.hue != null ? 'Hue' + hk.hue : 'Glow') + ')"><animate attributeName="opacity" values=".35;.65;.35" dur="4s" repeatCount="indefinite"/></circle></g></g>'); return; } // light only shines into the water
      else if (hk.t === 'uv') { a = '<rect x="-10" y="-2.2" width="20" height="4.4" rx="2" fill="#c9a6ff"><animate attributeName="opacity" values=".35;1;.35" dur="2.2s" repeatCount="indefinite"/></rect>'; }
      else if (hk.t === 'drumfilter') { a = '<circle r="8.5" fill="none" stroke="#eef3f5" stroke-width="1.6" stroke-dasharray="3 3"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="6s" repeatCount="indefinite"/></circle>'; }
      else if (hk.t === 'oxygenator') { for (var ox = 0; ox < 5; ox++) a += '<circle cx="' + n1((r() - .5) * 12) + '" r="' + n1(1.2 + r() * 1.4) + '" fill="' + FOAM + '"><animate attributeName="cy" values="0;-16" dur="' + n1(.9 + r() * .5) + 's" begin="' + n1(-r()) + 's" repeatCount="indefinite"/><animate attributeName="opacity" values=".95;0" dur="' + n1(.9 + r() * .5) + 's" begin="' + n1(-r()) + 's" repeatCount="indefinite"/></circle>'; }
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
    defs.push('<clipPath id="' + uid + 'LPool"><path d="' + g.poolPath + '"/></clipPath>');
    // v1.160 living water: soft ribbons of sunlight drift and glint across the pool
    var shim = [], nShim = Math.max(4, Math.min(10, Math.round(pw * ph / (ppm * ppm) / 4)));
    for (var si = 0, tries = 0; si < nShim && tries < 200; tries++) { var sp = [x0 + r() * pw, y0 + r() * ph]; if (!g.inPool(sp[0], sp[1]) || (g.nat && g.nat.zoneOf(sp[0], sp[1]) !== 's')) continue; si++;
      var sl = (.5 + r() * .7) * ppm, sw = (.06 + r() * .05) * ppm, dur = 4.5 + r() * 4, dl = -(r() * dur);
      shim.push('<path d="M' + n1(sp[0] - sl / 2) + ' ' + n1(sp[1]) + 'q' + n1(sl / 4) + ' ' + n1(-sw) + ' ' + n1(sl / 2) + ' 0t' + n1(sl / 2) + ' 0" fill="none" stroke="#ffffff" stroke-width="' + n1(Math.max(1.2, ppm * .045)) + '" stroke-linecap="round" opacity="0">' + cycle('opacity', ['0', n1(.22 + r() * .2), '0'], dur, dl) + '</path>'); }
    if (shim.length) parts.comps.unshift('<g class="life-shimmer" clip-path="url(#' + uid + 'LPool)"><g>' + turn('translate', ['0 0', n1(.18 * ppm) + ' ' + n1(.1 * ppm), '0 0'], 11) + shim.join('') + '</g></g>');
    defs.push('<radialGradient id="' + uid + 'Glow"><stop offset="0" stop-color="#fffbe6" stop-opacity=".95"/><stop offset=".45" stop-color="#bff3ff" stop-opacity=".55"/><stop offset="1" stop-color="#bff3ff" stop-opacity="0"/></radialGradient>');
    ['#ff8fd0', '#8fd0ff', '#b38fff', '#8fffc8'].forEach(function(c, i){ defs.push('<radialGradient id="' + uid + 'Hue' + i + '"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".4" stop-color="' + c + '" stop-opacity=".6"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>'); });
    defs.push('<radialGradient id="' + uid + 'Warm"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient>');

    // --- How it works: the water's journey, one step at a time, made from the parts actually placed. Each step's pipes
    // appear as it is told and stay, so the journey builds up; the parts in that step are ringed; filters show a little
    // cut-away of what happens inside them.
    var steps2 = [], journey = [], room = g.room ? [g.room.x + g.room.w / 2, g.room.y + g.room.h / 2] : [T[2] - 30, T[1] + 30];
    var allOf = function(t){ return hooks.filter(function(h){ return h.t === t && h.x != null; }); }, posOf = function(h){ return [h.x, h.y]; };
    function step(text, at, marks, pipes, inset, extra){ journey.push({ text: text, at: at, marks: marks || [], pipes: pipes || '', inset: inset || '', extra: extra || null }); }
    function lines(text){ if (text.length <= 46) return [text]; var mid = Math.floor(text.length / 2), a = text.lastIndexOf(' ', mid), b = text.indexOf(' ', mid), cut = a < 0 ? b : b < 0 ? a : (mid - a <= b - mid ? a : b); return [text.slice(0, cut), text.slice(cut + 1)]; }
    function cap(n, text, at, t0, t1, D, inset){
      var ls = lines(text), w = Math.min(420, Math.max.apply(null, ls.map(function(l){ return l.length; })) * 7.4 + 54), h = ls.length > 1 ? 54 : 36, ih = inset ? 98 : 0, top = g.vb[1] + 12, bottom = g.vb[1] + g.vb[3] - 12;
      // The caption and its cut-away stack above the part, so the part stays in view; below it if there is no room above.
      var above = at[1] - 24 - h - ih >= top, by = above ? at[1] - 24 - h : Math.min(bottom - h - ih, at[1] + 26), iy = above ? by - ih : by + h + 6;
      var bx = Math.max(g.vb[0] + 12, Math.min(g.vb[0] + g.vb[2] - w - 12, at[0] - w / 2)), ins = '';
      if (inset) { var ix = Math.max(g.vb[0] + 12, Math.min(g.vb[0] + g.vb[2] - 182, at[0] - 85)); ins = '<g class="life-inset" transform="translate(' + n1(ix) + ' ' + n1(iy) + ')"><rect width="170" height="92" rx="10" fill="#fffaf0" fill-opacity=".96" stroke="' + INK + '" stroke-opacity=".3"/>' + inset + '</g>'; }
      return '<g class="life-caption" opacity="0"><animate attributeName="opacity" dur="' + D + 's" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;' + f4(t0) + ';' + f4(t0 + .01) + ';' + f4(t1 - .01) + ';' + f4(t1) + ';1"/><rect x="' + n1(bx) + '" y="' + n1(by) + '" width="' + n1(w) + '" height="' + h + '" rx="10" fill="#fffaf0" fill-opacity=".95" stroke="' + INK + '" stroke-opacity=".35"/><circle cx="' + n1(bx + 18) + '" cy="' + n1(by + 18) + '" r="11" fill="' + INK + '"/><text x="' + n1(bx + 18) + '" y="' + n1(by + 22.5) + '" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#fffaf0">' + n + '</text>' + ls.map(function(l, i){ return '<text x="' + n1(bx + 36) + '" y="' + n1(by + 23 + i * 18) + '" font-family="Georgia,serif" font-style="italic" font-size="14" fill="' + INK + '">' + esc(l) + '</text>'; }).join('') + ins + '</g>';
    }
    // Little cut-aways, drawn in a 170 x 92 card; the label sits along the bottom.
    function insetLabel(t){ return '<text x="85" y="84" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="11" fill="' + INK + '">' + esc(t) + '</text>'; }
    function flowLines(x0f, x1f, ys, col){ return ys.map(function(y, i){ return '<path d="M' + x0f + ' ' + y + ' H' + x1f + '" stroke="' + (col || '#ffffff') + '" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 9" stroke-opacity=".9"><animate attributeName="stroke-dashoffset" values="0;-26" dur="' + (1 + i * .15) + 's" repeatCount="indefinite"/></path>'; }).join(''); }
    function bit(x0b, x1b, y, col, dur, delay){ return '<circle cy="' + y + '" r="2" fill="' + col + '"><animate attributeName="cx" values="' + x0b + ';' + x1b + ';' + x1b + '" keyTimes="0;.6;1" dur="' + dur + 's" begin="' + delay + 's" repeatCount="indefinite"/></circle>'; }
    var INSET = {
      matfilter: '<rect x="10" y="10" width="150" height="56" rx="4" fill="#cfe6ea" stroke="' + INK + '" stroke-opacity=".3"/>' + flowLines(14, 156, [24, 38, 52]) +
        [[40, 7], [72, 5], [104, 3.4], [136, 2.2]].map(function(b){ return '<rect x="' + (b[0] - 4) + '" y="12" width="8" height="52" fill="#4a5d66" fill-opacity=".8"/><path d="M' + b[0] + ' 13 V63" stroke="#e8f2f4" stroke-width="5" stroke-dasharray="1.2 ' + b[1] + '"/>'; }).join('') +
        bit(14, 33, 30, '#8a6a3c', 2.2, 0) + bit(14, 33, 47, '#8a6a3c', 2.2, -1.1) + bit(44, 65, 40, '#a78a5a', 2.6, -.6) + bit(76, 97, 28, '#b9a07a', 3, -1.4) + insetLabel('Mesh boards, coarse to fine'),
      gravel: '<rect x="10" y="8" width="150" height="14" fill="#cfe6ea"/>' + [0, 1, 2].map(function(row){ var o = ''; for (var gx = 0; gx < 15; gx++) o += '<circle cx="' + (15 + gx * 10 + (row % 2) * 5) + '" cy="' + (28 + row * 11) + '" r="' + (5 - row * 1.2) + '" fill="' + ['#b9a98a', '#a8977a', '#97866a'][row] + '" fill-opacity=".85"/>'; return o; }).join('') +
        '<rect x="14" y="58" width="142" height="9" rx="4.5" fill="#6f7f88" fill-opacity=".85"/><path d="M20 62.5 H150" stroke="#e8f2f4" stroke-width="2" stroke-dasharray="1.5 8"/>' +
        [30, 70, 110, 145].map(function(x, i){ return '<path d="M' + x + ' 10 V56" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 8" stroke-opacity=".9"><animate attributeName="stroke-dashoffset" values="0;-22" dur="' + (1.3 + i * .2) + 's" repeatCount="indefinite"/></path>'; }).join('') + insetLabel('Down through the gravel to the pipes'),
      uv: '<rect x="12" y="20" width="146" height="34" rx="17" fill="#d9dee2" stroke="' + INK + '" stroke-opacity=".3"/><rect x="30" y="31" width="110" height="12" rx="6" fill="#b48cff"><animate attributeName="fill-opacity" values=".55;1;.55" dur="1.8s" repeatCount="indefinite"/></rect>' + flowLines(16, 154, [25, 49], '#9ad0de') +
        bit(16, 70, 26, '#5f9e4a', 2.4, 0) + bit(16, 70, 48, '#5f9e4a', 2.4, -1.2) + '<circle cy="26" r="2" fill="#9aa69a"><animate attributeName="cx" values="90;150;150" keyTimes="0;.6;1" dur="2.4s" begin="-.6s" repeatCount="indefinite"/></circle>' + insetLabel('UV light stops green water'),
      drumfilter: '<rect x="10" y="10" width="150" height="58" rx="4" fill="#cfe6ea" stroke="' + INK + '" stroke-opacity=".3"/><g transform="translate(85 38)"><circle r="24" fill="#e8f2f4" fill-opacity=".7" stroke="#6f7f88" stroke-width="3" stroke-dasharray="2 2.5"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="8s" repeatCount="indefinite"/></circle></g>' +
        flowLines(14, 60, [32, 44]) + flowLines(110, 156, [32, 44]) + bit(14, 58, 38, '#8a6a3c', 2, 0) + bit(14, 58, 30, '#8a6a3c', 2, -1) + '<path d="M70 12 v6 M85 12 v6 M100 12 v6" stroke="#ffffff" stroke-width="2" stroke-linecap="round"><animate attributeName="stroke-opacity" values="0;1;0" dur="3s" repeatCount="indefinite"/></path>' + insetLabel('A fine mesh drum, rinsed clean'),
      phosphate: '<rect x="55" y="8" width="60" height="62" rx="10" fill="#e3e6d8" stroke="' + INK + '" stroke-opacity=".3"/>' + (function(){ var o = ''; for (var py = 0; py < 5; py++) for (var px = 0; px < 5; px++) o += '<circle cx="' + (64 + px * 10.5 + (py % 2) * 3) + '" cy="' + (18 + py * 10.5) + '" r="3.6" fill="#c9d1a8"/>'; return o; })() +
        flowLines(12, 55, [39]) + flowLines(115, 158, [39]) + bit(12, 52, 39, '#5f9e4a', 2.2, 0) + insetLabel('The media holds the phosphate'),
      sieve: '<rect x="10" y="10" width="150" height="58" rx="4" fill="#cfe6ea" stroke="' + INK + '" stroke-opacity=".3"/><path d="M30 16 Q85 70 140 16" fill="none" stroke="#7c8c95" stroke-width="3" stroke-dasharray="2 1.6"/>' +
        '<path d="M30 16 Q85 70 140 16" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 10"><animate attributeName="stroke-dashoffset" values="0;-28" dur="1.2s" repeatCount="indefinite"/></path><ellipse rx="4" ry="2" fill="#8a6a3c"><animateMotion dur="3s" repeatCount="indefinite" path="M30 16 Q85 70 140 16"/></ellipse>' + insetLabel('A curved screen catches debris'),
      oxygenator: '<rect x="10" y="8" width="150" height="60" rx="4" fill="#cfe6ea" stroke="' + INK + '" stroke-opacity=".3"/><ellipse cx="85" cy="62" rx="16" ry="4" fill="#6f7f88"/>' + (function(){ var o = ''; for (var bq = 0; bq < 9; bq++) { var bx2 = 72 + (bq * 7) % 26, d2 = 1.6 + (bq % 3) * .4; o += '<circle cx="' + bx2 + '" r="' + (1.5 + bq % 3) + '" fill="#ffffff" fill-opacity=".9"><animate attributeName="cy" values="60;12" dur="' + d2 + 's" begin="' + (-bq * .23) + 's" repeatCount="indefinite"/></circle>'; } return o; })() + insetLabel('An air stone adds oxygen')
    };
    var TEXT = {
      sieve: 'The sieve pre-filter screens out leaves and debris',
      drumfilter: 'The drum filter catches fine dirt on a turning mesh drum and rinses itself clean',
      pump: 'A low-energy pump keeps the water moving gently',
      matfilter: 'Layered mesh boards filter it, coarse to fine, and good bacteria on them eat the waste',
      phosphate: 'The phosphate filter locks phosphate away, so algae have nothing to feed on',
      uv: 'The UV clarifier’s light stops green water, after the filters where the water runs clear'
    };
    var lilies = g.nat && (g.nat.lilies || []).length;
    if (g.nat) {
      var pz = g.nat.plantedAt ? g.nat.plantedAt(x0 + pw * .1, cy) : [x0 + pw * .1, cy], swimC = [cx + pw * .15, cy];
      var skims = [].concat(allOf('skimmer'), allOf('gravelskimmer')), drains = allOf('drain'), gravel = allOf('gravelpipes');
      var kit = ['sieve', 'drumfilter', 'pump', 'matfilter', 'phosphate', 'uv'].map(function(t){ return allOf(t)[0]; }).filter(Boolean);
      var rets = [].concat(allOf('return'), allOf('floorinlet'), allOf('waterfall'));
      if (!skims.length && !drains.length && !gravel.length && !kit.length) {
        // Nothing placed yet: the classic planted pool, water drifting through the gravel and plant roots
        var drift = ''; for (var ar = -1; ar <= 1; ar++) drift += pipe([swimC[0], swimC[1] + ar * ph * .22], [pz[0], pz[1] + ar * ph * .22], '#2f8f7a', 1, true);
        step('Water drifts gently from the swim zone into the planted gravel', swimC, [], drift);
        step('The gravel and the plant roots clean it: no chlorine, no salt', pz, [pz], pipe(pz, room, '#2f8f7a', 1), INSET.gravel);
        step('A low-energy pump sends the clean water back to swim in', room, [room], pipe(room, [x1 - pw * .1, cy], '#3d8fc4', 1));
      } else {
        var first = kit.length ? posOf(kit[0]) : room, last = kit.length ? posOf(kit[kit.length - 1]) : room;
        if (skims.length) step(skims.length > 1 ? 'The skimmers draw leaves and pollen off the surface' : 'The skimmer draws leaves and pollen off the surface', posOf(skims[0]), skims.map(posOf), skims.map(function(h){ return pipe(posOf(h), first, '#2f8f7a', 1); }).join(''));
        if (drains.length) step('The bottom drain draws silt off the floor', posOf(drains[0]), drains.map(posOf), drains.map(function(h){ return pipe(posOf(h), first, '#2f8f7a', 1); }).join(''));
        if (gravel.length) step('Water is drawn down through the gravel, where bacteria and plant roots clean it', posOf(gravel[0]), gravel.map(posOf), gravel.map(function(h){ return pipe(posOf(h), first, '#2f8f7a', 1); }).join(''), INSET.gravel);
        if (!skims.length && !drains.length && !gravel.length) step('Water is drawn from the swim zone to the filters', swimC, [], pipe(swimC, first, '#2f8f7a', 1));
        kit.forEach(function(h, i){ step(TEXT[h.t], posOf(h), [posOf(h)], i ? pipe(posOf(kit[i - 1]), posOf(h), '#2f8f7a', 1, true) : '', INSET[h.t] || ''); });
        if (!kit.length) step('The pump in the plant room keeps the water moving', room, [room]);
        var back = rets.length ? rets : [{ x: x1 - pw * .1, y: cy }], fall = allOf('waterfall').length;
        step(fall ? 'Clean water tumbles back over the waterfall, picking up oxygen' : 'Clean water flows back into the swim zone', posOf(back[0]), rets.map(posOf), back.map(function(h){ return pipe(last, posOf(h), '#3d8fc4', 1); }).join(''));
      }
      allOf('oxygenator').slice(0, 1).forEach(function(h){ step('The oxygenator bubbles air in: oxygen for the good bacteria, plants and wildlife', posOf(h), allOf('oxygenator').map(posOf), '', INSET.oxygenator); });
      allOf('airlift').slice(0, 1).forEach(function(h){ step('The airlift lifts water with rising bubbles, using very little power', posOf(h), allOf('airlift').map(posOf)); });
      allOf('flushvalve').slice(0, 1).forEach(function(h){ step('The flush valve rinses settled silt out of the gravel pipes', posOf(h), [posOf(h)]); });
      if (lilies) step('Lilies shade the water and keep algae down', [cx - pw * .1, cy - ph * .3]);
    } else {
      var inP = [].concat(allOf('skimmer'), allOf('drain'), allOf('overflow')), outP = [].concat(allOf('return'), allOf('floorinlet'), allOf('swimjet')), heat = allOf('heatpump')[0];
      var inShow = inP.length ? inP : [{ x: x1 - pw * .2, y: y0 }], outShow = outP.length ? outP : [{ x: x0 + pw * .25, y: y1 }, { x: x0 + pw * .7, y: y1 }];
      var hasSk = allOf('skimmer').length || !inP.length, hasDr = allOf('drain').length, hasOv = allOf('overflow').length;
      var inText = hasOv ? 'Water spills over the edge into the overflow channel' + (hasDr ? ' and the main drain draws from the floor' : '') : hasSk && hasDr ? 'Skimmers and the main drain draw the water out' : hasDr ? 'The main drain draws the water out' : 'The skimmer draws the water off the surface';
      step(inText, posOf(inShow[0]), inP.map(posOf), inShow.map(function(h){ return pipe(posOf(h), room, '#3d8fc4', 1); }).join(''));
      step('The filter in the plant room cleans it', room, [room]);
      if (heat) step('The heat pump warms it', posOf(heat), [posOf(heat)], pipe(room, posOf(heat), '#3d8fc4', 1));
      step('Return inlets send it back clean' + (heat ? ' and warm' : '') + ', keeping it moving', posOf(outShow[0]), outP.map(posOf), outShow.map(function(h){ return pipe(heat ? posOf(heat) : room, posOf(h), heat ? '#e0794a' : '#3d8fc4', 1); }).join(''));
      var cover = hookOf('roller') || hookOf('cover');
      if (cover) {
        var cw = cover.x > cx ? -1 : 1, startX = cw < 0 ? x1 : x0;
        step('The cover rolls out to keep the heat in and the leaves out', [startX, y0 + ph * .3], [], '', '', function(t0, D){
          var a = f4(t0), b = f4(Math.min(.9, t0 + 2.6 / D)), c = f4(Math.min(.95, t0 + 3.4 / D));
          return '<g clip-path="url(#' + uid + 'LPool)"><rect x="' + n1(cw < 0 ? x1 : x0) + '" y="' + n1(y0 - 4) + '" width="0" height="' + n1(ph + 8) + '" fill="#e9f1f3" fill-opacity=".9"><animate attributeName="width" dur="' + D + 's" repeatCount="indefinite" values="0;0;' + n1(pw + 8) + ';' + n1(pw + 8) + ';0" keyTimes="0;' + a + ';' + b + ';' + c + ';1"/>' + (cw < 0 ? '<animate attributeName="x" dur="' + D + 's" repeatCount="indefinite" values="' + n1(x1) + ';' + n1(x1) + ';' + n1(x0 - 4) + ';' + n1(x0 - 4) + ';' + n1(x1) + '" keyTimes="0;' + a + ';' + b + ';' + c + ';1"/>' : '') + '</rect></g>';
        });
      }
    }
    // Pipes run round under the paving, the way they are laid, never across the water.
    function route(a, b){ var ia = g.nearest(a[0], a[1]), ib = g.nearest(b[0], b[1]), aIn = g.inPool(a[0], a[1]) || Math.hypot(samples[ia][0] - a[0], samples[ia][1] - a[1]) < g.copW + 8, bIn = g.inPool(b[0], b[1]) || Math.hypot(samples[ib][0] - b[0], samples[ib][1] - b[1]) < g.copW + 8; if (!aIn && !bIn) return [a, b]; var off = g.copW + 12, pts = [a, ring(ia, off)].concat(around(ia, ib, off)); pts.push(b); return pts; }
    function pipe(a, b, col, dir, direct){ var pts = direct ? [a, b] : route(a, b), d = 'M' + pts.map(function(p){ return n1(p[0]) + ' ' + n1(p[1]); }).join('L'); return '<path d="' + d + '" stroke="' + col + '" stroke-opacity=".45" stroke-width="7" fill="none" stroke-linecap="round"/><path d="' + d + '" stroke="#ffffff" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-dasharray="1 13"><animate attributeName="stroke-dashoffset" values="0;' + (dir * -28) + '" dur=".9s" repeatCount="indefinite"/></path>'; }
    journey = journey.slice(0, 14);
    var nJ = journey.length, WD = Math.max(20, Math.round(nJ * 4.5));
    journey.forEach(function(st, i){
      var t0 = i / nJ, t1 = (i + 1) / nJ - .004, on = f4(Math.min(.965, t0 + .03));
      if (st.pipes) steps2.push('<g class="life-step-pipes" opacity="0"><animate attributeName="opacity" dur="' + WD + 's" repeatCount="indefinite" values="0;0;1;1;0" keyTimes="0;' + f4(t0) + ';' + on + ';.97;1"/>' + st.pipes + '</g>');
      if (st.extra) steps2.push(st.extra(t0, WD));
      st.marks.slice(0, 6).forEach(function(m){ steps2.push('<circle class="life-mark" cx="' + n1(m[0]) + '" cy="' + n1(m[1]) + '" r="14" fill="none" stroke="#f0a830" stroke-width="3" opacity="0"><animate attributeName="opacity" dur="' + WD + 's" repeatCount="indefinite" values="0;0;.95;.95;0;0" keyTimes="0;' + f4(t0) + ';' + f4(t0 + .01) + ';' + f4(t1 - .01) + ';' + f4(t1) + ';1"/><animate attributeName="r" values="12;24;12" dur="1.6s" repeatCount="indefinite"/></circle>'); });
      steps2.push(cap(i + 1, st.text, st.at, t0, t1, WD, st.inset));
    });
    parts.works = steps2;

    // --- Evening: the garden dims and the lights come on
    var dusk = '<rect x="' + n1(g.vb[0]) + '" y="' + n1(g.vb[1]) + '" width="' + n1(g.vb[2]) + '" height="' + n1(g.vb[3]) + '" fill="#1b2350" fill-opacity=".42"/>';
    // Pool lights shine into the water, so the glow is held inside the pool wall: the water lights up, the coping does not.
    var lamps = hooks.filter(function(h){ return h.t === 'light' && h.x != null; }).map(function(h){ var a3 = (h.ang || 0) * Math.PI / 180, d3 = 1.1 * ppm; return [h.x - Math.sin(a3) * d3, h.y + Math.cos(a3) * d3, h.hue]; });
    if (!lamps.length && g.lightsDefault) lamps = g.lightsDefault.map(function(lp){ return [lp[0], lp[1], lp[2]]; });
    var poolGlow = lamps.length ? '<path d="' + g.poolPath + '" fill="#3fc3ee" fill-opacity=".2"><animate attributeName="fill-opacity" values=".17;.24;.19;.23;.17" dur="7s" repeatCount="indefinite"/></path>' + lamps.map(function(lp, i){ return '<circle cx="' + n1(lp[0]) + '" cy="' + n1(lp[1]) + '" r="' + n1(2.7 * ppm) + '" fill="url(#' + uid + (lp[2] != null ? 'Hue' + lp[2] : 'Glow') + ')"><animate attributeName="opacity" values=".85;1;.9;1;.85" dur="' + n1(4 + i * .7) + 's" repeatCount="indefinite"/></circle>'; }).join('') : '';
    if (tableHook) parts.dusk.push('<circle cx="' + n1(tableHook.x) + '" cy="' + n1(tableHook.y) + '" r="' + n1(1.3 * ppm) + '" fill="url(#' + uid + 'Warm)"><animate attributeName="opacity" values=".8;1;.85;1;.8" dur="3s" repeatCount="indefinite"/></circle>');
    if (g.indoor) for (var cl = 0; cl < 6; cl++) parts.dusk.push('<circle cx="' + n1(T[0] + (T[2] - T[0]) * (cl % 3 + .5) / 3) + '" cy="' + n1(T[1] + (T[3] - T[1]) * (Math.floor(cl / 3) + .5) / 2) + '" r="' + n1(2 * ppm) + '" fill="url(#' + uid + 'Warm)" fill-opacity=".7"/>');
    var eveningOk = g.indoor || hooks.some(function(h){ return h.t === 'light'; }); // the evening view is for a pool with lights
    defs.push(MPATHS.join('')); MPATHS = null;

    return '<svg class="pc-life" viewBox="' + g.vb.map(n1).join(' ') + '" aria-hidden="true" focusable="false" data-life-pose="' + n1(poseT) + '" data-life-evening="' + (eveningOk ? 'yes' : 'no') + '" data-life-music="' + esc(sc.music) + '" data-life-mode="scene">' +
      '<defs>' + defs.join('') + '</defs>' +
      '<g class="life-dusk" display="none">' + dusk + (poolGlow ? '<g class="life-pool-glow" clip-path="url(#' + uid + 'LPool)" style="mix-blend-mode:screen">' + poolGlow + '</g>' : '') + '<g style="mix-blend-mode:screen">' + parts.dusk.join('') + '</g></g>' +
      '<g class="life-comps">' + parts.comps.join('') + '</g>' +
      '<g class="life-wild">' + parts.wild.join('') + '</g>' +
      '<g class="life-people">' + parts.animals.join('') + parts.people.join('') + '</g>' +
      '<g class="life-works" display="none">' + parts.works.join('') + '</g></svg>';
  }

  // Buttons under the painting. The host places them; the controller below makes them work.
  function controls(lifeSvg, o){
    if (!lifeSvg) return '';
    var evening = /data-life-evening="yes"/.test(lifeSvg), music = /data-life-music="[a-z]/.test(lifeSvg);
    return '<div class="pc-life-controls" role="group" aria-label="' + esc((o && o.label) || 'Painting animation') + '">' +
      '<button type="button" data-life-action="play" aria-pressed="true">Pause</button>' +
      '<button type="button" data-life-action="works" aria-pressed="false">How it works</button>' +
      (evening ? '<button type="button" data-life-action="evening" aria-pressed="false">Evening</button>' : '') +
      (music ? '<button type="button" data-life-action="music" aria-pressed="false">Play music</button>' : '') + '</div>';
  }

  // ---- Piano music (v1.156). Three original tunes written for The Pool Shed, played by a little piano made in the
  // browser, so there are no sound files. It never starts by itself: the customer presses Play music. It fades away
  // when the painting is off screen or the page is hidden, and turns mellow in the evening.
  var MUSIC = Object.freeze([['', 'No music'], ['calm', 'Calm morning'], ['summer', 'Summer afternoon'], ['evening', 'Quiet evening']]);
  var CHORD = { M: [0, 4, 7], m: [0, 3, 7], s: [0, 5, 7], d7: [0, 4, 10], m7: [0, 3, 10], M9: [0, 4, 14] };
  // Left hand: the notes of each bar in quavers. b = bass, f = the fifth above it, a = the chord an octave up.
  var LH = {
    flow: function(b, f, a){ return [b, f, a[0], a[1], a[2], a[1], a[0], f]; },
    lilt: function(b, f, a){ return [b, a[0], a[1], a[2], f, a[1], a[2], a[1]]; },
    waltz: function(b, f, a){ return [b, f, a[1], a[2], a[1], f]; }
  };
  // Each bar: [bass, chord root, chord, melody as "note/beat/length" in beats]. `end` closes every second time round.
  var PIECES = {
    calm: { bpm: 70, beats: 4, lh: 'flow', key: 2, minor: false, bars: [
      [38, 38, 'M9', '78/0/1.5 76/1.5/.5 74/2/1 69/3/1'], [35, 35, 'm', '71/0/1.5 73/1.5/.5 74/2/1 78/3/1'],
      [31, 31, 'M', '79/0/2 78/2/1 76/3/1'], [33, 33, 'M', '76/0/3 73/3/1'],
      [42, 38, 'M', '78/0/1.5 81/1.5/.5 86/2/1.5 85/3.5/.5'], [43, 43, 'M', '83/0/1 81/1/1 79/2/1 83/3/1'],
      [40, 40, 'm7', '81/0/1.5 79/1.5/.5 78/2/1 76/3/1'], [33, 33, 'd7', '76/0/2 73/2/1 76/3/1']],
      end: [38, 38, 'M9', '74/0/4'] },
    summer: { bpm: 92, beats: 4, lh: 'lilt', key: 5, minor: false, bars: [
      [41, 41, 'M', '72/0/.5 77/.5/.5 81/1/1 79/2/.5 77/2.5/.5 79/3/1'], [40, 36, 'M', '76/0/1.5 72/1.5/.5 79/2/2'],
      [38, 38, 'm', '77/0/.5 76/.5/.5 74/1/1 81/2/1.5 77/3.5/.5'], [34, 34, 'M', '79/0/2 74/2/1 77/3/1'],
      [45, 41, 'M', '81/0/.5 84/.5/.5 81/1/1 79/2/.5 81/2.5/.5 77/3/1'], [34, 34, 'M', '86/0/1.5 84/1.5/.5 82/2/1 81/3/1'],
      [43, 43, 'm7', '79/0/1 81/1/.5 82/1.5/.5 81/2/1 79/3/1'], [36, 36, 'd7', '76/0/2 79/2/1 72/3/1']],
      end: [41, 41, 'M', '77/0/4'] },
    evening: { bpm: 66, beats: 3, lh: 'waltz', key: 9, minor: true, bars: [
      [45, 45, 'm', '76/0/1.5 74/1.5/.5 72/2/1'], [41, 41, 'M', '69/0/2 72/2/1'],
      [36, 36, 'M', '79/0/1.5 77/1.5/.5 76/2/1'], [43, 43, 'M', '74/0/3'],
      [45, 45, 'm', '76/0/1 81/1/1.5 79/2.5/.5'], [38, 38, 'm7', '77/0/1.5 76/1.5/.5 74/2/1'],
      [40, 40, 's', '76/0/1 74/1/1 71/2/1'], [40, 40, 'M', '71/0/2 68/2/1']],
      end: [45, 45, 'm', '69/0/3'] }
  };
  function third(m, p){ // the note a third below in the tune's key, for a soft second voice
    var sc = p.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], pc = ((m - p.key) % 12 + 12) % 12, i = sc.indexOf(pc);
    if (i < 0) return m - 4;
    var j = i - 2, oct = 0; if (j < 0) { j += 7; oct = -12; }
    return m - pc + sc[j] + oct;
  }
  function pianoWave(ctx){ // the harmonics of a piano string; made once per sound system
    if (ctx.__psWave) return ctx.__psWave;
    var amp = [0, 1, .52, .3, .21, .12, .08, .05, .03, .02], re = new Float32Array(amp.length), im = new Float32Array(amp);
    return (ctx.__psWave = ctx.createPeriodicWave(re, im));
  }
  function strike(ctx, out, t, m, vel, len){
    var f = 440 * Math.pow(2, (m - 69) / 12), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), end = t + len + 1.4, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o1.setPeriodicWave(pianoWave(ctx)); o1.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 1.0012; g2.gain.value = .35;
    lp.type = 'lowpass'; lp.Q.value = .5;
    lp.frequency.setValueAtTime(Math.min(12000, f * (3 + vel * 9)), t); lp.frequency.setTargetAtTime(Math.max(f * 1.3, 260), t + .02, Math.max(.25, .9 - (m - 50) * .012));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * .3, t + .005);
    g.gain.setTargetAtTime(0, t + .005, Math.max(.4, 2.6 - (m - 40) * .035)); g.gain.setTargetAtTime(0, t + len, .16);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp);
    if (pan) { pan.pan.value = Math.max(-.5, Math.min(.5, (m - 62) / 50)); lp.connect(pan); pan.connect(out); } else lp.connect(out);
    o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
  }
  function playBar(ctx, out, p, bar, t0, second){
    var bt = 60 / p.bpm, e = bt / 2, barLen = p.beats * bt, bass = bar[0], ch = CHORD[bar[2]], base = bar[1], sway = function(){ return (Math.random() - .5) * .016; };
    while (base < bass) base += 12; while (base >= bass + 12) base -= 12;
    var a = [base + 12 + ch[0], base + 12 + ch[1], base + 12 + ch[2]];
    LH[p.lh](bass, base + 7, a).forEach(function(m, i){ strike(ctx, out, t0 + i * e + (i ? sway() : 0), m, i ? (i % 2 ? .2 : .25) + Math.random() * .04 : .4, barLen - i * e + .2); });
    String(bar[3]).split(' ').forEach(function(nt){
      var x = nt.split('/'), m = Number(x[0]), at = t0 + Number(x[1]) * bt + sway(), l = Number(x[2]);
      strike(ctx, out, at, m, .5 + Math.min(l, 2) * .05 + Math.random() * .05, l * bt + .12);
      if (second && l >= 1) strike(ctx, out, at + .012, third(m, p), .28, l * bt + .1);
    });
    return barLen;
  }
  function room(ctx, secs){ // a made-up room for the piano to ring in
    var n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), lp = 0; for (var i = 0; i < n; i++) { var k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.55 - k * .4); d[i] = lp * Math.pow(1 - k, 3) * Math.min(1, i / (ctx.sampleRate * .012)); } }
    return b;
  }
  function soundChain(ctx){
    var master = ctx.createGain(), comp = ctx.createDynamicsCompressor(), tone = ctx.createBiquadFilter(), bus = ctx.createGain(), verb = ctx.createConvolver(), wet = ctx.createGain();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .3;
    tone.type = 'lowpass'; tone.frequency.value = 7500; bus.gain.value = .55; wet.gain.value = .3; verb.buffer = room(ctx, 2.6);
    bus.connect(tone); tone.connect(comp); tone.connect(verb); verb.connect(wet); wet.connect(comp); comp.connect(master); master.connect(ctx.destination);
    return { master: master, tone: tone, bus: bus };
  }
  // Writes a tune into any sound context from the start, e.g. to make a sample to listen to.
  function renderMusic(ctx, key, secs){
    var p = PIECES[key]; if (!p) return 0; var ch = soundChain(ctx), t = .05, i = 0, pass = 0;
    ch.master.gain.value = .9;
    while (t < secs) { var last = i === p.bars.length - 1; t += playBar(ctx, ch.bus, p, last && pass % 2 ? p.end : p.bars[i], t, pass % 2 === 1); if (++i >= p.bars.length) { i = 0; pass++; } }
    return t;
  }
  var PIANO = null;
  function piano(){
    if (PIANO) return PIANO;
    var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    try { var ctx = new AC(); PIANO = Object.assign({ ctx: ctx, s: null, key: '', timer: 0, audible: false }, soundChain(ctx)); PIANO.master.gain.value = 0; } catch (_) { PIANO = null; }
    return PIANO;
  }
  function tick(P){
    var s = P.s; if (!s) { clearInterval(P.timer); P.timer = 0; return; }
    var p = PIECES[s.key];
    while (s.next < P.ctx.currentTime + .9) { var last = s.bar === p.bars.length - 1; s.next += playBar(P.ctx, s.out, p, last && s.pass % 2 ? p.end : p.bars[s.bar], s.next, s.pass % 2 === 1); if (++s.bar >= p.bars.length) { s.bar = 0; s.pass++; } }
  }
  function endTune(P){ var s = P.s; if (!s) return; P.s = null; P.key = ''; s.out.gain.setTargetAtTime(0, P.ctx.currentTime, .3); setTimeout(function(){ try { s.out.disconnect(); } catch (_) {} }, 3000); }
  function musicTo(key, evening, audible){
    var P = key ? piano() : PIANO; if (!P) return;
    var ctx = P.ctx, now = ctx.currentTime;
    if (!key || !PIECES[key]) { endTune(P); audible = false; }
    else if (P.key !== key) { endTune(P); var out = ctx.createGain(); out.connect(P.bus); P.s = { key: key, out: out, bar: 0, pass: 0, next: now + .15 }; P.key = key; if (!P.timer) P.timer = setInterval(function(){ tick(P); }, 120); tick(P); }
    P.tone.frequency.setTargetAtTime(evening ? 2600 : 7500, now, .5);
    P.audible = !!audible;
    if (audible) { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); P.master.gain.cancelScheduledValues(now); P.master.gain.setTargetAtTime(.9, now, .4); }
    else { P.master.gain.cancelScheduledValues(now); P.master.gain.setTargetAtTime(0, now, .2); setTimeout(function(){ if (!P.audible && ctx.state === 'running' && ctx.suspend) ctx.suspend(); }, 1200); }
  }

  // ---- Controller (browser only)
  var STATE = {};
  function stateOf(id){ return STATE[id] || (STATE[id] = { epoch: Date.now(), paused: null, pausedAt: 0, mode: 'scene', evening: false, music: false }); }
  function reduced(){ try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } }
  function svgOf(stage){ return stage ? stage.querySelector('svg.pc-life') : null; }
  function label(stage){
    var st = stateOf(stage.getAttribute('data-life-id') || 'x'), wrap = (stage.closest && stage.closest('.pc-life-wrap')) || stage.parentNode || stage, find = function(a){ return wrap.querySelector('[data-life-action="' + a + '"]'); };
    var p = find('play'), w = find('works'), e = find('evening'), m = find('music');
    if (p) { p.textContent = st.paused ? 'Play' : 'Pause'; p.setAttribute('aria-pressed', st.paused ? 'false' : 'true'); }
    if (w) { w.textContent = st.mode === 'works' ? 'Back to the garden' : 'How it works'; w.setAttribute('aria-pressed', st.mode === 'works' ? 'true' : 'false'); }
    if (e) { e.textContent = st.evening ? 'Daytime' : 'Evening'; e.setAttribute('aria-pressed', st.evening ? 'true' : 'false'); }
    if (m) { m.textContent = st.music ? 'Stop music' : 'Play music'; m.setAttribute('aria-pressed', st.music ? 'true' : 'false'); }
  }
  // One painting plays at a time: the first one with music on that has a tune chosen.
  function syncMusic(){
    if (!PIANO || typeof document === 'undefined') return;
    var list = document.querySelectorAll('.pc-life-stage'), pick = null;
    for (var i = 0; i < list.length && !pick; i++) { var st = STATE[list[i].getAttribute('data-life-id') || 'x'], svg = svgOf(list[i]), key = svg && svg.getAttribute('data-life-music'); if (st && st.music && !key) st.music = false; // tune taken away: it waits for Play music again
      if (st && st.music && key) pick = { key: key, evening: st.evening, audible: !st.offscreen && !document.hidden }; }
    if (pick) musicTo(pick.key, pick.evening, pick.audible); else musicTo('', false, false);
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
      if (a === 'works') { st.mode = st.mode === 'works' ? 'scene' : 'works'; st.epoch = Date.now(); st.pausedAt = 0; if (st.mode === 'works') st.paused = false; } // the journey always plays from step 1
      if (a === 'evening') st.evening = !st.evening;
      if (a === 'music') { var on = !st.music; Object.keys(STATE).forEach(function(k){ STATE[k].music = false; }); st.music = on; if (on) piano(); var all = document.querySelectorAll('.pc-life-stage[data-life-ready]'); for (var i = 0; i < all.length; i++) label(all[i]); }
      apply(stage); syncMusic();
    });
    var io = root.IntersectionObserver ? new root.IntersectionObserver(function(list){ list.forEach(function(en){ var stage = en.target; if (!stage.isConnected) { io.unobserve(stage); return; } var st = stateOf(stage.getAttribute('data-life-id') || 'x'); st.offscreen = !en.isIntersecting; var svg = svgOf(stage); if (!svg || !svg.pauseAnimations) return; if (st.offscreen || st.paused) svg.pauseAnimations(); else svg.unpauseAnimations(); }); syncMusic(); }) : null;
    var scan = function(){ var list = document.querySelectorAll('.pc-life-stage:not([data-life-ready])'); for (var i = 0; i < list.length; i++) { list[i].setAttribute('data-life-ready', '1'); apply(list[i]); if (io) io.observe(list[i]); } };
    var pending = false;
    new MutationObserver(function(){ if (pending) return; pending = true; (root.requestAnimationFrame || setTimeout)(function(){ pending = false; scan(); syncMusic(); }); }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', syncMusic);
    if (document.readyState !== 'loading') scan(); else document.addEventListener('DOMContentLoaded', scan);
  }
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') wire();

  root.PoolShedPoolLife = Object.freeze({ build: build, controls: controls, scene: sceneOf, people: PEOPLE, dogs: DOGS, dogPicture: dogPicture, skins: SKINS, music: MUSIC, renderMusic: renderMusic, version: '1.156.0' });
})(typeof window !== 'undefined' ? window : globalThis);
