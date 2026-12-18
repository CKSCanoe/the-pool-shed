/* Pool Shed Excel reader (from v1.173): reads a .xlsx file in the browser, nothing uploaded anywhere.
   An .xlsx file is a zip of XML parts. This finds the parts in the zip, unpacks them with the browser's own
   DecompressionStream (deflate-raw) and reads the shared strings and each sheet's cells: the value Excel last saved
   and, where there is one, the formula text. Dates and styles are not needed for price lists, so they are not read.
   PoolShedXlsx.read(arrayBuffer) → Promise<{ sheets: [{ name, cells: { A1: { v, f } }, maxRow, maxCol }] }> */
(function (global) {
  'use strict';

  function u16(b, i) { return b[i] | (b[i + 1] << 8); }
  function u32(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0; }
  var utf8 = new TextDecoder('utf-8');

  // The zip's central directory lists every part with its size and where its local header is.
  function entries(bytes) {
    var end = -1;
    for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) { if (u32(bytes, i) === 0x06054b50) { end = i; break; } }
    if (end < 0) throw new Error('This is not an Excel (.xlsx) file.');
    var count = u16(bytes, end + 10), at = u32(bytes, end + 16), out = {};
    for (var n = 0; n < count; n++) {
      if (u32(bytes, at) !== 0x02014b50) throw new Error('The Excel file is damaged.');
      var method = u16(bytes, at + 10), size = u32(bytes, at + 20), nameLen = u16(bytes, at + 28), extraLen = u16(bytes, at + 30), commentLen = u16(bytes, at + 32), local = u32(bytes, at + 42);
      var name = utf8.decode(bytes.subarray(at + 46, at + 46 + nameLen));
      var start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
      out[name] = { method: method, data: bytes.subarray(start, start + size) };
      at += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  }

  function inflate(entry) {
    if (entry.method === 0) return Promise.resolve(entry.data);
    if (entry.method !== 8) return Promise.reject(new Error('This Excel file uses packing Pool Shed cannot read. Save it again from Excel.'));
    if (typeof DecompressionStream !== 'function') return Promise.reject(new Error('This browser cannot open Excel files. Use Chrome, Edge or Safari 16.4 or later.'));
    var stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  function text(parts, name) {
    var e = parts[name];
    return e ? inflate(e).then(function (b) { return utf8.decode(b); }) : Promise.resolve('');
  }

  function decode(s) {
    return String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, function (m, k) {
      k = k.toLowerCase();
      if (k === 'amp') return '&'; if (k === 'lt') return '<'; if (k === 'gt') return '>'; if (k === 'quot') return '"'; if (k === 'apos') return "'";
      return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
    });
  }
  // All the <t> runs in a string item, joined (rich text is split into runs).
  function runs(xml) { var out = '', re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, m; while ((m = re.exec(xml))) out += decode(m[1]); return out; }

  function colNumber(letters) { var n = 0; for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64); return n; }

  function readSheet(xml, shared) {
    var cells = {}, maxRow = 0, maxCol = 0, re = /<c\s([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g, m;
    while ((m = re.exec(xml))) {
      var attrs = m[1], body = m[3] || '', ref = (attrs.match(/\br="([A-Z]+)(\d+)"/) || []);
      if (!ref[1]) continue;
      var type = (attrs.match(/\bt="([^"]+)"/) || [])[1] || '', v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1], f = (body.match(/<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/) || [])[1];
      var value = null;
      if (type === 's' && v != null) value = shared[Number(v)] == null ? '' : shared[Number(v)];
      else if (type === 'inlineStr') value = runs(body);
      else if (type === 'str' || type === 'e') value = v == null ? '' : decode(v);
      else if (type === 'b') value = v === '1';
      else if (v != null) { var n = Number(v); value = isFinite(n) ? n : decode(v); }
      if (value === null && f == null) continue;
      var row = Number(ref[2]), col = colNumber(ref[1]);
      cells[ref[1] + ref[2]] = f != null ? { v: value, f: decode(f) } : { v: value };
      if (row > maxRow) maxRow = row; if (col > maxCol) maxCol = col;
    }
    return { cells: cells, maxRow: maxRow, maxCol: maxCol };
  }

  function read(buffer) {
    return Promise.resolve().then(function () {
      var bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer), parts = entries(bytes);
      if (!parts['xl/workbook.xml']) throw new Error('This is not an Excel (.xlsx) file.');
      return Promise.all([text(parts, 'xl/workbook.xml'), text(parts, 'xl/_rels/workbook.xml.rels'), text(parts, 'xl/sharedStrings.xml')]).then(function (r) {
        var wb = r[0], rels = {}, shared = [], m, re;
        re = /<Relationship\s[^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"/g; while ((m = re.exec(r[1]))) rels[m[1]] = m[2];
        re = /<Relationship\s[^>]*?Target="([^"]+)"[^>]*?Id="([^"]+)"/g; while ((m = re.exec(r[1]))) if (!rels[m[2]]) rels[m[2]] = m[1];
        re = /<si>([\s\S]*?)<\/si>/g; while ((m = re.exec(r[2]))) shared.push(runs(m[1]));
        var list = []; re = /<sheet\s([^>]*?)\/?>/g;
        while ((m = re.exec(wb))) {
          var name = decode((m[1].match(/\bname="([^"]*)"/) || [])[1] || ''), id = (m[1].match(/\br:id="([^"]+)"/) || [])[1], target = rels[id] || '';
          target = target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
          list.push({ name: name, path: target });
        }
        return Promise.all(list.map(function (s) { return text(parts, s.path).then(function (xml) { var sh = readSheet(xml, shared); sh.name = s.name; return sh; }); }));
      }).then(function (sheets) { return { sheets: sheets }; });
    });
  }

  // Helpers for code that reads the sheets.
  function letters(n) { var s = ''; while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
  function cell(sheet, col, row) { var c = sheet && sheet.cells[(typeof col === 'number' ? letters(col) : col) + row]; return c ? c.v : null; }
  function formula(sheet, col, row) { var c = sheet && sheet.cells[(typeof col === 'number' ? letters(col) : col) + row]; return c && c.f ? c.f : ''; }

  global.PoolShedXlsx = { read: read, cell: cell, formula: formula, letters: letters, colNumber: colNumber };
})(typeof globalThis !== 'undefined' ? globalThis : window);
