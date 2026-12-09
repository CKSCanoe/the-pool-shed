(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PoolDomesticPDF = api;
})(typeof window !== 'undefined' ? window : null, function () {
  // Client-facing domestic site survey report. The budget and office notes are never printed.
  const INK = [27, 37, 50], RED = [199, 42, 52], GOLD = [246, 199, 67], WATER = [223, 241, 245], TEAL = [15, 89, 101];
  const LIGHT = { green: [33, 133, 97], amber: [181, 116, 17], red: [196, 39, 48], na: [129, 140, 154], ni: [129, 140, 154], none: [129, 140, 154] };
  const tint = (c, a = 0.88) => c.map(v => Math.round(v + (255 - v) * a));

  function build(record, deps) {
    const { jsPDF, brand, reportStudio, survey: S, formatDate } = deps;
    const doc = new jsPDF();
    const d = S.normalise(record.domestic);
    const calc = S.calculate(d);
    const meta = record.metadata || {};
    const isBuild = d.project.type === 'new-build';
    const isRefurb = !isBuild && d.pool.exists;
    const site = meta['site-name'] || 'Site survey';
    const ref = `PB-SV-${String(meta['visit-date'] || '').replace(/-/g, '') || 'DRAFT'}-${String(record.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase()}`;
    const typeLabel = S.label(S.PROJECT_TYPES, d.project.type, 'Pool site survey');
    const contents = [];
    const len = (v, dp = 2) => S.length(v, dp, true);
    const fmt = (v, unit, dp = 2) => v === null || v === undefined ? '—' : `${Number(v).toLocaleString('en-GB', { maximumFractionDigits: dp })}${unit ? ` ${unit}` : ''}`;

    const header = (title, eyebrow, listed = true) => {
      if (listed) contents.push({ title, page: doc.getNumberOfPages() });
      doc.setFillColor(...RED); doc.rect(15, 6.5, 14, 1.2, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(127, 43, 52);
      doc.text(String(eyebrow).toUpperCase(), 15, 12);
      doc.setFontSize(18); doc.setTextColor(...INK); doc.text(title, 15, 20);
      doc.setFont('helvetica', 'normal');
      return 30;
    };
    const heading = (text, y) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(text, 15, y);
      doc.setFillColor(...GOLD); doc.rect(15, y + 2, 12, 0.9, 'F');
      doc.setFont('helvetica', 'normal');
      return y + 8;
    };
    const paragraph = (text, y, width = 180, size = 9.5) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(55, 65, 81);
      const lines = doc.splitTextToSize(String(text || ''), width);
      lines.forEach(line => { if (y > 272) { doc.addPage(); y = header(`${typeLabel} (continued)`, 'Continued', false); doc.setFontSize(size); doc.setTextColor(55, 65, 81); } doc.text(line, 15, y); y += size * 0.48; });
      return y + 3;
    };
    const callout = (y, colour, title, body) => {
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(body, 168);
      const h = 11 + lines.length * 4.3;
      if (y + h > 274) { doc.addPage(); y = header(`${typeLabel} (continued)`, 'Continued', false); }
      doc.setFillColor(...tint(colour, 0.9)); doc.roundedRect(15, y, 180, h, 2, 2, 'F');
      doc.setFillColor(...colour); doc.rect(15, y, 1.6, h, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...INK); doc.text(title.toUpperCase(), 21, y + 6.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(55, 65, 81); doc.text(lines, 21, y + 12);
      return y + h + 4;
    };
    const table = (y, head, body, columnStyles, extra = {}) => {
      doc.autoTable({ startY: y, head: head ? [head] : undefined, body, theme: head ? 'grid' : 'plain', headStyles: { fillColor: INK, fontSize: 8 },
        styles: { fontSize: 8.5, cellPadding: 2.6, overflow: 'linebreak', valign: 'middle' }, alternateRowStyles: head ? undefined : { fillColor: [246, 248, 250] },
        columnStyles, margin: { left: 15, right: 15, bottom: 24 }, ...extra });
      return doc.lastAutoTable.finalY + 8;
    };
    const dot = (key, x, y, r = 2.4) => { doc.setFillColor(...(LIGHT[key] || LIGHT.ni)); doc.circle(x, y, r, 'F'); };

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

    // --- Cover --------------------------------------------------------------
    doc.setFillColor(...INK); doc.rect(0, 0, 210, 297, 'F');
    doc.setFillColor(...RED); doc.rect(0, 0, 6, 297, 'F');
    doc.setFillColor(...GOLD); doc.rect(18, 82, 28, 2, 'F');
    doc.setFillColor(255, 255, 255); doc.rect(18, 18, 38, 38, 'F');
    doc.addImage(brand.logoData, 'PNG', 20, 20, 34, 34);
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('POOL BROS  /  SITE SURVEY', 65, 40);
    doc.setFontSize(31); doc.text('SITE SURVEY', 18, 107);
    doc.setFontSize(14); doc.setFont('helvetica', 'normal'); doc.text(typeLabel, 18, 120);
    doc.setFillColor(255, 255, 255); doc.rect(18, 145, 174, 86, 'F');
    doc.setTextColor(127, 43, 52); doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.text('PREPARED FOR', 27, 159);
    doc.setTextColor(...INK); doc.setFontSize(18); doc.text(doc.splitTextToSize(site, 104).slice(0, 2), 27, 170);
    doc.setFontSize(10); doc.setFont('helvetica', 'normal');
    [d.project.siteAddress && `Site: ${d.project.siteAddress}`, `Visit date: ${meta['visit-date'] ? formatDate(meta['visit-date']) : 'Not entered'}`, `Surveyed by: ${meta.inspector || 'Pool Bros'}`, `Survey reference: ${ref}`]
      .filter(Boolean).forEach((line, i) => doc.text(doc.splitTextToSize(line, 104)[0], 27, 188 + i * 8.5));
    doc.setFillColor(...tint(TEAL, 0.85)); doc.roundedRect(140, 160, 44, 56, 3, 3, 'F');
    doc.setTextColor(...TEAL); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.text('YOUR POOL', 162, 168, { align: 'center' });
    doc.setTextColor(...INK); doc.setFontSize(14);
    doc.text(calc.area ? `${fmt(calc.area)} m²` : '—', 162, 180, { align: 'center' });
    doc.text(calc.litres ? `${Math.round(calc.litres / 1000).toLocaleString('en-GB')}k litres` : '—', 162, 197, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(75, 85, 101);
    doc.text('surface area', 162, 185, { align: 'center' }); doc.text('of water', 162, 202, { align: 'center' });
    doc.setTextColor(221, 229, 237); doc.setFontSize(9);
    doc.text('FIRST SITE VISIT  |  MEASUREMENTS AND FIGURES ARE CONFIRMED AT DESIGN STAGE', 18, 272);

    // --- Your project ------------------------------------------------------
    doc.addPage();
    let y = header('Your project', 'Section 1 · Overview');
    y = heading('Summary', y);
    y = paragraph(d.scope.clientSummary.trim() || S.draftSummary(record), y);
    y = heading('Project details', y + 2);
    const details = [['Project', typeLabel], ['Setting', S.label(S.SETTINGS, d.project.setting)], ['Site address', d.project.siteAddress],
      ['Contact on the day', [d.project.onSiteContact, d.project.contactPhone].filter(Boolean).join(' · ')], ['Decision makers', d.project.decisionMakers], ['Timescale', d.project.timescale]].filter(row => row[1]);
    y = table(y - 3, null, details, { 0: { cellWidth: 48, fontStyle: 'bold', textColor: INK }, 1: { cellWidth: 132 } });
    y = heading('What you asked for', y);
    if (d.brief.goals.length) {
      let x = 15;
      doc.setFontSize(8.5);
      d.brief.goals.forEach(key => {
        const text = S.label(S.GOALS, key), w = doc.getTextWidth(text) + 8;
        if (x + w > 195) { x = 15; y += 8; }
        doc.setFillColor(...tint(TEAL, 0.88)); doc.roundedRect(x, y - 4.5, w, 6.5, 3, 3, 'F');
        doc.setTextColor(...TEAL); doc.text(text, x + 4, y);
        x += w + 3;
      });
      y += 9;
    }
    const brief = [d.brief.usage && `Used: ${S.label(S.USAGE, d.brief.usage).toLowerCase()}.`, d.brief.users && `Who swims: ${d.brief.users}.`, d.brief.notes].filter(Boolean).join(' ');
    if (brief) y = paragraph(brief, y);
    // At a glance
    if (y + 40 < 268) {
      y = heading('At a glance', y + 4);
      const condition = S.conditionSummary(d);
      [[calc.area ? `${fmt(calc.area)} m²` : '—', 'Surface area', TEAL], [calc.litres ? `${Math.round(calc.litres / 1000).toLocaleString('en-GB')}k litres` : '—', 'Water in the pool', TEAL],
        [String(S.scopeLines(d).length), 'Works recommended', INK], [String(condition.counts.poor + condition.counts.failed), 'Parts needing attention', condition.counts.poor + condition.counts.failed ? LIGHT.red : LIGHT.green]]
        .forEach(([value, text, colour], i) => {
          const x = 15 + i * 46;
          doc.setFillColor(...tint(colour, 0.9)); doc.roundedRect(x, y, 42, 22, 2, 2, 'F');
          doc.setFillColor(...colour); doc.rect(x, y, 42, 1.6, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...INK); doc.text(value, x + 4, y + 11.5);
          doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(65, 73, 89); doc.text(text, x + 4, y + 17.5);
        });
      y += 30;
    }

    // --- Your pool ---------------------------------------------------------------
    doc.addPage();
    y = header(isBuild ? 'Your proposed pool' : 'Your pool', 'Section 2 · Measurements');
    doc.setFillColor(248, 250, 252); doc.roundedRect(15, y, 180, 84, 3, 3, 'F');
    drawPlan(18, y + 4, 108, 70);
    drawProfile(124, y + 12, 68, 46);
    doc.setFontSize(7.5); doc.setTextColor(95, 105, 120);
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
    const top = y;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...INK); doc.text('Measured on site', 15, y); doc.text('Worked out from the measurements', 108, y);
    doc.autoTable({ startY: y + 3, body: dimRows.length ? dimRows : [['Measurements', 'Not yet recorded']], theme: 'plain', styles: { fontSize: 8.5, cellPadding: 2.2 }, alternateRowStyles: { fillColor: [246, 248, 250] },
      columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold', textColor: INK }, 1: { cellWidth: 50 } }, margin: { left: 15, right: 107, bottom: 24 } });
    const leftEnd = doc.lastAutoTable.finalY;
    doc.setPage(doc.getNumberOfPages());
    doc.autoTable({ startY: top + 3, body: figureRows, theme: 'plain', styles: { fontSize: 8.5, cellPadding: 2.2 }, alternateRowStyles: { fillColor: [240, 248, 250] },
      columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold', textColor: INK }, 1: { cellWidth: 47 } }, margin: { left: 108, right: 15, bottom: 24 } });
    y = Math.max(leftEnd, doc.lastAutoTable.finalY) + 8;
    if (d.pool.notes) y = paragraph(d.pool.notes, y);
    callout(Math.min(y, 250), TEAL, 'About these figures', 'Measurements were taken on the first visit. Volumes and sizes are worked out from them for quoting and are confirmed at design stage. Equipment sizes are checked against the manufacturer data when we specify it.');

    // --- Condition and equipment ------------------------------------------------
    if (isRefurb || d.equipment.length || d.plant.location) {
      doc.addPage();
      y = header(isRefurb ? 'Condition of your pool' : 'Plant room', `Section 3 · ${isRefurb ? 'Condition' : 'Equipment'}`);
      if (isRefurb) {
        doc.setFontSize(8.5);
        [['green', 'Good'], ['amber', 'Fair: wear showing, plan for it'], ['red', 'Poor or failed: needs attention']].forEach(([k, t], i) => { dot(k, 17 + i * 62, y - 1.2, 1.8); doc.setTextColor(40, 52, 72); doc.text(t, 21 + i * 62, y); });
        y += 5;
        const rows = S.CONDITION_ITEMS.map(([key, text]) => { const c = d.condition[key] || {}; return [S.lightFor(c.rating), text, S.label(S.RATINGS, c.rating, 'Not inspected'), c.note || '']; })
          .filter(row => row[2] !== 'Not inspected' || row[3]);
        if (rows.length) y = table(y, ['', 'Part of the pool', 'Condition', 'What we found'], rows, { 0: { cellWidth: 10 }, 1: { cellWidth: 50, fontStyle: 'bold' }, 2: { cellWidth: 28 }, 3: { cellWidth: 92 } }, {
          rowPageBreak: 'avoid',
          didParseCell: data => { if (data.section === 'body' && data.column.index === 0) data.cell.text = ['']; },
          didDrawCell: data => { if (data.section === 'body' && data.column.index === 0) dot(data.row.raw[0], data.cell.x + 5, data.cell.y + data.cell.height / 2); }
        });
        else y = paragraph('No condition checks were recorded on this visit.', y);
      }
      if (d.equipment.length) {
        if (y + 30 > 270) { doc.addPage(); y = header('Equipment (continued)', 'Continued', false); }
        y = heading('Equipment', y);
        y = table(y - 3, ['', 'Equipment', 'Make and model', 'Size', 'Age', 'Our view'], d.equipment.map(row => [S.lightFor(row.condition), row.type, [row.make, row.model].filter(Boolean).join(' ') || '—', row.rating || '—', row.age ? `${row.age} yrs` : '—',
          [({ keep: 'Keep', review: 'Service or review', replace: 'Replace' })[row.keep], row.note].filter(Boolean).join('. ') || '—']),
          { 0: { cellWidth: 10 }, 1: { cellWidth: 30, fontStyle: 'bold' }, 2: { cellWidth: 40 }, 3: { cellWidth: 22 }, 4: { cellWidth: 16 }, 5: { cellWidth: 62 } }, {
            rowPageBreak: 'avoid',
            didParseCell: data => { if (data.section === 'body' && data.column.index === 0) data.cell.text = ['']; },
            didDrawCell: data => { if (data.section === 'body' && data.column.index === 0) dot(data.row.raw[0], data.cell.x + 5, data.cell.y + data.cell.height / 2); }
          });
      }
      const plant = [['Plant room', d.plant.location], ['Distance from the pool', S.toMetres(d.plant.distance, d.units) ? len(S.toMetres(d.plant.distance, d.units), 1) : ''], ['Main pipe size', d.plant.pipeSize], ['Notes', d.plant.notes]].filter(r => r[1]);
      if (plant.length) { if (y + 25 > 270) { doc.addPage(); y = header('Plant room (continued)', 'Continued', false); } y = heading('Plant room', y); y = table(y - 3, null, plant, { 0: { cellWidth: 48, fontStyle: 'bold', textColor: INK }, 1: { cellWidth: 132 } }); }
    }

    // --- Site and access ---------------------------------------------------------
    doc.addPage();
    y = header('Site and access', 'Section 4 · Your garden');
    const yn = v => ({ yes: 'Yes', no: 'No', unknown: 'Not known' })[v] || '';
    const m = v => { const n = S.toMetres(v, d.units); return n ? len(n, 2) : ''; };
    const siteRows = [['Narrowest access', m(d.site.accessWidth) + (calc.machine ? ` · ${calc.machine.label}` : '')], ['Gate width', m(d.site.gateWidth)], ['Road to pool', m(d.site.routeLength)],
      ['Ground', d.site.ground], ['Garden slope', d.site.slope], ['Skip and spoil', d.site.spoil], ['Parking and deliveries', d.site.parking],
      ['Drain for emptying', ({ foul: 'Foul drain', surface: 'Surface water drain', soakaway: 'Soakaway', none: 'None found', unknown: 'Not known' })[d.site.drainage] || ''],
      ['High water table', yn(d.site.waterTable)], ['Trees within 5 m', yn(d.site.trees)], ['Overhead obstructions', yn(d.site.overhead)], ['Buried services', yn(d.site.buriedServices)],
      ['Electricity', ({ single: 'Single phase', three: 'Three phase', unknown: 'Not known' })[d.site.supply] || ''], ['Spare consumer unit way', yn(d.site.spareWay)], ['Supply to plant', m(d.site.supplyDistance)],
      ['Water supply', d.site.water], ['Gas', yn(d.site.gas)], ['Listed building', yn(d.site.listed)], ['Conservation area', yn(d.site.conservation)], ['Within 2 m of a boundary', yn(d.site.boundary)],
      ['Neighbours and hours', d.site.neighbours], ['Notes', d.site.notes]].filter(r => r[1]);
    y = siteRows.length ? table(y, null, siteRows, { 0: { cellWidth: 52, fontStyle: 'bold', textColor: INK }, 1: { cellWidth: 128 } }) : paragraph('No site and access details were recorded.', y);
    const flags = S.flags(d);
    if (flags.length) {
      y = heading('What we will allow for', y);
      flags.forEach(([light, text]) => { y = callout(y, LIGHT[light], light === 'red' ? 'Important' : 'Allow for', text); });
    }

    // --- Recommended works and next steps --------------------------------------------
    doc.addPage();
    y = header('Recommended works and next steps', 'Section 5 · The plan');
    const lines = S.scopeLines(d);
    if (lines.length) {
      y = table(y, ['', 'Recommended work', 'Detail'], lines.map((line, i) => [String(i + 1), line.title, line.description || '']), { 0: { cellWidth: 10, halign: 'center', fontStyle: 'bold', textColor: RED }, 1: { cellWidth: 70, fontStyle: 'bold' }, 2: { cellWidth: 100 } }, { rowPageBreak: 'avoid' });
    } else y = paragraph('The works will be agreed with you before we quote.', y);
    y = heading('Next steps', y);
    const steps = d.scope.nextSteps.map(key => S.label(S.NEXT_STEPS, key));
    if (d.scope.quoteBy) steps.push(`We aim to send your quotation by ${formatDate(d.scope.quoteBy)}`);
    if (!steps.length) steps.push('We will be in touch with your quotation.');
    steps.forEach((text, i) => {
      if (y > 268) { doc.addPage(); y = header('Next steps (continued)', 'Continued', false); }
      doc.setFillColor(...RED); doc.circle(18.5, y - 1.3, 2.6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(255, 255, 255); doc.text(String(i + 1), 18.5, y - 0.2, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(doc.splitTextToSize(text, 165), 24, y);
      y += 8;
    });

    // --- Photographs and sketches -----------------------------------------------
    const groups = S.photoGroups({ domestic: d }).map(g => ({ ...g, photos: g.photos.filter(reportStudio.inReport) })).filter(g => g.photos.length);
    if (groups.length) {
      doc.addPage();
      y = header('Photographs and sketches', 'Section 6 · On the day');
      let figure = 0;
      groups.forEach(group => {
        if (y + 20 > 270) { doc.addPage(); y = header('Photographs (continued)', 'Continued', false); }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(group.title, 15, y); y += 7;
        group.photos.forEach(photo => {
          figure++;
          const props = doc.getImageProperties(photo.image);
          const box = reportStudio.reportBox(photo, props.width, props.height);
          doc.setFontSize(8);
          const caption = doc.splitTextToSize(`Photo ${figure}. ${photo.caption || group.title}`, 180);
          if (y + box.height + caption.length * 4 + 8 > 274) { doc.addPage(); y = header('Photographs (continued)', 'Continued', false); }
          doc.addImage(photo.image, undefined, 15, y, box.width, box.height);
          doc.setDrawColor(210, 218, 228); doc.setLineWidth(0.3); doc.rect(15, y, box.width, box.height);
          y += box.height + 5;
          doc.setFont('helvetica', 'normal'); doc.setTextColor(78, 88, 103); doc.text(caption, 15, y);
          y += caption.length * 4 + 6;
        });
      });
    }

    // --- About this survey -----------------------------------------------------
    doc.addPage();
    y = header('About this survey', 'Section 7 · Notes');
    [['A first visit', 'This report records what we measured, saw and discussed on the day. It is the starting point for your quotation and design, not a structural, electrical or drainage survey.'],
      ['Measurements and figures', `Lengths were measured on site${d.units === 'ft' ? ' in feet and converted to metres' : ''}. Area, volume and equipment figures are worked out from them and confirmed at design stage. Assumptions: ${calc.turnover} hour turnover, filter rate ${calc.filterRate} m³/h per m², heating from ${d.targets.fillTemp}°C to ${d.targets.waterTemp}°C with no heat losses.`],
      ['What is not covered', 'Hidden structure, buried pipework, ground conditions below the surface and the electrical installation are not inspected. Where we recommend a leak test, engineer, electrician or services survey, the result may change the works.'],
      ['Electrical and gas work', 'Electrical connections are made by a qualified electrician and gas work by a Gas Safe registered engineer.']]
      .forEach(([title, body]) => {
        doc.setFillColor(...GOLD); doc.rect(15, y - 3, 3, 11, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(title, 23, y);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(71, 82, 95);
        const t = doc.splitTextToSize(body, 168); doc.text(t, 23, y + 7); y += 15 + t.length * 4.4;
      });

    // --- Contents (on the project page) and footers ---------------------------
    const pages = doc.getNumberOfPages();
    for (let page = 2; page <= pages; page++) {
      doc.setPage(page);
      doc.setDrawColor(212, 220, 230); doc.line(15, 283, 195, 283);
      doc.addImage(brand.logoData, 'PNG', 15, 284, 8, 8);
      doc.setFontSize(8); doc.setTextColor(95, 105, 120);
      doc.text(doc.splitTextToSize(`POOL BROS  |  SITE SURVEY  |  ${site}  |  ${ref}`, 150)[0], 27, 289);
      doc.text(`${page} / ${pages}`, 195, 289, { align: 'right' });
    }
    return { doc, fileName: `PoolBros_Site_Survey_${site.replace(/[^a-z0-9-]+/gi, '-')}.pdf`, contents };
  }

  return { build };
});
