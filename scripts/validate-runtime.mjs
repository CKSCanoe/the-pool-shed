import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(process.argv[2] || 'public');
const htmlPath = path.join(root, 'index.html');
const swPath = path.join(root, 'service-worker.js');
const configPath = path.join(root, 'config.js');
const salesSearchPath = path.join(root, 'sales-order-search.js');
const salesSearchCssPath = path.join(root, 'assets/css/system/20-sales-product.css');
const partialFulfilmentPath = path.join(root, 'partial-fulfilment.js');
const partialFulfilmentCssPath = path.join(root, 'assets/css/system/20-sales-product.css');
const catalogueIntelligencePath = path.join(root, 'catalogue-intelligence.js');
const catalogueIntelligenceCssPath = path.join(root, 'assets/css/system/21-catalogue.css');
const productImagesPath = path.join(root, 'product-images.js');
const productImagesCssPath = path.join(root, 'assets/css/system/20-sales-product.css');
const catalogueHealthCssPath = path.join(root, 'assets/css/system/21-catalogue.css');

for (const file of [htmlPath, swPath, configPath, salesSearchPath, salesSearchCssPath, partialFulfilmentPath, partialFulfilmentCssPath, catalogueIntelligencePath, catalogueIntelligenceCssPath, productImagesPath, productImagesCssPath, catalogueHealthCssPath]) {
  if (!fs.existsSync(file)) throw new Error(`Missing required deployment file: ${file}`);
}

const html = fs.readFileSync(htmlPath, 'utf8');
const assetRoot = root;
const localAssetPaths = [...html.matchAll(/(?:src|href)=\"\.\/([^\"]+\.(?:js|css)(?:\?[^\"]*)?)\"/g)]
  .map(m => path.join(assetRoot, m[1].split('?')[0].split('#')[0]));
const localAssetSource = localAssetPaths.filter(fs.existsSync).map(file => fs.readFileSync(file, 'utf8')).join('\n');
const appSource = html + '\n' + localAssetSource;
if (!appSource.includes('<!doctype html>') || !appSource.includes('The Pool Shed')) {
  throw new Error('index.html does not look like The Pool Shed app');
}
if (!(appSource.includes('./sales-order-search.css') || appSource.includes('./assets/css/app.css')) || !appSource.includes('./sales-order-search.js')) {
  throw new Error('The v1.10.5 sales order search assets are not connected to index.html');
}
if (!(appSource.includes('./partial-fulfilment.css') || appSource.includes('./assets/css/app.css')) || !appSource.includes('./partial-fulfilment.js')) {
  throw new Error('The v1.10.9 partial shipment assets are not connected to index.html');
}
if (!(appSource.includes('./catalogue-intelligence.css') || appSource.includes('./assets/css/app.css')) || !appSource.includes('./catalogue-intelligence.js')) {
  throw new Error('The v1.11.4 catalogue intelligence assets are not connected to index.html');
}
if (!(appSource.includes('./product-images.css') || appSource.includes('./assets/css/app.css')) || !appSource.includes('./product-images.js')) {
  throw new Error('The v1.11.4 product image assets are not connected to index.html');
}

const scriptRegex = /<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;
let match;
let count = 0;
while ((match = scriptRegex.exec(html))) {
  count += 1;
  try {
    new vm.Script(match[1], { filename: `index-inline-${count}.js` });
  } catch (error) {
    throw new Error(`Inline JavaScript ${count} failed syntax validation: ${error.message}`);
  }
}
for (const file of localAssetPaths.filter(file => file.endsWith('.js'))) {
  try { new vm.Script(fs.readFileSync(file, 'utf8'), { filename: path.relative(root, file) }); }
  catch (error) { throw new Error(`External JavaScript failed syntax validation (${path.relative(root, file)}): ${error.message}`); }
}
if (!count && !localAssetPaths.some(file => file.endsWith('.js'))) throw new Error('No application scripts were found');


for (const requiredStatusControl of ['status-picker-sales', 'status-picker-po', 'status-picker-label', 'status-picker-native', 'salesOrderStatusPicker', 'purchaseOrderStatusPicker', 'aria-label=\"Sales order status\"', 'aria-label=\"Purchase order status\"']) {
  if (!appSource.includes(requiredStatusControl)) throw new Error(`Status picker is incomplete: ${requiredStatusControl}`);
}
if (appSource.includes('<div class=\"so-status-control\"')) {
  throw new Error('Legacy blank-prone sales order status control remains');
}
if ((appSource.match(/purchaseOrderStatusPicker\(po/g) || []).length < 5) {
  throw new Error('Not every Purchase Order status location uses the visible-label picker');
}

const swSource = fs.readFileSync(swPath, 'utf8');
new vm.Script(swSource, { filename: 'service-worker.js' });
for (const asset of ['product-images.js', 'sales-order-search.js', 'partial-fulfilment.js', 'catalogue-intelligence.js']) {
  if (!swSource.includes(asset)) throw new Error(`Offline cache is missing ${asset}`);
}
const releaseVersion = html.match(/assets\/css\/app\.css\?v=([0-9.]+)/)?.[1];
if (!releaseVersion || !swSource.includes(`pool-shed-v${releaseVersion}-`)) {
  throw new Error(`Service worker cache key is not set for the current release ${releaseVersion || 'unknown'}`);
}
for (const asset of ['bundle-studio.js']) {
  if (!swSource.includes(asset)) throw new Error(`Offline cache is missing ${asset}`);
}
if (!swSource.includes('assets/css/app.css')) throw new Error('Offline cache is missing the application stylesheet bundle');
for (const feature of ['Catalogue quality workspace','data-health-save','data-health-export','data-health-import','bindCatalogueHealth']) {
  if (!appSource.includes(feature)) throw new Error(`Catalogue health control is missing ${feature}`);
}

for (const requiredTitleFeature of ['pb-product-title-persistence-v115-fix', 'data-product-parent-title', 'Product catalogue title changed']) {
  if (!appSource.includes(requiredTitleFeature)) throw new Error(`Product title persistence is missing ${requiredTitleFeature}`);
}

const productImagesSource = fs.readFileSync(productImagesPath, 'utf8');
new vm.Script(productImagesSource, { filename: 'product-images.js' });
const productImagesCss = fs.readFileSync(productImagesCssPath, 'utf8');
for (const requiredImageFeature of [
  'PoolShedProductImages',
  "const VERSION = '1.45.1'",
  'explicitParentImageUrl',
  'parentImageUrl',
  'variantImageUrl',
  'data-parent-image-url',
  'data-product-image-shell',
  'pb-product-image-fallback'
]) {
  if (!productImagesSource.includes(requiredImageFeature)) throw new Error(`Product image feature missing: ${requiredImageFeature}`);
}
for (const requiredImageStyle of [
  '.pb-product-image',
  '.pb-product-image-xl',
  '.variant-image-cell',
  '.product-profile-image-preview-wrap',
  '.ci-result-thumb',
  '.so-result-thumb'
]) {
  if (!productImagesCss.includes(requiredImageStyle)) throw new Error(`Product image styling is incomplete: ${requiredImageStyle}`);
}
for (const requiredImageIntegration of [
  'Shared parent product image',
  'Variant image override',
  'parentImageUrl',
  'PoolShedProductImages.markup(first',
  'PoolShedProductImages.markup(p'
]) {
  if (!appSource.includes(requiredImageIntegration)) throw new Error(`Product image integration missing: ${requiredImageIntegration}`);
}

const searchSource = fs.readFileSync(salesSearchPath, 'utf8');
new vm.Script(searchSource, { filename: 'sales-order-search.js' });
const cssSource = fs.readFileSync(salesSearchCssPath, 'utf8');
for (const requiredStyle of ['.so-catalogue-picker', '.so-search-popover', 'position: fixed', '.so-selected-product']) {
  if (!cssSource.includes(requiredStyle)) throw new Error(`Sales order search styling is incomplete: ${requiredStyle}`);
}


const partialSource = fs.readFileSync(partialFulfilmentPath, 'utf8');
new vm.Script(partialSource, { filename: 'partial-fulfilment.js' });
const partialCss = fs.readFileSync(partialFulfilmentCssPath, 'utf8');
for (const requiredPartialFeature of [
  'PoolShedPartialFulfilment',
  "version: VERSION",
  'partialFulfilmentModal',
  'Create a partial shipment',
  'lineShipmentState',
  'openGoodsNoteQuantity',
  'Create another shipment',
  'shipGoodsNote = function',
  'plan.orderLine.allocated = Math.max(0', // v1.131: shipping releases the order line's allocation (was matched by an unused helper)
  "action !== 'pickList'"
]) {
  if (!partialSource.includes(requiredPartialFeature)) throw new Error(`Partial shipment feature missing: ${requiredPartialFeature}`);
}
for (const requiredPartialStyle of [
  '.order-lines-scroll',
  '.order-shipment-summary',
  '.partial-fulfilment-modal',
  '.goods-note-partial-banner',
  '.so-search-clear:hover',
  'translateY(-50%)'
]) {
  if (!partialCss.includes(requiredPartialStyle)) throw new Error(`Partial shipment styling is incomplete: ${requiredPartialStyle}`);
}
if (html.indexOf('./partial-fulfilment.js') < html.indexOf('./sales-order-search.js')) {
  throw new Error('partial-fulfilment.js must load after sales-order-search.js and the core app');
}

if (html.indexOf('./product-images.js') > html.indexOf('./sales-order-search.js')) {
  throw new Error('product-images.js must load before catalogue and order search assets');
}

if (html.indexOf('./catalogue-intelligence.js') < html.indexOf('./sales-order-search.js') || html.indexOf('./catalogue-intelligence.js') > html.indexOf('./partial-fulfilment.js')) {
  throw new Error('catalogue-intelligence.js must load after sales-order-search.js and before partial-fulfilment.js');
}

const catalogueSource = fs.readFileSync(catalogueIntelligencePath, 'utf8');
new vm.Script(catalogueSource, { filename: 'catalogue-intelligence.js' });
const catalogueCss = fs.readFileSync(catalogueIntelligenceCssPath, 'utf8');
for (const requiredFeature of [
  'PoolShedCatalogueIntelligence',
  "const VERSION = '1.11.8'",
  'ci-command-centre',
  'ci-po-catalogue-picker',
  'applyHubQuery',
  'purchaseOffers',
  "event.key === 'Enter'",
  'data-ci-hub-submit',
  'data-ci-po-add',
  'Offline catalogue ready',
  'showSearchLayer',
  'tidySearchLayer',
  'Showing the top',
  'setActiveSearchSource',
  'ci-search-source-active',
  'showSearchLayer(input)'
]) {
  if (!catalogueSource.includes(requiredFeature)) throw new Error(`Catalogue intelligence feature missing: ${requiredFeature}`);
}
for (const requiredStyle of [
  '.ci-command-centre',
  '.ci-search-popover',
  '.ci-po-catalogue-picker',
  '.ci-selected-offer',
  'position: fixed',
  'prefers-reduced-motion',
  '.ci-popover-results',
  'background: var(--color-surface-default)',
  'solid Product Hub refinements',
  // v1.77: '.ci-search-backdrop' dropped: the app no longer creates that element, so its rule was removed.
  'background: var(--color-surface-default) !important',
  'button.ci-result-row',
  '.ci-popover-footer',
  '.ci-search-shell.ci-search-source-active',
  'z-index: 10080',
  '-webkit-text-fill-color'
]) {
  if (!catalogueCss.includes(requiredStyle)) throw new Error(`Catalogue intelligence styling is incomplete: ${requiredStyle}`);
}

if (appSource.includes('<div class="inventory-sync-banner">')) {
  throw new Error('Redundant Product Hub inventory synchronisation banner is still rendered');
}
for (const requiredPremiumFeature of [
  'Find the exact product in seconds',
  'Best catalogue matches',
  'ci-popover-results',
  'Catalogue ready online',
  "screen.querySelectorAll('.inventory-sync-banner')"
]) {
  if (!catalogueSource.includes(requiredPremiumFeature)) throw new Error(`Premium Product Hub feature missing: ${requiredPremiumFeature}`);
}

const documentStub = {
  addEventListener() {},
  querySelectorAll() { return []; },
  getElementById() { return null; },
  documentElement: {}
};
const windowStub = {
  addEventListener() {},
  innerWidth: 1440,
  innerHeight: 900
};
const context = {
  window: windowStub,
  document: documentStub,
  navigator: { onLine: true },
  MutationObserver: class { observe() {} disconnect() {} },
  URL,
  CSS: { escape(value) { return String(value); } },
  setTimeout() { return 1; },
  clearTimeout() {},
  console,
  data: { products: [], stock: [], locations: [] }
};
windowStub.window = windowStub;
windowStub.document = documentStub;
windowStub.navigator = context.navigator;
vm.createContext(context);
vm.runInContext(productImagesSource, context, { filename: 'product-images-diagnostics.js' });
const imageDiagnostics = windowStub.PoolShedProductImages;
if (!imageDiagnostics || imageDiagnostics.version !== '1.45.1') {
  throw new Error('Product image diagnostics API did not initialise');
}
context.data.products = [
  { id: 'P-IMG-1', parentSku: 'PB-GRP-IMG', parentName: 'Image group', sku: 'PB-IMG-1', parentImageUrl: 'https://example.com/parent.jpg', imageUrl: '' },
  { id: 'P-IMG-2', parentSku: 'PB-GRP-IMG', parentName: 'Image group', sku: 'PB-IMG-2', imageUrl: 'https://example.com/variant.jpg' }
];
if (imageDiagnostics.variantImageUrl(context.data.products[0]) !== 'https://example.com/parent.jpg') {
  throw new Error('Variant did not inherit the shared parent image');
}
if (imageDiagnostics.variantImageUrl(context.data.products[1]) !== 'https://example.com/variant.jpg') {
  throw new Error('Variant image override did not take priority');
}
if (!imageDiagnostics.markup({ id: 'P-NO-IMAGE', sku: 'PB-NO-IMAGE' }, { mode: 'variant' }).includes('pb-product-image-fallback')) {
  throw new Error('Missing product images do not retain the PB fallback');
}
vm.runInContext(searchSource, context, { filename: 'sales-order-search-diagnostics.js' });
const diagnostics = windowStub.PoolShedSalesSearch;
if (!diagnostics || diagnostics.version !== '1.10.5') {
  throw new Error('Sales order search diagnostics API did not initialise');
}

const chlorine5kg = {
  id: 'P-TEST-1',
  parentName: 'Multifunctional 200g Chlorine Tablets',
  variantValue: '5 kg',
  name: 'Multifunctional 200g Chlorine Tablets 5 kg',
  sku: 'PB-CPC-MFTAB2005BH',
  supplierSku: 'MFTAB2005BH',
  barcode: '5012345678901',
  brand: 'CPC',
  category: 'Chemicals'
};
const union = {
  id: 'P-TEST-2',
  name: '1.5 inch Socket unions 5 per pack',
  sku: 'PB-CPC-UNION15',
  supplierSku: 'UNION15-5',
  category: 'Pipework'
};
const tests = [
  [chlorine5kg, 'chlorine tablets 5 kg', 'normal word search'],
  [chlorine5kg, '5kg chlorine tablets', 'mixed word order and unit spacing'],
  [chlorine5kg, 'clorine 5kg tabs', 'typo and synonym tolerance'],
  [chlorine5kg, 'PB-CPC-MFTAB2005BH', 'exact Pool Bros SKU'],
  [chlorine5kg, 'MFTAB2005BH', 'supplier SKU'],
  [union, '1.5 socket union', 'size and product type']
];
for (const [product, query, label] of tests) {
  if (!diagnostics.productMatchesQuery(product, query)) {
    throw new Error(`Smart search test failed for ${label}: ${query}`);
  }
}
const ranked = diagnostics.rankProducts([union, chlorine5kg], 'PB-CPC-MFTAB2005BH');
if (!ranked.length || ranked[0].product.id !== chlorine5kg.id) {
  throw new Error('Exact SKU was not ranked first');
}

context.data.products = [union, chlorine5kg];
context.data.supplierProducts = [
  { productId: chlorine5kg.id, supplier: 'CPC', supplierSku: 'MFTAB2005BH', cost: 12.5, leadTimeDays: 2, available: true },
  { productId: chlorine5kg.id, supplier: 'Alternative', supplierSku: 'ALT-5KG', cost: 11.9, leadTimeDays: 5, available: true }
];
vm.runInContext(catalogueSource, context, { filename: 'catalogue-intelligence-diagnostics.js' });
const catalogueDiagnostics = windowStub.PoolShedCatalogueIntelligence;
if (!catalogueDiagnostics || catalogueDiagnostics.version !== '1.11.8') {
  throw new Error('Catalogue intelligence diagnostics API did not initialise');
}
const catalogueRanked = catalogueDiagnostics.rankProducts('clorine 5kg tabs', 10);
if (!catalogueRanked.length || catalogueRanked[0].product.id !== chlorine5kg.id) {
  throw new Error('Catalogue intelligence did not rank the typo-tolerant 5 kg variant first');
}
const exactCatalogueRanked = catalogueDiagnostics.rankProducts('PB-CPC-MFTAB2005BH', 10);
if (!exactCatalogueRanked.length || exactCatalogueRanked[0].product.id !== chlorine5kg.id || !exactCatalogueRanked[0].exact) {
  throw new Error('Catalogue intelligence exact SKU handling failed');
}
const poOffers = catalogueDiagnostics.purchaseOffers({ id: 'PO-TEST', supplier: 'CPC' }, '5kg chlorine tablets');
if (!poOffers.length || poOffers[0].product.id !== chlorine5kg.id || !poOffers.some(row => row.supplier.name === 'CPC')) {
  throw new Error('Purchase order supplier-offer search failed');
}

if (appSource.includes("reconcileInventory('Product Hub render')")) {
  throw new Error('Unsafe inventory reconciliation remains inside Product Hub render');
}
if (!appSource.includes('scheduleHubRender') || !appSource.includes('data-delete-po')) {
  throw new Error('Product Hub safe search or PO deletion controls are missing');
}
if (appSource.includes("hubState[f.dataset.hubFilter]=f.value;render()")) {
  throw new Error('Unsafe synchronous Product Hub input re-render detected');
}

for (const requiredFix of ['stockRowsForLocationScope', 'source.statuses = seed.statuses.map(clone)', 'L-WH-A1', 'orderedDashboardStatuses']) {
  if (!appSource.includes(requiredFix)) throw new Error(`Dashboard/inventory fix missing: ${requiredFix}`);
}
for (const required of ['matchesSearchProduct', 'renderProducts', 'render', 'saveAppData', 'deletePurchaseOrder']) {
  if (!appSource.includes(required)) throw new Error(`Required application function missing: ${required}`);
}
for (const requiredSearchFeature of ['data-so-select-product-v1105', 'productMatchesQuery', 'Offline catalogue active', 'Add selected item']) {
  if (!searchSource.includes(requiredSearchFeature)) throw new Error(`Sales order search feature missing: ${requiredSearchFeature}`);
}



// Behaviour test: shipping 4 from an order of 16 must leave 12 on the sales order,
// 12 physically in stock and 12 still allocated for later goods notes.
{
  const testOrder = { id: 'SO-PARTIAL', status: 'Ready To Pick', tags: [], lines: [{ productId: 'P-DRUM', qty: 16, allocated: 16, picked: 0, packed: 0, shipped: 0 }] };
  const testNote = { id: 'GN-PARTIAL-1', salesOrderId: testOrder.id, packed: true, shipped: false, courier: 'Test Courier', trackingRef: 'TRACK-1', lines: [{ productId: 'P-DRUM', qty: 4, picked: 4, packed: 4, shipped: 0 }] };
  const testStock = [{ productId: 'P-DRUM', locationId: 'L-WH-A1', qty: 16, allocated: 16 }];
  const partialData = { goodsNotes: [testNote], stock: testStock };
  const partialDocument = {
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    createElement() { return { id: '', className: '', innerHTML: '', querySelectorAll() { return []; }, addEventListener() {}, appendChild() {}, content: { querySelector() { return null; }, cloneNode() { return {}; } } }; },
    body: { appendChild() {} }
  };
  const partialWindow = { addEventListener() {} };
  const partialContext = {
    console,
    window: partialWindow,
    document: partialDocument,
    CSS: { escape(value) { return String(value); } },
    FormData: class {},
    data: partialData,
    selectedSalesOrderId: testOrder.id,
    selectedGoodsNoteId: '',
    active: '',
    salesOrderView: '',
    salesLineCoverage() { return {}; }, salesLineHealth() { return {}; }, goodsNoteAvailableLines() { return []; },
    applyGoodsNoteTotalsToOrder() { return false; }, syncSalesOrderStatusFromGoodsNotes() { return false; }, updateSalesOrderStatusAfterAllocation() { return false; },
    allocateSalesOrderLine() {}, allocateSalesOrder() {}, updateSalesOrderLineNumber() {}, shipGoodsNote() { return false; }, fulfilSalesOrder() {},
    createSelectedLineGoodsNote() {}, runBulkGoodsOutAction() {}, goodsNoteWorkspace() { return '<div class="stage-grid">'; }, splitOrderControl() { return ''; }, salesOrderDetail() { return '<div></div>'; },
    isNonStockSalesLine() { return false; },
    goodsNotesForOrder(id) { return partialData.goodsNotes.filter(note => note.salesOrderId === id); },
    salesOrder(id) { return id === testOrder.id ? testOrder : null; },
    product(id) { return { id, sku: 'SKU-DRUM', name: 'Hypochlorite drum' }; }, customer() { return { name: 'Customer' }; }, goodsNoteStatus() { return 'Packed'; },
    nextGoodsNoteId() { return 'GN-PARTIAL-2'; }, currentUser() { return { name: 'Aaron' }; }, toast() {}, render() {}, saveAppData() {}, addNotification() {}, addSalesOrderNotification() {}, addMovement() {},
    lineAvailability() { return { free: 0, linkedPoQty: 0 }; }, stockRowsForProduct(id) { return testStock.filter(row => row.productId === id); }, available(row) { return Number(row.qty || 0) - Number(row.allocated || 0); },
    allocationRowsForSalesOrder(id) { return testStock.filter(row => row.productId === id); },
    isLocationStockTakeFrozen() { return false; },
    releaseAllocatedStockForLine() {},
    goodsNoteTotalsForOrder(id) {
      const totals = {};
      partialData.goodsNotes.filter(note => note.salesOrderId === id).forEach(note => (note.lines || []).forEach(line => {
        totals[line.productId] ||= { picked: 0, packed: 0, shipped: 0 };
        totals[line.productId].picked += Number(line.picked || 0);
        totals[line.productId].packed += Number(line.packed || 0);
        totals[line.productId].shipped += note.shipped ? Number(line.qty || 0) : Number(line.shipped || 0);
      }));
      return totals;
    },
    selectedGoodsOutQueueNotes() { return []; }, printBulkPickingList() { return true; }, markGoodsNotePrinted() { return true; }, goodsNote(id) { return partialData.goodsNotes.find(note => note.id === id); },
    escapeHtml(value) { return String(value); }
  };
  partialWindow.window = partialWindow;
  partialWindow.document = partialDocument;
  vm.createContext(partialContext);
  vm.runInContext(partialSource, partialContext, { filename: 'partial-fulfilment-behaviour.js' });
  if (!partialWindow.PoolShedPartialFulfilment || partialWindow.PoolShedPartialFulfilment.version !== '1.10.9') throw new Error('Partial fulfilment diagnostics API did not initialise');
  if (!partialContext.shipGoodsNote(testNote)) throw new Error('Partial goods note could not be shipped in behaviour test');
  const remainingState = partialWindow.PoolShedPartialFulfilment.lineShipmentState(testOrder, testOrder.lines[0]);
  if (testStock[0].qty !== 12 || testStock[0].allocated !== 12 || testOrder.lines[0].allocated !== 12 || remainingState.shipped !== 4 || remainingState.remaining !== 12 || testOrder.status !== 'Part Shipped') {
    throw new Error(`Partial shipment balance failed: ${JSON.stringify({ stock: testStock[0], line: testOrder.lines[0], state: remainingState, status: testOrder.status })}`);
  }
}

for (const statusToken of ['statusEditorModal', 'data-add-status', 'data-edit-status', 'data-delete-status', 'POOL_SHED_STATUS_COLOURS', 'statusPaletteColour', 'normaliseStatusColour', 'deleteSalesOrderStatus']) {
  if (!appSource.includes(statusToken)) throw new Error(`Status management is incomplete: ${statusToken}`);
}
console.log(`Runtime validation passed: ${count} inline scripts, service worker, offline sales search, catalogue intelligence, PO supplier-offer search, partial shipment balance test, solid catalogue search UI and required app functions.`);

for (const requiredHealthAction of [
  'function exportCatalogueHealthIssues()',
  'function importCatalogueHealthCorrections()',
  'function validateCatalogueHealthImport(text)',
  'function parseCsvDocument(text)',
  'catalogueHealthImportFile',
  'No new products will be created',
  'type="button" class="secondary" data-health-export',
  'type="button" data-health-import'
]) {
  if (!appSource.includes(requiredHealthAction)) throw new Error(`Catalogue Health action missing: ${requiredHealthAction}`);
}

for (const marker of ['ci-mega-body', 'ci-po-basket', 'data-ci-basket-confirm', 'commitPoBasket']) { if (!catalogueSource.includes(marker)) throw new Error('Missing v1.11.8 purchasing mega search marker: ' + marker); }
