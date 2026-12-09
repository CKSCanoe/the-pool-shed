/* Pool Shed v1.144 — shared visit tools for commercial audits and domestic site surveys:
   visit stages, water tests with guide ranges, the required photo checklist, sign-off, compliance score,
   next visit, and the cross-visit lists (overview figures, audit and survey lists, action register).
   Pure functions: no DOM, no storage. Records keep every existing field; new fields are optional. */
(function (root) {
  'use strict';
  const text = (v, max = 2000) => (v == null ? '' : String(v)).slice(0, max);
  const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = v => (Array.isArray(v) ? v : []);
  const label = (list, key, fallback = '') => (list.find(x => x[0] === key) || [null, fallback])[1];
  const today = now => (now ? new Date(now) : new Date()).toISOString().slice(0, 10);
  const addDays = (iso, days) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
  const isDomestic = record => !!record && record.kind === 'domestic';

  // ---------- Stages ----------
  const STAGES = [['draft', 'Not started'], ['in-progress', 'In progress'], ['complete', 'Completed'], ['issued', 'Report issued']];
  function workflow(record) {
    const w = obj(record && record.workflow);
    return { completedAt: text(w.completedAt, 40), completedBy: text(w.completedBy, 120), issuedAt: text(w.issuedAt, 40), nextVisit: /^\d{4}-\d{2}-\d{2}$/.test(w.nextVisit || '') ? w.nextVisit : '', nextVisitNote: text(w.nextVisitNote, 300) };
  }
  function started(record) {
    if (!record) return false;
    if (isDomestic(record)) {
      const d = obj(record.domestic), p = obj(d.pool), pr = obj(d.project);
      return !!(pr.type || p.length || p.width || p.areaOverride || arr(d.equipment).length || Object.keys(obj(obj(d.scope).items)).length);
    }
    return Object.keys(obj(record.responses)).length > 0 || arr(record.assets).length > 0;
  }
  function stage(record) {
    const w = workflow(record);
    if (w.issuedAt) return 'issued';
    if (w.completedAt) return 'complete';
    return started(record) ? 'in-progress' : 'draft';
  }
  const stageLabel = key => label(STAGES, key, 'Not started');

  // ---------- Water tests ----------
  // Guide ranges. Commercial pools follow the PWTAG Code of Practice wording (pH 7.0–7.4 with chlorine; combined chlorine
  // as low as possible, under half the free chlorine and never over 1 mg/l). Domestic pools use common UK service ranges.
  // Always check the site's own pool operating procedures.
  const WATER_TYPES = [['commercial-pool', 'Commercial pool'], ['commercial-spa', 'Commercial spa or hot tub'], ['domestic-pool', 'Domestic pool'], ['domestic-spa', 'Domestic hot tub']];
  const WATER_TESTS = [
    ['freeChlorine', 'Free chlorine', 'mg/l'], ['combinedChlorine', 'Combined chlorine', 'mg/l'], ['totalChlorine', 'Total chlorine', 'mg/l'],
    ['ph', 'pH', ''], ['alkalinity', 'Total alkalinity', 'mg/l'], ['calcium', 'Calcium hardness', 'mg/l'], ['tds', 'Total dissolved solids (TDS)', 'mg/l'],
    ['cyanuric', 'Cyanuric acid (stabiliser)', 'mg/l'], ['salt', 'Salt (salt pools)', 'mg/l'], ['temperature', 'Water temperature', '°C']
  ];
  // [green min, green max, amber min, amber max]; outside amber is red. null = no limit.
  const RANGES = {
    'commercial-pool': { freeChlorine: [0.75, 2, 0.5, 3], ph: [7.0, 7.4, 6.8, 7.6], alkalinity: [80, 200, 60, 250], calcium: [75, 1000, 50, 1200], cyanuric: [0, 50, 0, 100], temperature: [null, 32, null, 34] },
    'commercial-spa': { freeChlorine: [3, 5, 2, 8], ph: [7.0, 7.4, 6.8, 7.6], alkalinity: [80, 200, 60, 250], calcium: [75, 1000, 50, 1200], cyanuric: [0, 50, 0, 100], temperature: [null, 40, null, 40] },
    'domestic-pool': { freeChlorine: [1, 3, 0.5, 5], ph: [7.2, 7.6, 7.0, 7.8], alkalinity: [80, 150, 60, 200], calcium: [150, 400, 100, 600], cyanuric: [20, 50, 0, 100], temperature: [null, 32, null, 34] },
    'domestic-spa': { freeChlorine: [3, 5, 2, 8], ph: [7.2, 7.6, 7.0, 7.8], alkalinity: [80, 150, 60, 200], calcium: [150, 400, 100, 600], cyanuric: [20, 50, 0, 100], temperature: [null, 40, null, 40] }
  };
  const WHY = {
    freeChlorine: { low: 'Too little free chlorine: the water may not be disinfected well enough.', high: 'Free chlorine is higher than needed: reduce dosing; it can irritate skin and eyes.' },
    combinedChlorine: { high: 'Combined chlorine is high: chloramines cause the "chlorine smell" and sore eyes. Check dilution, ventilation and bather hygiene.' },
    ph: { low: 'pH is low (acidic): water can corrode plant and irritate bathers.', high: 'pH is high: chlorine works less well and scale can form.' },
    alkalinity: { low: 'Alkalinity is low: pH will swing and be hard to control.', high: 'Alkalinity is high: pH will drift up and be hard to bring down.' },
    calcium: { low: 'Calcium is low: water can attack grout, render and tiles.', high: 'Calcium is high: risk of scale and cloudy water.' },
    tds: { high: 'TDS is high: the water needs dilution with fresh water.' },
    cyanuric: { high: 'Stabiliser is high: it slows chlorine down. Dilute to bring it back.' },
    temperature: { high: 'Water is warmer than usual: more disinfectant demand and bather discomfort.' }
  };
  function waterTests(record) {
    const w = obj(record && record.waterTests);
    const type = WATER_TYPES.some(t => t[0] === w.type) ? w.type : (isDomestic(record) ? 'domestic-pool' : 'commercial-pool');
    const readings = {};
    WATER_TESTS.forEach(([key]) => { readings[key] = text(obj(w.readings)[key], 12); });
    return { type, readings, fillTds: text(w.fillTds, 12), takenAt: text(w.takenAt, 20), notes: text(w.notes, 2000), kit: text(w.kit, 120) };
  }
  function lightIn(value, range) {
    if (!range || value == null) return 'none';
    const [gMin, gMax, aMin, aMax] = range;
    if ((gMin == null || value >= gMin) && (gMax == null || value <= gMax)) return 'green';
    if ((aMin == null || value >= aMin) && (aMax == null || value <= aMax)) return 'amber';
    return 'red';
  }
  const rangeText = (range, unit) => {
    if (!range) return '';
    const [lo, hi] = range, u = unit ? ' ' + unit : '';
    if (lo == null) return `up to ${hi}${u}`;
    if (hi == null) return `${lo}${u} or more`;
    return `${lo}–${hi}${u}`;
  };
  function evaluateWater(record) {
    const w = waterTests(record), ranges = RANGES[w.type];
    const value = key => num(w.readings[key]);
    let combined = value('combinedChlorine');
    const derived = combined == null && value('totalChlorine') != null && value('freeChlorine') != null;
    if (derived) combined = Math.max(0, Math.round((value('totalChlorine') - value('freeChlorine')) * 100) / 100);
    const rows = WATER_TESTS.map(([key, name, unit]) => {
      const v = key === 'combinedChlorine' ? combined : value(key);
      let light = 'none', target = '', why = '';
      if (key === 'combinedChlorine') {
        const free = value('freeChlorine');
        target = 'as low as possible, under half the free chlorine, never over 1 mg/l';
        if (v != null) light = v > 1 ? 'red' : (free != null && v >= free / 2) || v > 0.5 ? 'amber' : 'green';
        if (light !== 'green' && light !== 'none') why = WHY.combinedChlorine.high;
      } else if (key === 'tds') {
        const fill = num(w.fillTds), salt = value('salt');
        if (salt != null && salt > 1000) { target = 'not used for salt pools'; }
        else if (fill != null) { target = `no more than ${fill + 1000} mg/l (fill water + 1,000)`; if (v != null) light = v <= fill + 1000 ? 'green' : v <= fill + 1500 ? 'amber' : 'red'; }
        else { target = 'up to 1,500 mg/l (record the fill water for a better guide)'; if (v != null) light = v <= 1500 ? 'green' : v <= 2500 ? 'amber' : 'red'; }
        if (light === 'amber' || light === 'red') why = WHY.tds.high;
      } else if (ranges[key]) {
        target = rangeText(ranges[key], unit);
        light = lightIn(v, ranges[key]);
        if (light === 'amber' || light === 'red') {
          const low = ranges[key][0] != null && v < ranges[key][0];
          why = (WHY[key] && (low ? WHY[key].low : WHY[key].high)) || '';
        }
      }
      return { key, label: name, unit, value: v, entered: v != null, derived: key === 'combinedChlorine' && derived, target, light: v == null ? 'none' : light, why };
    });
    const lit = rows.filter(r => r.light === 'green' || r.light === 'amber' || r.light === 'red');
    const overall = lit.some(r => r.light === 'red') ? 'red' : lit.some(r => r.light === 'amber') ? 'amber' : lit.length ? 'green' : 'none';
    return { type: w.type, typeLabel: label(WATER_TYPES, w.type), takenAt: w.takenAt, kit: w.kit, notes: w.notes, rows, entered: rows.filter(r => r.entered), overall };
  }

  // ---------- Required photographs ----------
  const SHOTS = {
    commercial: [['pool-hall', 'Pool hall or pool from the deep end'], ['plant-room', 'Plant room overview'], ['filters', 'Filters, pumps and valves'], ['dosing', 'Dosing and controller'],
      ['chemical-store', 'Chemical store'], ['safety', 'Rescue equipment and safety signs'], ['poolside', 'Poolside, changing and showers']],
    domestic: [['whole-pool', 'Whole pool from each end'], ['surround', 'Surround and coping'], ['plant', 'Plant room and equipment'], ['electrics', 'Electrical supply or consumer unit'],
      ['access', 'Access route from the road'], ['water', 'Water supply and drain point'], ['ground', 'Ground and levels around the pool']]
  };
  function shots(record) {
    const saved = obj(record && record.shots), list = SHOTS[isDomestic(record) ? 'domestic' : 'commercial'];
    const rows = list.map(([key, name]) => ({ key, label: name, photos: arr(saved[key]).filter(p => p && typeof p === 'object') }));
    return { rows, done: rows.filter(r => r.photos.length).length, total: rows.length };
  }

  // ---------- Sign-off ----------
  function signoff(record) {
    const s = obj(record && record.signoff), person = p => { p = obj(p); return { name: text(p.name, 120), role: text(p.role, 120), signature: p.signature && typeof p.signature === 'object' ? p.signature : null, signedAt: text(p.signedAt, 40) }; };
    const client = person(s.client);
    return { surveyor: person(s.surveyor), client: { ...client, absent: !!obj(s.client).absent, comment: text(obj(s.client).comment, 1000) }, arrivedAt: /^\d{2}:\d{2}$/.test(s.arrivedAt || '') ? s.arrivedAt : '', leftAt: /^\d{2}:\d{2}$/.test(s.leftAt || '') ? s.leftAt : '' };
  }
  function readyToComplete(record) {
    const s = signoff(record), missing = [];
    if (!s.surveyor.name) missing.push(isDomestic(record) ? 'surveyor name' : 'inspector name');
    if (!s.surveyor.signature) missing.push(isDomestic(record) ? 'surveyor signature' : 'inspector signature');
    if (!s.client.signature && !s.client.absent) missing.push('customer signature (or tick "customer not available")');
    return { ok: !missing.length, missing };
  }

  // ---------- Score ----------
  // Commercial compliance: green counts fully, amber half, red nothing; checks not rated are left out.
  function score(counts) {
    const rated = (counts.green || 0) + (counts.amber || 0) + (counts.red || 0);
    if (!rated) return null;
    return Math.round(((counts.green || 0) + (counts.amber || 0) * 0.5) / rated * 100);
  }
  const scoreLight = s => (s == null ? 'none' : s >= 85 ? 'green' : s >= 65 ? 'amber' : 'red');

  // ---------- Lists ----------
  const visitDate = r => text(obj(r.metadata)['visit-date'], 10) || text(r.createdAt, 10);
  function rowsFor(records, kind, options) {
    const o = obj(options), q = text(o.search, 120).trim().toLowerCase();
    return arr(records).filter(r => r && (kind === 'domestic' ? isDomestic(r) : kind === 'commercial' ? !isDomestic(r) : true))
      .map(r => ({ record: r, stage: stage(r), date: visitDate(r), site: text(obj(r.metadata)['site-name'], 200) || 'Untitled', customer: text(o.customerName ? o.customerName(r.customerId) : '', 200), nextVisit: workflow(r).nextVisit }))
      .filter(row => !o.stage || o.stage === 'all' || (o.stage === 'open' ? row.stage === 'draft' || row.stage === 'in-progress' : row.stage === o.stage))
      .filter(row => !q || [row.site, row.customer, obj(row.record.metadata)['inspector'], obj(row.record.metadata)['visit-date'], row.record.id].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (o.sort === 'site' ? a.site.localeCompare(b.site, 'en-GB') : String(b.date).localeCompare(String(a.date)) || String(b.record.updatedAt || '').localeCompare(String(a.record.updatedAt || ''))));
  }
  function actionRows(records, model, checklist, options) {
    const o = obj(options), now = today(o.now);
    return arr(records).filter(r => r && !isDomestic(r)).flatMap(r => {
      let list = []; try { list = model.actions(r, checklist); } catch (_) { list = []; }
      return list.map(a => ({ ...a, auditId: r.id, customerId: r.customerId, site: text(obj(r.metadata)['site-name'], 200) || 'Untitled', visitDate: visitDate(r),
        overdue: !!a.dueDate && a.dueDate < now && a.followUp !== 'Ready for review', closed: a.followUp === 'Ready for review' }));
    }).filter(a => {
      if (o.filter === 'overdue') return a.overdue;
      if (o.filter === 'red') return a.severity === 'red' && !a.closed;
      if (o.filter === 'review') return a.closed;
      if (o.filter === 'all') return true;
      return !a.closed;
    }).sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'red' ? -1 : 1) || String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')));
  }
  function overview(records, model, checklist, now) {
    const t = today(now), month = t.slice(0, 7), soon = addDays(t, 30), all = arr(records).filter(Boolean);
    const commercial = all.filter(r => !isDomestic(r)), domestic = all.filter(isDomestic);
    const actions = actionRows(commercial, model, checklist, { now, filter: 'all' });
    const due = all.map(r => ({ record: r, date: workflow(r).nextVisit })).filter(x => x.date && x.date <= soon).sort((a, b) => a.date.localeCompare(b.date));
    const scores = commercial.map(r => { try { return score(model.stats(r, checklist)); } catch (_) { return null; } }).filter(s => s != null);
    return {
      commercialThisMonth: commercial.filter(r => visitDate(r).slice(0, 7) === month).length,
      domesticThisMonth: domestic.filter(r => visitDate(r).slice(0, 7) === month).length,
      open: all.filter(r => ['draft', 'in-progress'].includes(stage(r))).length,
      awaitingReport: all.filter(r => stage(r) === 'complete').length,
      openActions: actions.filter(a => !a.closed).length,
      overdueActions: actions.filter(a => a.overdue).length,
      awaitingQuote: domestic.filter(r => !obj(r.domestic).quoteId && started(r)).length,
      averageScore: scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : null,
      due: due.map(x => ({ ...x, overdue: x.date < t })),
      recent: all.slice().sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))).slice(0, 6)
    };
  }

  root.PoolVisitExtras = { STAGES, stage, stageLabel, workflow, started, WATER_TYPES, WATER_TESTS, RANGES, waterTests, evaluateWater, SHOTS, shots, signoff, readyToComplete,
    score, scoreLight, rowsFor, actionRows, overview, visitDate, addDays, today, label };
})(typeof window !== 'undefined' ? window : globalThis);
