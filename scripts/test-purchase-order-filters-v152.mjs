import fs from 'node:fs';import assert from 'node:assert/strict';
const js=fs.readFileSync('public/purchase-workspace.js','utf8'),css=fs.readFileSync('public/assets/css/system/44-purchase-order-command.css','utf8'),build=fs.readFileSync('scripts/build.sh','utf8');
// v1.94 replaced the big filter panel with search, filter chips and status tabs; v1.131 removed the unused panel code,
// so this checks what the list actually draws.
for(const token of ['poListFilters','poMatchesListFilters','poListFilterSearch','data-po-list-filter','data-po-clear-filters'])
  assert(js.includes(token),'Purchase Order filter missing '+token);
for(const [key,label] of [['supplier','Supplier'],['expected','Expected'],['payment','Payment'],['link','Linked to']])
  assert(js.includes("chip('"+key+"','"+label+"'"),'Purchase Order filter chip missing '+label);
for(const label of ['Due today','Next 7 days','Part paid','A sales order','A project','Custom items','Stock (not linked)'])
  assert(js.includes(label),'Purchase Order filter option missing '+label);
assert(!js.includes('function poListFilterBar('),'the unused v1.52 filter panel stays removed');
assert.match(js,/const filtered=all\.filter\(function\(po\)\{return poInTab\(po,tab\)&&poMatchesListFilters\(po\);\}\)/,'PO rows must be filtered from source data (v1.94: tab plus filters)');
assert.match(js,/const open=all\.filter/,'v1.94: headline totals cover every open PO; the tabs and filters narrow the list');
assert(js.includes("filtered.length+' of '+all.length+' purchase orders"),'Filtered result count must be visible');
assert(css.includes('Purchase Order list filters'),'PO filter styling missing');
assert(build.includes('test-purchase-order-filters-v152.mjs'),'PO filter regression test must run in production build');
console.log('PASS Purchase Order list: search, supplier/expected/payment/linked chips, status tabs and filtered totals');
