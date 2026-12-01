// v1.114: the sales order's Customer, Order details and Stock & fulfilment cards stand out in Pool Shed teal.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(f, 'utf8');
const css = read('public/assets/css/system/96-order-summary.css');
const card = '#screen-salesorders .so3-summary-grid>.so2-summary-card:not(#ps-none)';
assert.ok(css.includes(card + '{background:linear-gradient(180deg,var(--color-action-soft)'), 'teal tint, stronger than the page kit (id level)');
assert.ok(/border-top:4px solid var\(--color-action-primary\)!important/.test(css), 'teal bar along the top');
assert.ok(css.includes(card + ' .so2-kicker{color:var(--color-action-ink)'), 'teal headings');
assert.ok(css.includes(card + ' :is(input,select,textarea){background:var(--color-surface-default)'), 'fields stay white so details read clearly');
assert.ok(!/#[0-9a-f]{3,6}\b/i.test(css.replace(/#screen-salesorders|#ps-none/g, '')), 'colour tokens only, so dark mode works');
assert.ok(!/font-size:\s*(1[01]|[0-9])px/.test(css));
const tokens = read('public/assets/css/system/00-color-tokens.css');
for (const t of ['--color-action-soft', '--color-action-primary', '--color-action-ink']) assert.ok(tokens.split(t + ':').length >= 3, t + ' has light and dark values');
const mods = read('scripts/css-modules.mjs'); assert.ok(mods.indexOf('system/96-order-summary.css') > mods.indexOf('system/95-update-notice.css'), 'loaded last so it wins');
assert.ok(read('public/assets/css/app.css').includes(card), 'built into app.css');
console.log('order summary colour v1.114: ok');
