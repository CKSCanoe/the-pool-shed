(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PoolDomesticPDF = api;
})(typeof window !== 'undefined' ? window : null, function () {
  // Client-facing domestic site survey report in the Pool Bros document style (report-kit.js).
  // The budget and office notes are never printed.
  const WATER = [223, 238, 247], TEAL = [46, 112, 160];
  const LIGHT = { green: [33, 133, 97], amber: [181, 116, 17], red: [196, 39, 48], na: [129, 140, 154], ni: [129, 140, 154], none: [129, 140, 154] };

  function build(record, deps) {
    const { jsPDF, brand, reportStudio, survey: S, formatDate } = deps;
    const extras = deps.extras || (typeof window !== 'undefined' && window.PoolVisitExtras) || null;
    const Kit = deps.kit || (typeof window !== 'undefined' && window.PoolReportKit);
    const doc = new jsPDF();
    const d = S.normalise(record.domestic);
    const calc = S.calculate(d);
    const meta = record.metadata || {};
    const isBuild = d.project.type === 'new-build';
    const isRefurb = !isBuild && d.pool.exists;
    const site = meta['site-name'] || 'Site survey';
    const ref = `PB-SV-${String(meta['visit-date'] || '').replace(/-/g, '') || 'DRAFT'}-${String(record.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase()}`;
    const typeLabel = S.label(S.PROJECT_TYPES, d.project.type, 'Pool site survey');
    const visitDate = meta['visit-date'] ? formatDate(meta['visit-date']) : '';
    const kit = Kit.create(doc, { title: 'Domestic Site Survey', client: site, site: typeLabel, ref, date: visitDate, logo: deps.logo || null, fallbackLogo: brand && brand.logoData,
      year: Number(String(meta['visit-date'] || '').slice(0, 4)) || new Date().getFullYear() });
    const contents = [];
    const len = (v, dp = 2) => S.length(v, dp, true);
    const fmt = (v, unit, dp = 2) => v === null || v === undefined ? '—' : `${Number(v).toLocaleString('en-GB', { maximumFractionDigits: dp })}${unit ? ` ${unit}` : ''}`;
    const section = title => { doc.addPage(); contents.push({ title, page: doc.getNumberOfPages() }); return kit.title(title, 32, contents.length); };
    const heading = (text, y) => kit.subheading(text, kit.ensure(y, 22) + 2);
    const paragraph = (text, y) => kit.paragraph(text, y, 180, 10);
    const callout = (y, colour, title, body) => kit.callout(y, title, body, colour);
    const dot = (key, x, y, r = 2.2) => { doc.setFillColor(...(LIGHT[key] || LIGHT.ni)); doc.circle(x, y, r, 'F'); };
    const table = (y, head, body, columnStyles, extra = {}) => kit.table({ startY: y, head: head ? [head] : undefined, body, columnStyles, ...extra }) + 8;
    const dotColumn = { didParseCell: data => { if (data.section === 'body' && data.column.index === 0) data.cell.text = ['']; },
      didDrawCell: data => { if (data.section === 'body' && data.column.index === 0) dot(data.row.raw[0], data.cell.x + 5, data.cell.y + 5.2); } };

    // --- Pool drawing with jsPDF primitives -------------------------------------
    const poly = (pts, style) => { const rel = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]); doc.lines(rel, pts[0][0], pts[0][1], [1, 1], style, true); };
    const curve = (start, segs, style) => { let cx = start[0], cy = start[1]; const rel = segs.map(s => { const r = [s[0] - cx, s[1] - cy, s[2] - cx, s[3] - cy, s[4] - cx, s[5] - cy]; cx = s[4]; cy = s[5]; return r; }); doc.lines(rel, start[0], start[1], [1, 1], style, true); };
    const dimLine = (x1, y1, x2, y2, label, vertical) => {
      doc.setDrawColor(65, 82, 106); doc.setLineWidth(0.25); doc.line(x1, y1, x2, y2);
      const tick = (x, y) => vertical ? doc.line(x - 1.5, y, x + 1.5, y) : doc.line(x, y - 1.5, x, y + 1.5);
      tick(x1, y1); tick(x2, y2);
      doc.setFontSize(7.5); doc.setTextColor(65, 82, 106);
      if (vertical) doc.text(label, x1 - 2, (y1 + y2) / 2 + doc.getTextWidth(label) / 2, { angle: 90 });
      else doc.text(label, (x1 + x2) / 2, y1 + 4.5, { align: 'center' });
    };
    function drawPlan(x0, y0, boxW, boxH) {
      const dim = calc.dim;
      const L = dim.length || 10, W = dim.width || 5;
      const extraL = dim.shape === 'roman' ? (dim.romanRadius || W / 4) : 0;
      const extraW = dim.shape === 'lshape' ? (dim.width2 || 0) : 0;
      const k = Math.min((boxW - 20) / (L + extraL), (boxH - 18) / (W + extraW));
      const pw = L * k, ph = W * k, x = x0 + 14, y = y0 + 4;
      doc.setFillColor(...WATER); doc.setDrawColor(...TEAL); doc.setLineWidth(0.7);
      if (dim.shape === 'oval') doc.ellipse(x + pw / 2, y + ph / 2, pw / 2, ph / 2, 'FD');
      else if (dim.shape === 'kidney') curve([x + pw * 0.15, y], [
        [x + pw * 0.55, y - ph * 0.08, x + pw * 0.6, y + ph * 0.3, x + pw * 0.85, y + ph * 0.12],
        [x + pw * 1.05, y, x + pw * 1.05, y + ph, x + pw * 0.8, y + ph],
        [x + pw * 0.55, y + ph, x + pw * 0.2, y + ph, x + pw * 0.06, y + ph * 0.8],
        [x - pw * 0.04, y + ph * 0.6, x - pw * 0.02, y + ph * 0.1, x + pw * 0.15, y]], 'FD');
      else if (dim.shape === 'custom') curve([x + pw * 0.1, y], [
        [x + pw * 0.4, y - ph * 0.08, x + pw * 0.7, y - ph * 0.05, x + pw * 0.9, y + ph * 0.05],
        [x + pw * 1.08, y + ph * 0.4, x + pw * 0.98, y + ph * 0.9, x + pw * 0.85, y + ph],
        [x + pw * 0.5, y + ph * 1.08, x + pw * 0.2, y + ph * 1.02, x + pw * 0.05, y + ph * 0.85],
        [x - pw * 0.06, y + ph * 0.5, x - pw * 0.02, y + ph * 0.15, x + pw * 0.1, y]], 'FD');
      else if (dim.shape === 'roman') {
        const r = (dim.romanRadius || W / 4) * k, m = 0.5523 * r, cy = y + ph / 2;
        curve([x, y], [[x, y, x + pw, y, x + pw, y], [x + pw, y, x + pw, cy - r, x + pw, cy - r],
          [x + pw + m, cy - r, x + pw + r, cy - m, x + pw + r, cy], [x + pw + r, cy + m, x + pw + m, cy + r, x + pw, cy + r],
          [x + pw, cy + r, x + pw, y + ph, x + pw, y + ph], [x + pw, y + ph, x, y + ph, x, y + ph], [x, y + ph, x, y, x, y]], 'FD');
      } else if (dim.shape === 'lshape' && dim.length2 && dim.width2) {
        const l2 = dim.length2 * k, w2 = dim.width2 * k;
        poly([[x, y], [x + pw, y], [x + pw, y + ph], [x + l2, y + ph], [x + l2, y + ph + w2], [x, y + ph + w2]], 'FD');
      } else doc.rect(x, y, pw, ph, 'FD');
      if (dim.length) dimLine(x, y + ph + extraW * k + 5, x + pw, y + ph + extraW * k + 5, len(dim.length));
      if (dim.width) dimLine(x - 5, y, x - 5, y + ph, len(dim.width), true);
      if (dim.shape === 'lshape' && dim.length2 && dim.width2) { doc.setFontSize(7); doc.text(`Leg ${len(dim.length2)} × ${len(dim.width2)}`, x + 2, y + ph + dim.width2 * k / 2 + 1); }
      if (dim.shape === 'roman' && dim.romanRadius) { doc.setFontSize(7); doc.text(`Roman end radius ${len(dim.romanRadius)}`, x + pw - 2, y - 1.5, { align: 'right' }); }
    }
    function drawProfile(x0, y0, w, h) {
      const dim = calc.dim, s = dim.shallowDepth, dd = dim.deepDepth || s;
      if (!s && !dd) return;
      const maxD = Math.max(s || 0, dd || 0, 1), k = (h - 12) / maxD, top = y0 + 6, x1 = x0 + 10, x2 = x0 + w - 10;
      const pts = [[x1, top], [x1, top + (s || dd) * k]];
      if (dim.profile === 'hopper' && dim.length && dim.shallowLength) {
        const a = x1 + (x2 - x1) * Math.min(dim.shallowLength / dim.length, 1), b = x1 + (x2 - x1) * Math.min(((dim.shallowLength || 0) + (dim.slopeLength || 0)) / dim.length, 1);
        pts.push([a, top + s * k], [b, top + dd * k]);
      }
      pts.push([x2, top + (dim.profile === 'flat' ? s || dd : dd) * k], [x2, top]);
      doc.setFillColor(201, 231, 238); doc.setDrawColor(...TEAL); doc.setLineWidth(0.6); poly(pts, 'FD');
      doc.setFontSize(7.5); doc.setTextColor(65, 82, 106);
      doc.text(`${dim.profile === 'flat' ? 'Depth' : 'Shallow'} ${s ? len(s) : '—'}`, x1, y0 + 3);
      if (dim.profile !== 'flat') doc.text(`Deep ${dd ? len(dd) : '—'}`, x2, top + dd * k + 4.5, { align: 'right' });
      doc.text('Side profile (water depth)', x1, top + maxD * k + 10);
    }

    // --- Page 1: survey particulars, as on a Pool Bros agreement ------------------------
    let y = kit.firstHeader();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.setTextColor(...kit.INK);
    const h1 = doc.splitTextToSize(`${typeLabel} site survey`, 180).slice(0, 2);
    doc.text(h1, 15, y + 2); y += 4 + h1.length * 9;
    y = paragraph(`Survey report for ${site}${d.project.siteAddress ? `, ${d.project.siteAddress.split('\n')[0]}` : ''}. It records what we measured, saw and discussed on site and is the starting point for your quotation and design.`, y);
    const stageText = extras ? extras.stageLabel(extras.stage(record)) : '';
    y = kit.info([['Customer', site], ['Site address', d.project.siteAddress.replace(/\n+/g, ', ')], ['Project', typeLabel], ['Setting', S.label(S.SETTINGS, d.project.setting)],
      ['Visit date', visitDate || 'Not entered'], ['Surveyed by', meta.inspector || 'Pool Bros'], ['Survey reference', ref], ['Status', stageText]], y + 1, ['Survey information', 'Details']);
    const condition = S.conditionSummary(d), attention = condition.counts.poor + condition.counts.failed;
    y = kit.subheading('Your pool at a glance', y + 3);
    y = kit.figures([
      { label: 'Surface area', value: calc.area ? `${fmt(calc.area, '', 1)} m²` : '—', note: calc.perimeter ? `${fmt(calc.perimeter, 'm', 1)} perimeter` : '' },
      { label: 'Water volume', value: calc.litres ? `${Math.round(calc.litres / 1000).toLocaleString('en-GB')}k litres` : '—', note: calc.volume ? `${fmt(calc.volume, 'm³', 1)}` : '' },
      { label: 'Works recommended', value: String(S.scopeLines(d).length), note: 'listed in the plan' },
      { label: 'Needs attention', value: String(attention), colour: attention ? LIGHT.red : LIGHT.green, note: isRefurb ? 'parts rated poor or failed' : 'site issues to allow for' }
    ], y);
    const nextVisit = extras ? extras.workflow(record).nextVisit : '';
    const quoteBy = d.scope.quoteBy ? formatDate(d.scope.quoteBy) : '';
    if (y < 240) kit.table({ startY: y, head: [['What happens next', 'When']], body: [[quoteBy ? 'Your quotation' : 'Your quotation and design', quoteBy || 'We will be in touch'], ...(nextVisit ? [['Next visit', formatDate(nextVisit)]] : [])],
      columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 80 } } });

    // --- 01 Your project ------------------------------------------------------
    y = section('Your project');
    y = heading('Summary', y);
    y = paragraph(d.scope.clientSummary.trim() || S.draftSummary(record), y);
    const details = [['Contact on the day', [d.project.onSiteContact, d.project.contactPhone].filter(Boolean).join(' · ')], ['Decision makers', d.project.decisionMakers], ['Timescale', d.project.timescale],
      ['Used', d.brief.usage ? S.label(S.USAGE, d.brief.usage) : ''], ['Who swims', d.brief.users]].filter(row => row[1]);
    if (details.length) y = table(y + 2, ['Project detail', 'What you told us'], details, { 0: { cellWidth: 62, textColor: kit.MUTED }, 1: { cellWidth: 118 } });
    if (d.brief.goals.length || d.brief.notes) {
      y = heading('What you asked for', y);
      if (d.brief.goals.length) {
        let x = 15;
        doc.setFontSize(9);
        d.brief.goals.forEach(key => {
          const text = S.label(S.GOALS, key), w = doc.getTextWidth(text) + 8;
          if (x + w > 195) { x = 15; y += 8.5; }
          doc.setFillColor(232, 241, 248); doc.roundedRect(x, y - 4.6, w, 6.8, 1.2, 1.2, 'F');
          doc.setTextColor(...kit.BLUE_TEXT); doc.text(text, x + 4, y);
          x += w + 3;
        });
        y += 10;
      }
      if (d.brief.notes) y = paragraph(d.brief.notes, y);
    }

    // --- 02 Your pool ---------------------------------------------------------------
    y = section(isBuild ? 'Your proposed pool' : 'Your pool');
    doc.setFillColor(...kit.ZEBRA); doc.rect(15, y, 180, 84, 'F');
    drawPlan(18, y + 4, 108, 70);
    drawProfile(124, y + 12, 68, 46);
    doc.setFontSize(7.5); doc.setTextColor(...kit.MUTED);
    doc.text(`${S.label(S.SHAPES, d.pool.shape)} · ${S.label(S.PROFILES, d.pool.profile)}`, 20, y + 80);
    y += 92;
    const dims = calc.dim;
    const dimRows = [['Length', dims.length], ['Width', dims.width], ...(d.pool.shape === 'kidney' ? [['Width (narrow end)', dims.widthB]] : []),
      ...(d.pool.shape === 'roman' ? [['Roman end radius', dims.romanRadius]] : []), ...(d.pool.shape === 'lshape' ? [['Leg length', dims.length2], ['Leg width', dims.width2]] : []),
      [d.pool.profile === 'flat' ? 'Water depth' : 'Shallow end depth', dims.shallowDepth], ...(d.pool.profile !== 'flat' ? [['Deep end depth', dims.deepDepth]] : []),
      ...(d.pool.profile === 'hopper' ? [['Shallow end length', dims.shallowLength], ['Slope length', dims.slopeLength]] : [])]
      .filter(row => row[1]).map(([k, v]) => [k, len(v)]);
    if (d.pool.construction) dimRows.push(['Construction', d.pool.construction]);
    if (d.pool.steps) dimRows.push(['Steps', d.pool.steps]);
    if (isRefurb && d.pool.age) dimRows.push(['Age', `About ${d.pool.age} years`]);
    const figureRows = [['Surface area', fmt(calc.area, 'm²')], ['Perimeter (coping)', fmt(calc.perimeter, 'm')], ['Average depth', calc.averageDepth ? len(calc.averageDepth) : '—'],
      ['Water volume', calc.volume ? `${fmt(calc.volume, 'm³')} · ${fmt(calc.litres, 'litres', 0)}` : '—'], ['UK gallons', fmt(calc.gallons, '', 0)],
      ['Liner or finish area', fmt(calc.finishArea, 'm² approx.')], [`Flow for ${calc.turnover} h turnover`, fmt(calc.flow, 'm³/h', 1)],
      ['Heat-up energy', calc.heatUpKwh ? `${fmt(calc.heatUpKwh, 'kWh', 0)} (${d.targets.fillTemp}°C to ${d.targets.waterTemp}°C)` : '—'],
      ...(isBuild ? [['Excavation', fmt(calc.excavation, 'm³', 1)], ['Spoil to remove', calc.spoil ? `${fmt(calc.spoil, 'm³', 1)} · about ${calc.spoilLoads} loads` : '—']] : [])];
    const top = y, topPage = doc.getNumberOfPages();
    const leftEnd = kit.table({ startY: top, head: [['Measured on site', '']], body: dimRows.length ? dimRows : [['Measurements', 'Not yet recorded']],
      columnStyles: { 0: { cellWidth: 40, textColor: kit.MUTED }, 1: { cellWidth: 48 } }, margin: { left: 15, right: 107 } });
    const leftPage = doc.internal.getCurrentPageInfo().pageNumber;
    doc.setPage(topPage);
    const rightEnd = kit.table({ startY: top, head: [['Worked out from the measurements', '']], body: figureRows,
      columnStyles: { 0: { cellWidth: 42, textColor: kit.MUTED }, 1: { cellWidth: 46 } }, margin: { left: 107, right: 15 } });
    const rightPage = doc.internal.getCurrentPageInfo().pageNumber;
    doc.setPage(Math.max(leftPage, rightPage));
    y = (leftPage === rightPage ? Math.max(leftEnd, rightEnd) : leftPage > rightPage ? leftEnd : rightEnd) + 8;
    if (d.pool.notes) y = paragraph(d.pool.notes, y);
    callout(y, TEAL, 'About these figures', 'Measurements were taken on the first visit. Volumes and sizes are worked out from them for quoting and are confirmed at design stage. Equipment sizes are checked against the manufacturer data when we specify it.');

    // --- 03 Condition and equipment ------------------------------------------------
    if (isRefurb || d.equipment.length || d.plant.location) {
      y = section(isRefurb ? 'Condition of your pool' : 'Plant room');
      if (isRefurb) {
        doc.setFontSize(9);
        [['green', 'Good'], ['amber', 'Fair: wear showing, plan for it'], ['red', 'Poor or failed: needs attention']].forEach(([k, t], i) => { dot(k, 17 + i * 62, y - 1.2, 1.8); doc.setTextColor(...kit.INK); doc.text(t, 21 + i * 62, y); });
        y += 5;
        const rows = S.CONDITION_ITEMS.map(([key, text]) => { const c = d.condition[key] || {}; return [S.lightFor(c.rating), text, S.label(S.RATINGS, c.rating, 'Not inspected'), c.note || '']; })
          .filter(row => row[2] !== 'Not inspected' || row[3]);
        if (rows.length) y = table(y, ['', 'Part of the pool', 'Condition', 'What we found'], rows, { 0: { cellWidth: 10 }, 1: { cellWidth: 50, fontStyle: 'bold' }, 2: { cellWidth: 28 }, 3: { cellWidth: 92 } }, { rowPageBreak: 'avoid', ...dotColumn });
        else y = paragraph('No condition checks were recorded on this visit.', y);
      }
      if (d.equipment.length) {
        y = heading('Equipment', y);
        y = table(y, ['', 'Equipment', 'Make and model', 'Size', 'Age', 'Our view'], d.equipment.map(row => [S.lightFor(row.condition), row.type, [row.make, row.model].filter(Boolean).join(' ') || '—', row.rating || '—', row.age ? `${row.age} yrs` : '—',
          [({ keep: 'Keep', review: 'Service or review', replace: 'Replace' })[row.keep], row.note].filter(Boolean).join('. ') || '—']),
          { 0: { cellWidth: 10 }, 1: { cellWidth: 30, fontStyle: 'bold' }, 2: { cellWidth: 40 }, 3: { cellWidth: 22 }, 4: { cellWidth: 16 }, 5: { cellWidth: 62 } }, { rowPageBreak: 'avoid', ...dotColumn });
      }
      const plant = [['Plant room', d.plant.location], ['Distance from the pool', S.toMetres(d.plant.distance, d.units) ? len(S.toMetres(d.plant.distance, d.units), 1) : ''], ['Main pipe size', d.plant.pipeSize], ['Notes', d.plant.notes]].filter(r => r[1]);
      if (plant.length) { y = heading('Plant room', y); y = table(y, ['Plant room', 'Details'], plant, { 0: { cellWidth: 62, textColor: kit.MUTED }, 1: { cellWidth: 118 } }); }
    }

    // --- Water tests (when readings were taken) -------------------------------------
    const water = extras ? extras.evaluateWater(record) : null;
    if (water && (water.entered.length || water.notes)) {
      y = section('Water test results');
      y = paragraph(`Readings taken on site${water.takenAt ? ` at ${water.takenAt}` : ''}${water.kit ? ` with ${water.kit}` : ''}, compared with the usual range for a ${water.typeLabel.toLowerCase()}.`, y);
      if (water.entered.length) y = table(y, ['', 'Test', 'Reading', 'Usual range', 'What it means'], water.entered.map(r => [r.light, r.label, `${r.value}${r.unit ? ` ${r.unit}` : ''}${r.derived ? ' (worked out)' : ''}`, r.target || '—', r.why || 'In range.']),
        { 0: { cellWidth: 10 }, 1: { cellWidth: 40, fontStyle: 'bold' }, 2: { cellWidth: 30 }, 3: { cellWidth: 32 }, 4: { cellWidth: 68 } }, { rowPageBreak: 'avoid', ...dotColumn });
      if (water.notes) y = paragraph(water.notes, y);
      callout(y, TEAL, 'About these readings', 'Readings are a snapshot on the day from a test kit. They guide the works and the water care we recommend; they are not a laboratory analysis.');
    }

    // --- Site and access ---------------------------------------------------------
    y = section('Site and access');
    const yn = v => ({ yes: 'Yes', no: 'No', unknown: 'Not known' })[v] || '';
    const m = v => { const n = S.toMetres(v, d.units); return n ? len(n, 2) : ''; };
    const siteRows = [['Narrowest access', m(d.site.accessWidth) + (calc.machine ? ` · ${calc.machine.label}` : '')], ['Gate width', m(d.site.gateWidth)], ['Road to pool', m(d.site.routeLength)],
      ['Ground', d.site.ground], ['Garden slope', d.site.slope], ['Skip and spoil', d.site.spoil], ['Parking and deliveries', d.site.parking],
      ['Drain for emptying', ({ foul: 'Foul drain', surface: 'Surface water drain', soakaway: 'Soakaway', none: 'None found', unknown: 'Not known' })[d.site.drainage] || ''],
      ['High water table', yn(d.site.waterTable)], ['Trees within 5 m', yn(d.site.trees)], ['Overhead obstructions', yn(d.site.overhead)], ['Buried services', yn(d.site.buriedServices)],
      ['Electricity', ({ single: 'Single phase', three: 'Three phase', unknown: 'Not known' })[d.site.supply] || ''], ['Spare consumer unit way', yn(d.site.spareWay)], ['Supply to plant', m(d.site.supplyDistance)],
      ['Water supply', d.site.water], ['Gas', yn(d.site.gas)], ['Listed building', yn(d.site.listed)], ['Conservation area', yn(d.site.conservation)], ['Within 2 m of a boundary', yn(d.site.boundary)],
      ['Neighbours and hours', d.site.neighbours], ['Notes', d.site.notes]].filter(r => r[1]);
    y = siteRows.length ? table(y, ['Site and access', 'What we found'], siteRows, { 0: { cellWidth: 62, textColor: kit.MUTED }, 1: { cellWidth: 118 } }) : paragraph('No site and access details were recorded.', y);
    const flags = S.flags(d);
    if (flags.length) {
      y = heading('What we will allow for', y);
      flags.forEach(([light, text]) => { y = callout(y, LIGHT[light], light === 'red' ? 'Important' : 'Allow for', text); });
    }

    // --- Recommended works and next steps --------------------------------------------
    y = section('Recommended works and next steps');
    const lines = S.scopeLines(d);
    if (lines.length) {
      y = table(y, ['No.', 'Recommended work', 'Detail'], lines.map((line, i) => [String(i + 1).padStart(2, '0'), line.title, line.description || '']), { 0: { cellWidth: 14, fontStyle: 'bold', textColor: kit.BLUE_TEXT }, 1: { cellWidth: 66, fontStyle: 'bold' }, 2: { cellWidth: 100 } }, { rowPageBreak: 'avoid' });
    } else y = paragraph('The works will be agreed with you before we quote.', y);
    const steps = d.scope.nextSteps.map(key => S.label(S.NEXT_STEPS, key));
    if (d.scope.quoteBy) steps.push(`We aim to send your quotation by ${formatDate(d.scope.quoteBy)}`);
    if (nextVisit) steps.push(`Next visit booked for ${formatDate(nextVisit)}`);
    if (!steps.length) steps.push('We will be in touch with your quotation.');
    y = heading('Next steps', y);
    table(y - 2, ['Step', 'What happens'], steps.map((text, i) => [String(i + 1).padStart(2, '0'), text]), { 0: { cellWidth: 16, fontStyle: 'bold', textColor: kit.BLUE_TEXT }, 1: { cellWidth: 164 } });

    // --- Photographs and sketches -----------------------------------------------
    const required = extras ? extras.shots(record).rows.filter(r => r.photos.length).map(r => ({ title: r.label, photos: r.photos })) : [];
    const groups = required.concat(S.photoGroups({ domestic: d })).map(g => ({ ...g, photos: g.photos.filter(p => p && p.image && reportStudio.inReport(p)) })).filter(g => g.photos.length);
    if (groups.length) {
      y = section('Photographs and sketches');
      let figure = 0;
      groups.forEach(group => {
        y = kit.ensure(y, 24);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...kit.INK); doc.text(group.title, 15, y); y += 6;
        group.photos.forEach(photo => {
          let props; try { props = doc.getImageProperties(photo.image); } catch (_) { return; }
          figure++;
          const box = reportStudio.reportBox(photo, props.width, props.height);
          doc.setFontSize(8.5);
          const caption = doc.splitTextToSize(`Photo ${figure}. ${photo.caption || group.title}`, 180);
          if (y + box.height + caption.length * 4 + 8 > 278) { doc.addPage(); y = 24; }
          doc.addImage(photo.image, undefined, 15, y, box.width, box.height);
          doc.setDrawColor(...kit.LINE); doc.setLineWidth(0.3); doc.rect(15, y, box.width, box.height);
          y += box.height + 5;
          doc.setFont('helvetica', 'normal'); doc.setTextColor(...kit.MUTED); doc.text(caption, 15, y);
          y += caption.length * 4 + 6;
        });
      });
    }

    // --- Survey record and sign-off ---------------------------------------------
    y = section('Survey record and sign-off');
    [['A first visit', 'This report records what we measured, saw and discussed on the day. It is the starting point for your quotation and design, not a structural, electrical or drainage survey.'],
      ['Measurements and figures', `Lengths were measured on site${d.units === 'ft' ? ' in feet and converted to metres' : ''}. Area, volume and equipment figures are worked out from them and confirmed at design stage. Assumptions: ${calc.turnover} hour turnover, filter rate ${calc.filterRate} m³/h per m², heating from ${d.targets.fillTemp}°C to ${d.targets.waterTemp}°C with no heat losses.`],
      ['What is not covered', 'Hidden structure, buried pipework, ground conditions below the surface and the electrical installation are not inspected. Where we recommend a leak test, engineer, electrician or services survey, the result may change the works.'],
      ['Electrical and gas work', 'Electrical connections are made by a qualified electrician and gas work by a Gas Safe registered engineer.']]
      .forEach(([title, body]) => { y = kit.subheading(title, kit.ensure(y, 20)); y = paragraph(body, y - 1) + 1; });
    const sign = extras ? extras.signoff(record) : null;
    if (sign) {
      const times = [sign.arrivedAt && `Arrived ${sign.arrivedAt}`, sign.leftAt && `left ${sign.leftAt}`].filter(Boolean).join(', ');
      y = kit.subheading('Sign-off', kit.ensure(y + 2, 80));
      if (times) y = paragraph(`Time on site: ${times}.`, y - 1);
      const when = v => (v ? formatDate(String(v).slice(0, 10)) : '');
      y = kit.signatures(y, [
        { heading: 'For Pool Bros Limited', name: sign.surveyor.name || meta.inspector, role: sign.surveyor.role || 'Surveyor', date: when(sign.surveyor.signedAt) || visitDate, signature: sign.surveyor.signature && sign.surveyor.signature.image },
        { heading: 'For the customer', name: sign.client.name, role: sign.client.role, date: when(sign.client.signedAt), signature: sign.client.signature && sign.client.signature.image, note: sign.client.absent ? 'Customer not available on the day' : 'Not signed' }
      ]);
      if (sign.client.comment) callout(y, TEAL, 'Customer comment', sign.client.comment);
    }

    kit.finish([1]);
    return { doc, fileName: `PoolBros_Site_Survey_${site.replace(/[^a-z0-9-]+/gi, '-')}.pdf`, contents };
  }

  return { build };
});
