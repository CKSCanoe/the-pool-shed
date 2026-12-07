/* Azzy's built-in guide (v1.99): explains the page you are on and how to do things in Pool Shed, instantly and free,
   inside the Azzy panel so you never leave the page. Runs entirely in the browser (no AI service, no cost).
   "Explain this page" looks at where you are (and what kind of record is open) and says what the page is for,
   how to use it and what to do next, with the headline figures it can see. "How do I…" questions are matched to
   short step-by-step answers. Anything else goes to Azzy as before (live records, stock, orders). */
(function(global){
'use strict';
function norm(v){ return String(v || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9£ ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function visible(sel){ var el = document.querySelector(sel); return !!(el && el.offsetParent !== null); }

// ---------- pages ----------
// key: "tab|sub" from the menu, or a record kind found on screen. Each: title, what, steps, tips, next (follow-up questions)
var PAGES = {
  'record:sales-order': { title: 'a sales order', what: 'One customer order: its lines, what is reserved for it, what has shipped, and its invoice and payment.',
    steps: ['Add products with the search bar (★ favourites come first). Use **Quick add** for a one-off item.', 'Stock-controlled lines reserve free stock as soon as they are added; custom or non-stock lines don’t hold any.', 'Use the **Fulfilment** tab to create a goods-out note, then pick, pack and ship it.', 'Stock leaves the shelf when the order is invoiced.'],
    tips: ['A line that can’t be reserved shows what’s missing and whether it’s already on a purchase order.', 'Bundles show as one line with their parts folded underneath.'],
    next: ['How do I ship an order?', 'Why isn’t a line reserved?', 'How do I invoice an order?'] },
  'record:purchase-order': { title: 'a purchase order', what: 'What you are buying from one supplier, what has arrived and what is still to come.',
    steps: ['Add products with **Add a product**, or **add a custom item** for something not in the catalogue.', 'Approve it, then **Email / print** it to the supplier.', 'When goods arrive press **Receive delivery**: everything outstanding is filled in, change only what’s different.'],
    tips: ['Good stock goes to the shelf and is reserved for the customer order waiting for it.', 'Damaged items go to Quarantine and you choose: replacement, credit, or write off.'],
    next: ['How do I receive a delivery?', 'What happens to damaged goods?', 'How do I email a PO?'] },
  'record:product': { title: 'the product editor', what: 'Everything about one product on a single page: details, variants, prices, cost and margin, stock and suppliers.',
    steps: ['Edit any field; changes are kept as a draft until you press **Save**.', 'The variants grid works like a spreadsheet: paste a column from Excel to fill it.', 'Set prices per price list (RRP, trade, wholesale) and watch the margin.', 'Tick **Kept in stock** and set a reorder point so it appears in To order when it runs low.'],
    tips: ['Switch on **Sell as a bundle** to build a kit from other products.'],
    next: ['How do I make a bundle?', 'How do I set a reorder point?', 'How do I add an image?'] },
  'record:stock-import': { noHeadline: true, title: 'Import stock counts', what: 'Get real stock levels in from a spreadsheet.',
    steps: ['Copy the columns from Excel or Google Sheets with their headings (SKU or barcode or supplier code, plus Qty) and paste them, or choose a CSV file.', 'Pick where the stock is and whether the numbers are a **count** (set to) or a **delivery** (add).', 'Press **Preview the changes**, check it, then confirm.'],
    tips: ['Stock never goes below what is reserved for orders.', 'Rows that didn’t match are listed; you can download them, fix them and paste again.', 'An import can be undone from Recent imports if nothing has moved since.'],
    next: ['How do I undo an import?', 'How do I fill in missing prices?'] },
  'record:fill-gaps': { title: 'Fill gaps', what: 'Find products missing an RRP, cost, barcode or image and fill them in quickly.',
    steps: ['**Fill in by hand**: type in the boxes like a spreadsheet, or paste a column from Excel into the first box to fill down. Press **Save** when done.', '**Fill these RRPs** sets RRPs from cost at the margin you choose.', '**Supplier price list**: paste or upload the supplier’s list and preview the changes.', '**Images by file name**: drop in images named by SKU or barcode.'],
    tips: ['Prices changing by 20% or more and margins under 15% are highlighted before you confirm.', 'Undo any save from Recent changes.'],
    next: ['How do I import a supplier price list?', 'How do I upload images?'] },
  'dashboard|': { title: 'Today', what: 'Your start-of-day view: what needs doing across sales, purchasing, stock and money.', steps: ['Click any tile or alert to open the list behind it.'], next: ['What does To order show?', 'How do I find an order?'] },
  'mywork|': { title: 'My work', what: 'Tasks and approvals assigned to you.', steps: ['Open an item to deal with it; approved or done items drop off the list.'], next: ['How do I find anything?'] },
  'salesorders|Sales Orders': { title: 'Sales orders', what: 'Every customer order, newest first, with status, value and what is reserved or shipped.',
    steps: ['Press **+ New** (or New order) to start one.', 'Search by order number, customer or product; use the filters to narrow the list.', 'Open an order to add lines, ship it or invoice it.'],
    tips: ['Statuses follow what has actually happened (reserved, picked, shipped, invoiced, paid).'], next: ['How do I create a sales order?', 'How do I ship an order?', 'How do I invoice an order?'] },
  'quotes|Quotes': { title: 'Quotes', what: 'Quotes and visual proposals for customers. An accepted quote becomes a sales order.', steps: ['Create a quote, add products and labour, then send or share the proposal.', 'When the customer accepts, convert it to an order.'], next: ['How do I turn a quote into an order?'] },
  'salesorders|Contracts': { title: 'Contracts', what: 'Recurring service or supply agreements that create orders on a schedule.', steps: ['Open a contract to see its schedule and the orders it has made.'] },
  'salesorders|Tenders': { title: 'Tenders', what: 'Pool, spa and water-treatment contracts to bid for. Public notices from Contracts Finder and Find a Tender arrive every morning; add Constructionline jobs by hand.', steps: ['Look at the New ones and set each to Watching, Bidding or Not for us.', 'Give each live bid an owner and keep notes on it.', 'Use Add from Constructionline for jobs you find there; the same job is never added twice.', 'Keep accreditations and insurance renewal dates up to date so reminders reach My work.'] },
  'salesorders|Web Orders': { title: 'Web orders', what: 'Orders that came in from the web shop.', steps: ['Check each one and process it like any sales order.'] },
  'crm|All Customers': { title: 'Customers', what: 'Every customer with their contact details, orders, quotes, invoices and account balance.', steps: ['Search by name, company or email.', 'Open a customer to see their history and account statement.'], next: ['How do I see a customer’s statement?'] },
  'jobs|Projects': { title: 'Projects', what: 'Bigger jobs (for example pool builds) with their quotes, materials, costs, extras and progress.', steps: ['Open a project to see its margin, what is ordered for it and what is still waiting.'] },
  'purchase|To Order': { title: 'To order', what: 'One list of everything you need to buy and why, grouped by supplier.',
    steps: ['Each line says why it’s there: a customer order that is short, a ◆ kept-in-stock product below its reorder point, or a custom item not on a PO yet.', 'Change any quantity, then press **Create PO** for that supplier (or create them all at once).', 'For custom items pick the supplier, or mark **Not bought in**.'],
    tips: ['It already allows for free stock and stock on order, so it only asks for what is really short.', 'Orders that are invoiced or ready to invoice never create buying.', 'Press **Export report** to share the list.'],
    next: ['How do I set a reorder point?', 'How do I email a PO?', 'How do I receive a delivery?'] },
  'purchase|Purchase Orders': { title: 'Purchase orders', what: 'Every PO, one line each, with supplier, status, how much has arrived, expected date, payment and total.',
    steps: ['Use the tabs (All, Drafts, Sent, Arriving, Part received, To pay, Closed) and the search box.', 'Open a PO to add items, email it or receive a delivery; the ⋯ menu on a row has the same actions.'],
    tips: ['“Days late” appears once a PO has been sent and its expected date has passed.'], next: ['How do I create a PO?', 'How do I receive a delivery?'] },
  'purchase|Suppliers': { title: 'Suppliers', what: 'Supplier details, their price lists and lead times, and your POs with them.', steps: ['Open a supplier to see their products, prices and performance.'], next: ['How do I import a supplier price list?'] },
  'purchase|Supplier Returns & Credits': { title: 'Supplier returns', what: 'Goods going back to suppliers and the credits you are owed.', steps: ['Returns raised from damaged deliveries appear here; follow each one until the credit arrives.'], next: ['What happens to damaged goods?'] },
  'products|Catalogue': { title: 'the catalogue', what: 'All your products, grouped into families with their variants.',
    steps: ['Use the tabs (All, Active, Draft, Needs attention, Kept in stock, Needs ordering, Archived), the search box and the filter chips.', 'Tick products to bulk-edit category, supplier or prices, archive them, or export.', 'Click a product to open its editor.'],
    tips: ['◆ means kept in stock with a reorder point.', '**Import stock counts** and **Fill gaps** are at the top.'],
    next: ['How do I import stock counts?', 'How do I fill in missing prices?', 'How do I add a product?'] },
  'locations|Stock': { title: 'Stock levels', what: 'How much of each product is in each location: on hand, reserved and free.', steps: ['Search for a product to see where it is.'], next: ['How do I move stock?', 'How do I count stock?'] },
  'products|Core Stock': { title: 'Core stock', what: 'The products you always keep on the shelf, with their reorder points and how many are free.', steps: ['Adjust reorder points here; anything below its point appears in To order.'], next: ['How do I set a reorder point?'] },
  'locations|Cycle Counts': { title: 'Counts', what: 'Count the stock in a location and correct the system to match.', steps: ['Start a count for a location, enter what you find, submit it, then approve and post it.'], tips: ['For a big count, a spreadsheet import is quicker: Catalogue › **Import stock counts**.'], next: ['How do I import stock counts?'] },
  'locations|Transfers': { title: 'Transfers', what: 'Moving stock between locations (for example warehouse to a van).', steps: ['Create a transfer, pick the products and quantities, then complete it when it arrives.'] },
  'locations|Movements': { title: 'Movements', what: 'Every stock change with its reason and reference: deliveries, sales, counts, transfers, imports.', steps: ['Search by product or reference to see what happened and when.'] },
  'warehouse|Work Queue': { title: 'Today’s work', what: 'The warehouse to-do list: deliveries to put away, orders to pick and things to sort.' },
  'warehouse|Inbound': { title: 'Goods in', what: 'Deliveries expected and received.', steps: ['Receive a delivery from its PO with **Receive delivery**.'], next: ['How do I receive a delivery?'] },
  'fulfilment|Pick Queue': { title: 'Pick & pack', what: 'Goods-out notes waiting to be picked and packed, in bin order.' , next: ['How do I ship an order?'] },
  'accounting|Overview': { title: 'Accounts home', what: 'Money in, money out and the books at a glance; each figure opens the page behind it.' },
  'accounting|Invoice Ready': { title: 'Ready to invoice', what: 'Orders that have shipped and can be invoiced.', steps: ['Open an order and create its invoice.'], next: ['How do I invoice an order?'] },
  'accounting|Customer Invoices': { title: 'Invoices', what: 'Every customer invoice with what is still owed.', next: ['How do I record a payment?'] },
  'accounting|Payments': { title: 'Payments', what: 'Payments received from customers and what they were allocated to.', next: ['How do I record a payment?'] },
  'analytics|Monthly Pack': { title: 'the monthly pack', what: 'The month’s figures in one place: sales, margin, stock and money.' },
  'settings|Users': { title: 'Users', what: 'Who can sign in and what role each person has.' },
  'settings|Roles & Permissions': { title: 'Roles', what: 'What each role can see and do.' }
};

// ---------- how-to answers ----------
var HOWTO = [
  { k: ['create sales order', 'new order', 'new sales order', 'make an order', 'raise an order'], t: 'To create a sales order:\n1. Press **+ New** › Sales order (or Sales › Orders › New).\n2. Choose the customer (or **Quick add** a new one).\n3. Add products with the search bar; ★ favourites appear first.\n4. Stock-controlled lines reserve free stock straight away.', f: ['How do I ship an order?'] },
  { k: ['ship', 'fulfil', 'fulfill', 'goods out', 'dispatch', 'pick', 'pack'], t: 'To ship an order:\n1. Open the order and go to the **Fulfilment** tab.\n2. Create a goods-out note for what is reserved.\n3. Print it, pick and pack, then mark it shipped.\nStock leaves the shelf when the order is invoiced.', f: ['How do I invoice an order?'] },
  { k: ['invoice'], t: 'To invoice: open the order (or Accounts › **Ready to invoice**) and create the invoice. The stock on the order is taken off the shelf at that point.', f: ['How do I record a payment?'] },
  { k: ['record a payment', 'payment', 'paid'], t: 'Record a customer payment from Accounts › **Payments** (or the customer’s Account tab › Record a payment), then allocate it to the invoice it pays.' },
  { k: ['pay supplier', 'supplier bill', 'bills', 'payment run'], t: 'Supplier bills are in Accounts › **Bills**: check each bill against its PO and delivery, approve it, then pay it in a **Payment run**. Pool Shed records the payment; the money itself is sent from your bank.' },
  { k: ['not reserved', 'isnt reserved', 'allocate', 'allocation', 'reserve'], t: 'A line reserves free stock when it’s added. If it can’t, there isn’t enough free stock: the line shows what’s missing and whether it’s already on a PO. It will appear in Purchasing › **To order** so you can buy it; when the delivery is received it is reserved for this order automatically. Custom and non-stock lines never hold a reservation.', f: ['What does To order show?'] },
  { k: ['create po', 'create a po', 'purchase order', 'order from supplier', 'buy'], t: 'The quickest way is Purchasing › **To order**: change quantities and press **Create PO** for the supplier. Or create one from Purchasing › Purchase orders › New, choose the supplier and add products or a custom item.', f: ['How do I email a PO?'] },
  { k: ['email a po', 'send po', 'send a po', 'print po'], t: 'Open the PO and press **Email / print** (also in the ⋯ menu on the list). Approve it first if it is still a draft.' },
  { k: ['receive', 'delivery', 'goods in', 'book in'], t: 'To receive a delivery:\n1. Open the PO and press **Receive delivery**.\n2. Everything still to come is filled in: change only what is different (fewer arrived, damaged, wrong item).\n3. Confirm. Good stock goes on the shelf and is reserved for any order waiting for it.', f: ['What happens to damaged goods?'] },
  { k: ['damaged', 'damage', 'broken', 'faulty', 'write off', 'replacement', 'credit'], t: 'Damaged items from a delivery go to Quarantine. Then choose:\n• **Supplier sends a replacement**: added back to the PO at £0 so it shows as still to come.\n• **Ask for a credit**: moved to Returns Hold with a supplier return for the credit.\n• **Keep it, write it off**.' },
  { k: ['to order', 'reorder list', 'what to buy', 'need to order'], t: 'Purchasing › **To order** lists everything to buy and why, grouped by supplier: customer orders short of stock, ◆ kept-in-stock products below their reorder point, and custom items not on a PO yet. It already allows for free stock and stock on order.' },
  { k: ['reorder point', 'keep in stock', 'kept in stock', 'minimum stock', 'restock'], t: 'Open the product, tick **Kept in stock**, and set the reorder point (and the level to restock to). When free stock drops to that point it appears in Purchasing › To order. You can also set several at once from the catalogue: tick them › **Keep in stock…**.' },
  { k: ['bundle', 'kit'], t: 'Open the product that will be the kit and switch on **Sell as a bundle**. Add its parts and how many of each; it shows how many you can make. Price it per price list or as the parts total less a percentage. On an order the bundle is one line with its parts reserved underneath.' },
  { k: ['import stock', 'stock count', 'stock take', 'count stock', 'spreadsheet'], t: 'For lots of products use Stock › Catalogue › **Import stock counts**: paste your spreadsheet (SKU and Qty columns) or choose a CSV, preview, then confirm. For one location at a time use Stock › **Counts**.' },
  { k: ['undo'], t: 'Imports and Fill gaps saves can be undone from **Recent imports** / **Recent changes** on those pages, as long as nothing has changed since.' },
  { k: ['missing price', 'missing prices', 'fill gaps', 'no rrp', 'no cost', 'barcode', 'barcodes'], t: 'Use Stock › Catalogue › **Fill gaps**. It lists products with no RRP, cost, barcode or image. Type in the boxes or paste a column from Excel, use **Fill these RRPs** to price from cost at a margin, then **Save**.' },
  { k: ['price list', 'supplier prices', 'update prices', 'cost prices'], t: 'Stock › Catalogue › **Fill gaps** › Supplier price list: paste or upload the list (supplier code or SKU, plus cost, RRP, barcode), choose the supplier, choose “only fill what’s missing” or “update to the new prices”, preview, then confirm.' },
  { k: ['image', 'images', 'photo', 'picture'], t: 'For one product: open it and press **Upload image**. For many: Catalogue › **Fill gaps** › Images by file name, with each file named by SKU or barcode (add -2, -3 for extra images).' },
  { k: ['add a product', 'new product', 'create product'], t: 'Stock › Catalogue › **Add product**, or **Quick add** from a sales order for a one-off. Fill in the name, SKU, prices and cost, then Save.' },
  { k: ['move stock', 'transfer'], t: 'Stock › **Transfers**: create a transfer, choose from and to, add products and quantities, then complete it when it arrives.' },
  { k: ['find', 'search', 'look up', 'where is'], t: 'Use the search box at the top: it finds orders, POs, products, customers, suppliers and barcodes. **Jump to…** (⌘K) opens any page by name.' },
  { k: ['quote into', 'convert quote', 'accepted quote'], t: 'Open the accepted quote and convert it to a sales order; its lines come across and stock-controlled lines reserve stock.' },
  { k: ['statement', 'account balance', 'what do they owe'], t: 'Open the customer and go to the **Account** tab: balance, overdue, every invoice and payment, and a statement for any period.' }
];

var PAGE_Q = /^(explain (this|the) page|what is this( page)?|what('?s| is) this page( for)?|how does this page work|what (do i|can i|should i) do (here|next here|on this page)|help( me)? (with )?this page|what should i do next here)\??$/;

function place(){
  var p = {}; try { p = (global.PoolShedFrame && global.PoolShedFrame.currentPlace()) || {}; } catch (_) {}
  var kind = '';
  if (visible('.pd-page')) kind = 'record:fill-gaps';
  else if (visible('.si-page')) kind = 'record:stock-import';
  else if (visible('#screen-products .pe-card') || visible('#screen-products .ph-product-360')) kind = 'record:product';
  else if (visible('#screen-purchase .pof-bar') || visible('#screen-purchase [data-po-receive]')) kind = 'record:purchase-order';
  else if (visible('#screen-salesorders .so2-lines-table')) kind = 'record:sales-order';
  var key = kind || (p.tab + '|' + (p.sub || ''));
  if (!PAGES[key] && p.tab === 'products' && /catalogue|product command/i.test(p.sub || '')) key = 'products|Catalogue';
  return { key: key, label: p.label || p.sub || '', area: p.area && p.area.label || '' };
}
function headline(snap){
  var t = String(snap && snap.text || '').split('\n').map(function(l){ return l.trim(); }).filter(Boolean);
  var line = t.find(function(l){ return l.length > 12 && l.length < 160 && /(£\d|\d[\d,]* (lines?|products?|orders?|items?|open|variants?|suppliers?|no ))/i.test(l); });
  return line || '';
}
function explain(snap){
  var pl = place(), g = PAGES[pl.key];
  if (!g) return { text: 'This is **' + (pl.label || 'this page') + '**' + (pl.area ? ' in ' + pl.area : '') + '. I don’t have a guide for this page yet, but ask me how to do something (for example “how do I receive a delivery?”) or about any order, product or customer.', followups: ['How do I find anything?'] };
  var out = 'This is **' + g.title + '**' + (pl.area && !/^record:/.test(pl.key) ? ' (' + pl.area + ')' : '') + '. ' + g.what;
  var h = g.noHeadline ? '' : headline(snap); if (h) out += '\nRight now: ' + h + '.';
  if (g.steps && g.steps.length) out += '\n\nHow to use it:\n' + g.steps.map(function(s, i){ return (i + 1) + '. ' + s; }).join('\n');
  if (g.tips && g.tips.length) out += '\n\n' + g.tips.map(function(s){ return '- ' + s; }).join('\n');
  return { text: out, followups: (g.next || []).slice(0, 3) };
}
function howTo(q){
  var n = ' ' + norm(q) + ' ', best = null, score = 0;
  if (!/\b(how|what|why|where|when|can i|help|explain|show me)\b/.test(n)) return null;
  var words = n.trim().split(' '), STOP = { a: 1, an: 1, the: 1, to: 1, i: 1, do: 1, my: 1, is: 1, of: 1, for: 1, from: 1, into: 1 };
  // a key matches when each of its words starts a word in the question, in any order ("create a sales order" matches "create sales order")
  function has(k){ var ks = norm(k).split(' ').filter(function(x){ return !STOP[x]; }); return ks.length && ks.every(function(x){ return words.some(function(w){ return w.indexOf(x) === 0; }); }) ? ks.length : 0; }
  HOWTO.forEach(function(h){ var s = 0; h.k.forEach(function(k){ var m = has(k); if (m) s += m + 1; }); if (s > score) { score = s; best = h; } });
  // questions about a specific record (an order number, SKU, customer) go to Azzy's live lookups instead
  if (!best || /\b(so|po|pr|st|si)[- ]?\d{3,}\b/.test(n) || /\bhow (many|much)\b/.test(n)) return null;
  return { text: best.t, followups: best.f || [] };
}
function answer(message, snap){
  var q = norm(message);
  if (PAGE_Q.test(q)) return explain(snap);
  if (/^what does .+ show\??$/.test(q)) { var h = howTo('how ' + q); if (h) return h; }
  return howTo(message);
}
global.PoolShedAzzyGuide = { answer: answer, explain: explain, howTo: howTo, place: place, PAGES: PAGES, HOWTO: HOWTO };
})(typeof window !== 'undefined' ? window : globalThis);
