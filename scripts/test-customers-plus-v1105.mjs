// v1.105 customers: more people and sites (and on the order), account manager and follow-ups, segments, statements and chasing.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const data = {
  customers: [
    { id: 'C1', name: 'Trade Lapsed Ltd', customerType: 'Trade', creditDays: 30, creditLimit: 1000, firstName: 'Kim ', lastName: 'Lee', tags: ['Trade'], addresses: { primary: { postcode: 'HG1 2AB' } } },
    { id: 'C2', name: 'Recent Retail', customerType: 'Retail', creditDays: 0, tags: [], addresses: { delivery: { postcode: 'LS6 1AA' } }, accountManager: 'Sam' },
    { id: 'C3', name: 'Never Ordered', customerType: 'Trade', tags: ['VIP'] }],
  salesOrders: [
    { id: 'SO-1', customerId: 'C1', status: 'Invoiced', created: day(-200), invoicedAt: day(-120), gross: 600, paid: 0, xeroRef: 'INV-9' },
    { id: 'SO-2', customerId: 'C2', status: 'Invoiced', created: day(-5), invoicedAt: day(-3), gross: 100, paid: 100 },
    { id: 'SO-3', customerId: 'C2', status: 'Draft', created: day(-1), gross: 50, paid: 0 }],
  settings: {}, companySettings: { name: 'Test Co' } };
let saves = 0;
const ctx = { console, setTimeout, clearTimeout, Date, Math, JSON, saveAppData: () => saves++, salesOrderTotals: o => ({ gross: o.gross, paid: o.paid }), __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex' }), __POOL_SHED_ALL_USERS__: () => [{ name: 'Alex' }, { name: 'Sam' }] };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(read('public/customer-credit.js'), ctx); vm.runInContext(read('public/customer-plus.js'), ctx);
const P = ctx.PoolShedCustomersPlus;
const names = r => P.run(r).map(x => x.c.name);

// segments in plain words
assert.equal(P.describe({ type: 'Trade', last: 'over', days: 90 }), 'Trade customers who have not ordered in 90 days');
assert.deepEqual(names({ type: 'Trade', last: 'over', days: 90 }), ['Trade Lapsed Ltd'], 'never-ordered customers are not "lapsed"');
assert.deepEqual(names({ last: 'never' }), ['Never Ordered']);
assert.deepEqual(names({ last: 'within', days: 30 }), ['Recent Retail']);
assert.deepEqual(names({ money: 'overdue' }), ['Trade Lapsed Ltd'], 'owed past 30-day terms');
assert.deepEqual(names({ postcode: 'ls6' }), ['Recent Retail'], 'postcode start, any address, spaces ignored');
assert.deepEqual(names({ manager: '__none', type: 'Trade' }), ['Never Ordered', 'Trade Lapsed Ltd']);
assert.deepEqual(names({ tag: 'vip' }), ['Never Ordered']);
assert.deepEqual(names({ spend: 120 }), ['Recent Retail', 'Trade Lapsed Ltd'], 'cancelled excluded, drafts count as orders');

// follow-ups and contact log
const c1 = data.customers[0];
P.logContact(c1, { method: 'Call', who: 'Kim', note: 'Wants spring prices', next: day(-1), nextNote: 'Send prices' });
assert.equal(c1.contactLog[0].by, 'Alex'); assert.equal(c1.nextContactDate, day(-1));
data.customers[1].nextContactDate = day(3);
assert.deepEqual(JSON.parse(JSON.stringify(P.followUps().map(x => x.c.id + ':' + x.when))), ['C1:Overdue', 'C2:This week']);
assert.deepEqual(P.followUps({ mine: true }).length, 0, 'only mine: Alex manages nobody yet');

// statements and chasing
const debt = P.debtors(); assert.deepEqual(debt.map(x => x.c.id), ['C1']); assert.equal(debt[0].a.owed, 600);
assert.equal(P.nextStage(debt[0]), '1');
c1.chaseLog = [{ at: new Date(Date.now() - 8 * 864e5).toISOString(), stage: 1, method: 'Email', by: 'Alex' }];
assert.equal(P.nextStage({ c: c1, last: c1.chaseLog[0] }), '2', 'a week after a reminder, the next stage');
const text = P.letter(c1, '3', debt[0].a);
assert.ok(text.startsWith('Dear Kim Lee,') && /INV-9 \(SO-1\)/.test(text) && /final notice/.test(text) && /Test Co$/.test(text));
const html = P.statementHtml(c1); assert.ok(/Statement/.test(html) && /£600\.00/.test(html) && /Over 60 days/.test(html));

// order: deliver to a saved site, profile blocks placed inside their tabs
const order = { id: 'SO-9', customerId: 'C1', addresses: { delivery: { line1: 'Old', phone: '01' } }, addressCopy: { delivery: true } };
P.applySite(order, { id: 'S1', label: 'Pool hall', line1: '1 Road', city: 'Town', postcode: 'HG1 1AA', access: 'Gate 12' });
assert.equal(order.addresses.delivery.line1, '1 Road'); assert.equal(order.addressCopy.delivery, false); assert.equal(order.siteId, 'S1'); assert.equal(order.deliveryNotes, 'Gate 12'); assert.equal(order.addresses.delivery.phone, '01');
const page = '<div class="crm-profile-page" data-crm-profile-page="people"><section>p</section></div><div class="crm-profile-page" data-crm-profile-page="locations"><section>l</section></div><div class="crm-profile-page" data-crm-profile-page="finance"></div>';
assert.equal(P.insertInPage(page, 'people', '<X>'), page.replace('<section>p</section></div>', '<section>p</section><X></div>'));

// wiring
const js = read('public/customer-plus.js'), frame = read('public/back-office-frame.js'), idx = read('public/index.html');
assert.ok(/\['crm', 'Segments', 'Segments'\]/.test(frame) && /\['crm', 'Statements & chasing', 'Statements & chasing'\]/.test(frame) && /\['crm', 'Follow-ups', 'Follow-ups'\]/.test(frame));
assert.ok(idx.includes('customer-plus.js?v=1.117.0') && read('public/service-worker.js').includes('./customer-plus.js?v=1.117.0') && read('scripts/css-modules.mjs').includes('system/89-customers-plus.css'));
assert.ok(/Nothing is emailed from here/.test(js) && !/sendEmail|\/api\/email|fetch\(/.test(js), 'statements and chase letters are never emailed by Pool Shed');
assert.ok(/<td class="num"><span class="cp-acts">/.test(js), 'action buttons sit inside a real table cell');
console.log('v1.105 customers test passed');
