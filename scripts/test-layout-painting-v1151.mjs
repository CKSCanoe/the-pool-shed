// v1.151: the customer's watercolour painting and their garden to scale on the Pool layout step. Checks the step paints
// from the quote's layout and selected choices with the same seed as the customer page, that typing repaints before
// saving without touching the saved quote, the garden plan (size, boundaries, house side, north, items placed in metres)
// and how the painting draws it, that damaged garden data never breaks it, that labels are escaped, that templates leave
// the customer's garden out, and the styles.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
assert.equal(pkg.version, '1.156.0');

const ws = read('public/quote-studio-workspace.js');
const fn = name => { const i = ws.indexOf('function ' + name + '('); assert.ok(i >= 0, name + ' exists'); return ws.slice(i, ws.indexOf('\n', i)); };
const inner = fn('layoutPaintingInner'), outer = fn('layoutPainting'), repaint = fn('repaintLayoutFromForm'), live = ws.slice(ws.indexOf('function liveLayout('), ws.indexOf('function repaintLayoutFromForm('));
assert.ok(/global\.PoolShedPoolSketch/.test(inner) && /if\(!S\)return/.test(inner), 'works without the painting (says so instead)');
assert.ok(/choices:engine\.selectedOptions\(qt\)\.map\(x=>String\(x\.option\.title\|\|''\)\)/.test(inner), 'painted from the choices currently selected');
assert.ok(/seed:qt\.id\|\|''/.test(inner), 'same seed as the customer page, so the same garden');
assert.ok(read('public/quote-customer-portal.js').includes('seed:proposal.quoteId') && read('public/quote-studio-engine.js').includes('quoteId:q.id'), 'the customer page seeds from the same quote id');
assert.ok(/try\{[\s\S]*\}catch\(_\)\{return '<div class="qs-help">The painting could not be drawn/.test(inner), 'a drawing problem never breaks the step');
assert.ok(/esc\(x\.label\)/.test(inner), 'key wording escaped');
assert.ok(/What the customer sees/.test(outer) && /id="qsLayoutUnsaved" hidden/.test(outer) && /aria-live="polite"/.test(outer));
assert.ok(/const l=JSON\.parse\(JSON\.stringify\(qt\.poolLayout\|\|\{\}\)\)/.test(live) && /layoutPaintingInner\(qt,liveLayout\(qt\)\)/.test(repaint), 'typing paints a copy, the saved layout is untouched until Save');
assert.ok(/isFinite\(n\)&&n>=min\?n:null/.test(live), 'empty or odd values while typing keep the last good size');
assert.ok(/#qsSiteForm/.test(live) && /#qsSiteItemForm/.test(live) || (/getElementById\('qsSiteForm'\)/.test(live) && /getElementById\('qsSiteItemForm'\)/.test(live)), 'garden and item forms repaint as you type too');
assert.ok(/setTimeout\(/.test(repaint) && /form\.isConnected/.test(repaint), 'repaints just after typing stops, only while the step is open');
assert.ok(/document\.addEventListener\('input',e=>\{if\(e\.target\.closest\('#qsLayoutForm,#qsSiteForm,#qsSiteItemForm,#qsNaturalForm'\)\)repaintLayoutFromForm\(/.test(ws), 'typing in any layout box repaints');
assert.ok(/(?:'|\))\+siteView\(qt,l\)\+naturalView\(qt,l\)\+surroundView\(qt,l\)\+lifeView\(qt,l\)\+layoutPainting\(qt,l\)\+'<\/main>/.test(ws), 'the garden plan sits between the pool plan and the painting');
assert.ok(/data-qs-drag="comp"/.test(ws) && /data-qs-drag="site-item"/.test(ws) && /data-qs-drag="site-pool"/.test(ws), 'pool features, garden items and the pool can be dragged');
assert.ok(/document\.addEventListener\('pointerdown'/.test(ws) && /document\.addEventListener\('pointercancel'/.test(ws) && /engine\.touch\(qt\);renderNow\(\)\}/.test(ws.slice(ws.indexOf('function dragApply('), ws.indexOf("document.addEventListener('pointerdown'"))), 'a drag is saved once, as one undo step');
assert.ok(/Garden plan removed\. Press Undo to bring it back\./.test(ws) && /removed\. Press Undo to bring it back\.'\)\}else if\(a==='site-item-rotate'\)/.test(ws), 'removals say Undo brings them back');
const eng = read('public/quote-studio-engine.js');
assert.ok(/poolLayout:\(\(\)=>\{const l=clone\(q\.poolLayout\)\|\|\{\};delete l\.site;return l\}\)\(\),mediaLibrary:clone\(q\.mediaLibrary\|\|\[\]\),createdAt:now\(\)\}/.test(eng), 'a template never carries a customer\u2019s garden');

// The same quote paints the same garden for staff and customer.
const box = {};
vm.runInNewContext(read('public/quote-pool-sketch.js'), { globalThis: box, window: box });
const S = box.PoolShedPoolSketch, layout = { shape: 'oval', length: 9, width: 4.5 };
assert.equal(S.draw({ layout, choices: ['Gas boiler'], seed: 'Q-1', customer: 'A', quoteId: 'Q-1' }).svg, S.draw({ layout, choices: ['Gas boiler'], seed: 'Q-1', customer: 'A', quoteId: 'Q-1' }).svg);

// ---- the garden, to scale
assert.equal(S.site({}, 10, 4), null, 'no garden plan: the general painting');
assert.ok(!S.draw({ layout, choices: [] }).svg.includes('data-sketch-site'), 'quotes without a garden paint as before');
const garden = { shape: 'rectangle', length: 8, width: 4, site: { w: 16, d: 13, px: 3.2, py: 3.4, surround: 1, north: 'right', boundary: { top: 'fence', right: 'wall', bottom: 'house', left: 'hedge' }, items: [
  { id: 'a', type: 'plantroom', x: 13, y: .4, w: 2.6, h: 1.8 }, { id: 'b', type: 'patio', x: 1.5, y: 9.6, w: 7, h: 3.2 }, { id: 'c', type: 'tree', x: .8, y: .6, w: 3.2, h: 3.2, label: 'Old oak' },
  { id: 'd', type: 'shed', x: 7.4, y: .3, w: 2.4, h: 1.8 }, { id: 'e', type: 'gate', x: 15.4, y: 9, w: .4, h: 1.3 }, { id: 'f', type: 'access', x: 11.6, y: 9.2, w: 3.6, h: 1.2, label: 'Digger access' }] } };
const st = S.site(garden, 8, 4);
assert.deepEqual([st.w, st.d, st.px, st.py, st.north, st.boundary.left, st.items.length], [16, 13, 3.2, 3.4, 'right', 'hedge', 6]);
const g = S.draw({ layout: garden, choices: ['Sand filter with chlorine dosing', 'Air source heat pump', 'Corner steps'], seed: 'Q-1', customer: 'Sample', quoteId: 'Q-1' });
assert.ok(g.svg.includes('data-sketch-site="1"'), 'the painting knows it is the customer\u2019s garden');
for (const t of ['Old oak', 'Shed', 'Gate', 'Digger access', 'Patio', 'House', 'Plant room']) assert.ok(g.svg.includes('>' + t + '<'), 'painted with its name: ' + t);
assert.ok(/your garden, 16 m × 13 m, drawn to scale from the site measurements/.test(g.svg), 'says it is drawn to scale');
assert.ok(/class="pc-sketch-scale"/.test(g.svg) && /rotate\(90 /.test(g.svg), 'scale bar and a north arrow pointing the right way');
assert.ok(/class="pc-sketch-boundary"/.test(g.svg) && /stroke-dasharray="8 6"/.test(S.draw({ layout: Object.assign({}, garden, { site: Object.assign({}, garden.site, { boundary: { top: 'open' } }) }), choices: [] }).svg), 'boundaries drawn by type (open is dashed)');
assert.ok(/in a garden 16 m by 13 m drawn to scale with Plant room, Patio, Old oak/.test(g.svg), 'screen readers hear the garden too');
assert.ok(g.keys.includes('filter-sand') && g.keys.includes('heat-pump'), 'choices still painted in the garden');
// Damaged or extreme garden data never breaks the painting
for (const bad of [{ w: 'x', d: -1 }, { w: 2, d: 2, px: 99, py: -5 }, { w: 1e9, d: 1e9 }, { items: 'nope' }, { items: [null, { type: 'spaceship' }, { type: 'tree', x: 'a', y: null, w: -4, h: 1e9 }] }, { boundary: { top: 'lava', left: null } }, { north: 'sideways' }]) {
  const r = S.draw({ layout: { length: 10, width: 4, site: bad }, choices: ['Gas boiler'] });
  assert.ok(r.svg.startsWith('<svg') && !/NaN|undefined|Infinity/.test(r.svg), 'odd garden still paints: ' + JSON.stringify(bad));
}
const big = S.site({ length: 10, width: 4, site: { w: 2, d: 2 } }, 10, 4);
assert.ok(big.w >= 10.6 && big.d >= 4.6, 'a garden is never smaller than the pool');
assert.equal(S.site({ site: { items: Array.from({ length: 200 }, () => ({ type: 'tree' })) } }, 10, 4).items.length, 60, 'at most 60 items');
const evil = S.draw({ layout: { length: 10, width: 4, site: { items: [{ type: 'note', x: 1, y: 1, label: '<script>alert(1)</script>' }, { type: 'shed', x: 3, y: 3, label: '" onload="x' }] } }, choices: [] });
assert.ok(!/<script/i.test(evil.svg) && !/\son[a-z]+\s*=\s*["']/i.test(evil.svg) && evil.svg.includes('&quot; onload='), 'garden names are escaped');
assert.ok(S.site({ site: { items: [{ type: 'note', label: 'x'.repeat(200) }] } }, 10, 4).items[0].label.length === 40, 'names are kept short');
for (const t of ['plantroom', 'house', 'garage', 'building', 'shed', 'patio', 'decking', 'path', 'bed', 'tree', 'hedge', 'pergola', 'hottub', 'gate', 'access', 'note']) {
  assert.ok(S.siteItems[t] && S.siteItems[t].w > 0, 'item type: ' + t);
  const r = S.draw({ layout: { length: 8, width: 4, site: { w: 16, d: 12, items: [{ type: t, x: 1, y: 8, label: 'Item ' + t }] } }, choices: ['Gas boiler'] });
  assert.ok(!/NaN|undefined|Infinity/.test(r.svg), t + ' paints cleanly');
}
{ const tight = S.draw({ layout: { length: 8, width: 4, site: { w: 12, d: 10, px: 4, py: 3, surround: 0 } }, choices: ['Floating insulated cover with roller'] }).svg, m = tight.match(/data-sketch-key="cover-roller"><rect x="([\d.]+)"/);
  assert.ok(m && Number(m[1]) < 100 + 4 * 72, 'a pool close to the boundary gets its cover roller at the open end, inside the garden'); }
// The pool, its coping and its paving never cross a boundary, whatever is typed or dragged.
{ let seedN = 7; const rnd = () => (seedN = (seedN * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const Lr = 3 + rnd() * 12, Wr = 2 + rnd() * 6, raw = { w: rnd() * 40, d: rnd() * 30, px: rnd() * 60 - 20, py: rnd() * 40 - 10, surround: rnd() * 6, items: [{ type: ['tree', 'shed', 'gate', 'patio'][i % 4], x: rnd() * 80 - 30, y: rnd() * 60 - 20, w: rnd() * 90, h: rnd() * 90 }] };
    const n = S.site({ length: Lr, width: Wr, site: raw }, Lr, Wr), e = 1e-9;
    assert.ok(n.px - n.surround - .45 >= -e && n.px + Lr + n.surround + .45 <= n.w + e, 'pool inside left and right boundaries: ' + JSON.stringify(raw));
    assert.ok(n.py - n.surround - .45 >= -e && n.py + Wr + n.surround + .45 <= n.d + e, 'pool inside top and bottom boundaries: ' + JSON.stringify(raw));
    const it = n.items[0], slack = it.type === 'gate' ? it.w / 2 + e : e;
    assert.ok(it.x >= -slack && it.x + it.w <= n.w + slack && it.y >= -(it.type === 'gate' ? it.h / 2 : 0) - e && it.y + it.h <= n.d + (it.type === 'gate' ? it.h / 2 : 0) + e, 'items inside the garden (gates on the line): ' + JSON.stringify(it));
  }
  const tight = S.site({ site: { w: 11, d: 6, surround: 2 } }, 10, 4);
  assert.ok(tight.surround < 2 && tight.fitted, 'a tight garden narrows the paving and says so');
  assert.ok(!S.site({ site: { w: 16, d: 12, px: 4, py: 3, surround: 1 } }, 8, 4).fitted, 'a pool that fits is left exactly where it was put');
  assert.ok(/qs-site-fit/.test(ws) && /kept inside the boundaries/.test(ws), 'the panel says when the pool was kept inside');
}
assert.ok(g.svg.length < 600 * 1024, 'the garden painting stays light (' + Math.round(g.svg.length / 1024) + ' KB)');

const index = read('public/index.html');
assert.ok(index.indexOf('quote-pool-sketch.js?v=' + pkg.version) > 0 && index.indexOf('quote-pool-sketch.js') < index.indexOf('quote-studio-workspace.js'), 'the app loads the painting');
assert.ok(read('public/service-worker.js').includes('"./quote-pool-sketch.js?v=' + pkg.version + '"'));

const css = read('public/assets/css/system/59-quote-studio.css'), layer = css.slice(css.indexOf('/* v1.151 '));
assert.ok(layer.includes('.qs-layout-painting-art svg') && layer.includes('.qs-layout-unsaved[hidden] { display: none; }'));
for (const m of layer.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, 'text at least 12px');
assert.ok(!/#[0-9a-fA-F]{3,8}\b(?![-\w])/.test(layer.replace(/#screen-quotes/g, '')), 'colours from the theme');
assert.ok(read('public/assets/css/app.css').includes('.qs-layout-painting-key'), 'app.css rebuilt from the modules');

console.log('PASS v1.151 painting on the Pool layout step: same garden as the customer, repaints as you type, saved layout untouched until Save');
