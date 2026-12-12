// v1.149: the quote editing side, checked button by button. Covers the fixes from that audit:
// one Undo press reverses one change, a saved work type is never swapped for the first choice, no revision of an
// unsent draft, supplier warnings only for real catalogue products, one name for sending, plain wording, feedback after
// removals, the preview inside the editor without an opening screen, and the tidy summary bar on tablet widths.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
assert.equal(pkg.version, '1.152.0');

// ---- the engine: undo, preflight
const data = { customers: [{ id: 'C', name: 'Sample customer' }], products: [{ id: 'P1', name: 'Sample pump', sku: 'S-1', price: 100, cost: 0 }], quotes: [] };
const ctx = { console, crypto: webcrypto, Date, Math, Intl, TextEncoder, TextDecoder, URLSearchParams, navigator: { onLine: false }, __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_SAVE_APP_DATA__: () => {}, __POOL_SHED_CURRENT_USER__: () => ({ id: 'test' }) };
vm.createContext(ctx); vm.runInContext(read('public/quote-studio-engine.js'), ctx);
const engine = ctx.PoolShedQuoteStudio;
const q = engine.createQuote({ customerId: 'C', projectName: 'Sample project', workflow: 'project' });
q.sections = [{ id: 'S', title: 'Included', rule: 'locked', options: [], blocks: [] }];
engine.touch(q);
const undoDepth = () => { let n = 0; while (engine.canUndo(q.id) && n < 50) { engine.undo(q.id); n++; } return n; };

// One change, then the editor's own autosave (a second touch that only moves the time stamp): one undo step, not two.
const live = () => engine.getQuote(q.id);
live().projectName = 'Changed once'; engine.touch(live()); engine.touch(live()); engine.touch(live());
assert.equal(engine.canUndo(q.id), true);
engine.undo(q.id);
assert.equal(live().projectName, 'Sample project', 'the first Undo press reverses the change');
// Three real changes, each followed by an autosave, are three undo steps.
for (const name of ['A', 'B', 'C']) { live().projectName = name; engine.touch(live()); engine.touch(live()); }
engine.undo(q.id); assert.equal(live().projectName, 'B');
engine.undo(q.id); assert.equal(live().projectName, 'A');
engine.redo(q.id); assert.equal(live().projectName, 'B', 'redo still works');
engine.touch(live()); assert.equal(engine.canRedo ? engine.canRedo(q.id) : true, true, 'a save with no change keeps redo available');
assert.ok(undoDepth() >= 2);

// Supplier warnings apply to real catalogue products only, not typed-in lines or included £0 items.
const v = engine.getQuote(q.id);
v.sections = [{ id: 'S2', title: 'Items', rule: 'locked', options: [
  { id: 'o1', title: 'Typed-in groundworks', qty: 1, unitPrice: 5000, unitCost: 0, selected: true, visible: true, included: true },
  { id: 'o2', title: 'Included survey', qty: 1, unitPrice: 0, unitCost: 0, selected: true, visible: true, included: true },
  { id: 'o3', productId: 'P1', title: 'Sample pump', qty: 1, unitPrice: 100, unitCost: 0, selected: true, visible: true, included: true }
], blocks: [] }];
const warnings = engine.validate(v).warnings.join('\n');
assert.doesNotMatch(warnings, /Typed-in groundworks: (no supplier cost|supplier SKU)/, 'no supplier noise for typed-in lines');
assert.doesNotMatch(warnings, /Included survey: (no supplier cost|supplier SKU)/, 'no supplier noise for included £0 items');
assert.match(warnings, /Sample pump: no supplier cost is recorded/, 'a catalogue product with no cost is still flagged');
assert.match(warnings, /Sample pump: supplier SKU is missing/);

// ---- the workspace
const ws = read('public/quote-studio-workspace.js');
assert.match(ws, /const WORK_TYPES=\['New Pool Build',/, 'one shared list of work types, including New Pool Build');
assert.equal((ws.match(/WORK_TYPES\.map\(x=>\(\{value:x,label:x\}\)\)/g) || []).length, 2, 'both work-type selects use the shared list');
// selectField keeps a saved value that is not in the list instead of showing (and then saving) the first choice.
const sf = ws.slice(ws.indexOf('function selectField('), ws.indexOf('}', ws.indexOf('function selectField(')) + 1);
const ctx2 = { esc: s => String(s) }; vm.createContext(ctx2);
vm.runInContext('function field(){return ""}\n' + ws.slice(ws.indexOf('function selectField('), ws.indexOf('\n', ws.indexOf('function selectField('))), ctx2);
const html = vm.runInContext('selectField("Work type","projectType","Spa install",[{value:"Liner",label:"Liner"}])', ctx2);
assert.match(html, /value="Spa install"[^>]*selected/, 'an unknown saved value stays selected');
assert.ok(sf.length > 20);
// No revision of a quote that has never been sent; one name for sending.
assert.match(ws, /Number\(qt\.publishedVersion\|\|0\)>0/, 'Create revision only appears once a version has been sent');
assert.doesNotMatch(ws, /Review & Publish/);
for (const t of ['Send to customer', 'Review and send', 'Fix these before sending', 'Create link only', 'Send by email', 'Not sent yet']) assert.ok(ws.includes(t), 'wording: ' + t);
// Plain wording replaces the old developer phrases.
for (const t of ['LIVE CLIENT CANVAS', 'content layers</span>', 'Pool Shed palette', 'Workflow settings remain authoritative', 'Accepted SKU / Cost Snapshot', 'idempotently', 'Prioritised by meaningful engagement', "'<small>V'+Number(x.publishedVersion", 'pointless pending records', 'PO release payment-gated', 'COMMERCIAL HEALTH', 'Save commercial strategy', 'Margin guardrail']) assert.ok(!ws.includes(t), 'old wording gone: ' + t);
for (const t of ['<span>Customer view</span>', 'PRICING &amp; PAYMENTS', 'Items, sell and cost', 'No costs entered', 'No sent quotes yet', 'Nothing waiting for approval', "acceptance:'Signing'", 'Save pricing', 'Pricing saved for this quote.', 'Supplier orders wait for this payment']) assert.ok(ws.includes(t), 'new wording: ' + t);
// Every removal says what happened and how to get it back; approving says so too.
assert.ok((ws.match(/removed\. Press Undo to bring it back\./g) || []).length >= 5, 'each removal says Undo brings it back (v1.151 adds garden items and the garden plan)');
assert.ok(ws.includes("notify('Layout features cleared. Press Undo to bring it back.')"));
assert.ok(ws.includes("notify('Section deleted. Press Undo to bring it back.')"));
assert.ok(ws.includes("notify('Price approved. The quote can now be sent.')"));
assert.match(ws, /class="qs-fields qs-layout-form"/, 'pool dimensions use their own two-column form');
assert.match(read('public/quote-studio-engine.js'), /label:'Preview, then send'/);

// ---- the brochure editor: hiding the cover can be undone, so it is not a red danger button
const be = read('public/quote-brochure-editor.js');
assert.ok(be.includes("(single?'':' be-danger')") && be.includes("Hide from the customer"));

// ---- the customer page inside the editor: no opening screen or motion; summary bar tidy on tablet widths
const motion = read('public/quote-customer-motion.js');
assert.match(motion, /edit=1/); assert.match(motion, /window\.self !== window\.top/);
const portalCss = read('public/quote-customer-portal.css');
const tail = portalCss.slice(portalCss.indexOf('/* v1.149'));
assert.ok(tail.length > 50 && /max-width: 1180px/.test(tail) && /white-space: nowrap/.test(tail));
assert.doesNotMatch(tail, /#[0-9a-fA-F]{3,8}\b/, 'portal layers use tokens, never hex colours');
for (const m of tail.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 12, 'text at least 12px');
const css = read('public/assets/css/system/59-quote-studio.css');
assert.match(css, /#azzyJarvisHost \{ --azzy-launcher-left/, 'Azzy moves out of the editor\'s way');
assert.match(css, /\.qs-builder-side\.right[^{]*\{ text-align: left; \}/, 'inspector labels read left to right');
assert.ok(read('public/assets/css/app.css').includes('qs-layout-form'), 'generated CSS rebuilt');
console.log('PASS v1.149 quote editor: one undo per change, work type kept, revision guard, quiet preflight, plain wording, removal feedback, embedded preview and tablet bar');
