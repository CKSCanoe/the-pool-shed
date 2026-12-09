/* Pool Shed v1.144 — one look for every Pool Bros report (commercial audit and domestic site survey).
   Based on the Pool Bros agreement style: the Pool Bros logo and a blue client line at the top of every page, a blue rule,
   numbered section titles ("01 | Title"), steel-blue table headings with light striped rows, key figures in large blue
   type, signature tables, and "Pool Bros © year · Page X of Y" at the foot of each page.
   Usage: const kit = PoolReportKit.create(doc, { title, client, site, ref, date, logo }); */
(function (root) {
  'use strict';
  const BLUE = [62, 125, 178], BLUE_TEXT = [36, 126, 174], INK = [33, 37, 41], MUTED = [96, 104, 113], ZEBRA = [243, 245, 247], LINE = [222, 227, 232];
  const LIGHTS = { green: [33, 133, 97], amber: [181, 116, 17], red: [196, 39, 48], none: [129, 140, 154], na: [129, 140, 154] };
  const LOGO_URL = '/commercial-audits/assets/pool-bros-logo.png', LOGO_RATIO = 584 / 960;
  let logoCache = null;
  function loadLogo(fetchImpl) {
    if (logoCache) return Promise.resolve(logoCache);
    const get = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!get) return Promise.resolve(null);
    return get(LOGO_URL).then(r => (r.ok ? r.blob() : null)).then(blob => blob && new Promise(resolve => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => resolve(null); reader.readAsDataURL(blob);
    })).then(data => (logoCache = data || null)).catch(() => null);
  }

  function create(doc, o) {
    const opts = Object.assign({ title: 'Report', client: '', site: '', ref: '', date: '', logo: null, year: new Date().getFullYear(), fallbackLogo: null }, o || {});
    const caps = s => String(s || '').toUpperCase();
    const clientLine = () => [opts.client, opts.site].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).map(caps).join('  |  ');
    const logo = (x, y, w) => {
      if (opts.logo) { try { doc.addImage(opts.logo, 'PNG', x, y, w, w * LOGO_RATIO, 'pb-wordmark'); return; } catch (_) {} }
      if (opts.fallbackLogo) { try { doc.addImage(opts.fallbackLogo, 'PNG', x, y, w * LOGO_RATIO, w * LOGO_RATIO); } catch (_) {} }
    };
    const fit = (text, width) => doc.splitTextToSize(String(text || ''), width)[0] || '';

    // Page 1: the full header (as on the Pool Bros agreement).
    function firstHeader() {
      logo(15, 11, 44);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.setTextColor(...INK);
      doc.text(fit(opts.title, 128), 66, 22);
      doc.setFontSize(9.5); doc.setTextColor(...BLUE_TEXT);
      doc.text(fit(clientLine(), 128), 66, 29.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTED);
      doc.text(fit(['Pool Bros Limited', opts.ref, opts.date].filter(Boolean).join('  |  '), 128), 66, 36);
      doc.setDrawColor(...BLUE); doc.setLineWidth(0.7); doc.line(15, 44, 195, 44);
      return 56;
    }
    // Every other page: a slim header in the top margin.
    function header() {
      logo(15, 3.2, 16);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...INK);
      doc.text(fit(opts.title, 100), 35, 7.4);
      doc.setFontSize(7); doc.setTextColor(...BLUE_TEXT);
      doc.text(fit(clientLine(), 100), 35, 11.2);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(...MUTED);
      doc.text(fit([opts.ref, opts.date].filter(Boolean).join('  |  '), 58), 195, 7.4, { align: 'right' });
      doc.setDrawColor(...BLUE); doc.setLineWidth(0.5); doc.line(15, 14.2, 195, 14.2);
    }
    function footer(page, count) {
      doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(15, 285, 195, 285);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...INK);
      doc.text(`Pool Bros © ${opts.year}`, 15, 290);
      doc.text(`Page ${page} of ${count}`, 195, 290, { align: 'right' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
      doc.text(fit([opts.title, opts.site].filter(Boolean).join('  ·  '), 110), 105, 290, { align: 'center' });
    }
    // Draw the headers and footers on every page once the document is finished.
    function finish(skipHeaderPages) {
      const count = doc.getNumberOfPages(), skip = new Set(skipHeaderPages || [1]);
      for (let p = 1; p <= count; p++) {
        doc.setPage(p);
        if (!skip.has(p)) header();
        footer(p, count);
      }
    }
    // "01 | Title" section heading.
    function title(text, y, number) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(...INK);
      const full = number ? `${String(number).padStart(2, '0')}  |  ${text}` : text;
      const lines = doc.splitTextToSize(full, 180).slice(0, 2);
      doc.text(lines, 15, y);
      doc.setFont('helvetica', 'normal');
      return y + 6 + lines.length * 8;
    }
    function subheading(text, y) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...INK);
      doc.text(String(text), 15, y);
      doc.setFont('helvetica', 'normal');
      return y + 7;
    }
    function paragraph(text, y, width = 180, size = 10) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(...INK);
      const lines = doc.splitTextToSize(String(text || ''), width);
      let yy = y;
      lines.forEach(line => { if (yy > 276) { doc.addPage(); yy = 24; } doc.text(line, 15, yy); yy += size * 0.46; });
      return yy + 3;
    }
    function ensure(y, needed) { if (y + needed > 278) { doc.addPage(); return 24; } return y; }
    // Table look: blue heading, striped rows, no grid. Pass through autoTable options.
    function table(options) {
      const base = {
        theme: 'striped', margin: { left: 15, right: 15, top: 22, bottom: 20 },
        headStyles: { fillColor: BLUE, textColor: 255, fontStyle: 'bold', fontSize: 9, cellPadding: { top: 2.6, bottom: 2.6, left: 3.5, right: 3.5 } },
        bodyStyles: { textColor: INK, fontSize: 9, cellPadding: { top: 2.6, bottom: 2.6, left: 3.5, right: 3.5 }, lineWidth: 0, valign: 'top' },
        alternateRowStyles: { fillColor: ZEBRA }, styles: { overflow: 'linebreak', lineWidth: 0 }
      };
      const merged = Object.assign({}, base, options, {
        margin: Object.assign({}, base.margin, options.margin || {}),
        headStyles: Object.assign({}, base.headStyles, options.headStyles || {}),
        bodyStyles: Object.assign({}, base.bodyStyles, options.bodyStyles || {}),
        styles: Object.assign({}, base.styles, options.styles || {})
      });
      doc.autoTable(merged);
      return doc.lastAutoTable.finalY;
    }
    // Two-column "label | detail" table.
    function info(rows, y, heads) {
      return table({ startY: y, head: [heads || ['Report information', 'Details']], body: rows.filter(r => r && r[1] != null && r[1] !== ''), columnStyles: { 0: { cellWidth: 62, textColor: MUTED }, 1: { cellWidth: 118 } } }) + 6;
    }
    // Key figures in large blue type on a light panel (two to four across).
    function figures(items, y) {
      const n = Math.max(1, items.length), w = 180 / n;
      doc.setFillColor(...ZEBRA); doc.rect(15, y, 180, 30, 'F');
      items.forEach((it, i) => {
        const x = 15 + i * w + 5;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED); doc.text(fit(it.label, w - 8), x, y + 7);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(n > 3 ? 19 : 23); doc.setTextColor(...(it.colour || BLUE_TEXT)); doc.text(fit(it.value, w - 8), x, y + 19);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED); if (it.note) doc.text(fit(it.note, w - 8), x, y + 26);
      });
      return y + 37;
    }
    // A coloured note with a left bar.
    function callout(y, heading, body, colour) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(String(body || ''), 168), h = 11 + lines.length * 4.6;
      y = ensure(y, h + 4);
      const c = colour || BLUE;
      doc.setFillColor(...c.map(v => Math.round(v + (255 - v) * 0.9))); doc.rect(15, y, 180, h, 'F');
      doc.setFillColor(...c); doc.rect(15, y, 1.6, h, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...c); doc.text(caps(heading), 21, y + 6.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(lines, 21, y + 12);
      return y + h + 5;
    }
    // Signature table: [{ heading, name, role, date, signature (image data), note }] side by side.
    function signatures(y, people) {
      y = ensure(y, 70);
      const w = 180 / people.length;
      people.forEach((p, i) => {
        const x = 15 + i * w;
        doc.setFillColor(...BLUE); doc.rect(x, y, w - (i < people.length - 1 ? 2 : 0), 9, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(255); doc.text(fit(p.heading, w - 8), x + 3.5, y + 6);
        const rows = [['Name', p.name], ['Position', p.role], ['Signature', ''], ['Date', p.date]];
        let ry = y + 9;
        rows.forEach(([label, value], r) => {
          const h = label === 'Signature' ? 24 : 9;
          if (r % 2 === 0) { doc.setFillColor(...ZEBRA); doc.rect(x, ry, w - (i < people.length - 1 ? 2 : 0), h, 'F'); }
          doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTED); doc.text(`${label}:`, x + 3.5, ry + 6);
          doc.setTextColor(...INK);
          if (label === 'Signature') {
            if (p.signature) { try { doc.addImage(p.signature, undefined, x + 24, ry + 2, 54, 18); } catch (_) {} }
            else { doc.setTextColor(...MUTED); doc.text(p.note || 'Not signed', x + 24, ry + 13); }
          } else doc.text(fit(value || '—', w - 30), x + 24, ry + 6);
          ry += h;
        });
      });
      return y + 9 + 9 * 3 + 24 + 6;
    }
    function light(key, x, y, r = 2.2) { doc.setFillColor(...(LIGHTS[key] || LIGHTS.none)); doc.circle(x, y, r, 'F'); }
    return { BLUE, BLUE_TEXT, INK, MUTED, ZEBRA, LINE, LIGHTS, firstHeader, header, footer, finish, title, subheading, paragraph, ensure, table, info, figures, callout, signatures, light, logo };
  }
  root.PoolReportKit = { create, loadLogo, BLUE, BLUE_TEXT, INK, LIGHTS, LOGO_URL };
})(typeof window !== 'undefined' ? window : globalThis);
