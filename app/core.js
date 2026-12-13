/* CSV Cleaner Online core: pure functions, no DOM, no network. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function decodeBytes(bytes) {
    // bytes: Uint8Array. Returns {text, encoding}
    var b = bytes;
    if (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF)
      return { text: new TextDecoder("utf-8").decode(b.subarray(3)), encoding: "utf-8 (BOM)" };
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE)
      return { text: new TextDecoder("utf-16le").decode(b.subarray(2)), encoding: "utf-16le" };
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF)
      return { text: new TextDecoder("utf-16be").decode(b.subarray(2)), encoding: "utf-16be" };
    try {
      return { text: new TextDecoder("utf-8", { fatal: true }).decode(b), encoding: "utf-8" };
    } catch (e) {
      return { text: new TextDecoder("windows-1252").decode(b), encoding: "windows-1252" };
    }
  }

  function detectDelimiter(text) {
    var sample = text.slice(0, 20000).split(/\r\n|\n|\r/).slice(0, 20);
    var best = ",", bestScore = -1;
    [",", "\t", ";", "|"].forEach(function (d) {
      var counts = sample.filter(function (l) { return l.length; }).map(function (l) {
        return parseLine(l, d).length;
      });
      if (!counts.length) return;
      var first = counts[0];
      var consistent = counts.filter(function (c) { return c === first; }).length / counts.length;
      var score = first > 1 ? consistent * 100 + first : 0;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }

  function parseLine(line, d) {
    return parseCSV(line, d)[0] || [""];
  }

  function parseCSV(text, delim) {
    var rows = [], row = [], field = "", inQ = false, i = 0, n = text.length, c;
    delim = delim || ",";
    while (i < n) {
      c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"' && field === "") { inQ = true; i++; continue; }
      if (c === delim) { row.push(field); field = ""; i++; continue; }
      if (c === "\r" || c === "\n") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = ""; i++; continue;
      }
      field += c; i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function normalise(rows) {
    // returns {headers, rows} with equal-width rows; blank header names get Column N
    if (!rows.length) return { headers: [], rows: [] };
    var width = 0;
    rows.forEach(function (r) { if (r.length > width) width = r.length; });
    var headers = rows[0].slice();
    while (headers.length < width) headers.push("");
    var seen = {};
    headers = headers.map(function (h, i) {
      h = String(h).trim() || "Column " + (i + 1);
      var base = h, k = 2;
      while (seen[h]) h = base + "_" + k++;
      seen[h] = 1;
      return h;
    });
    var body = rows.slice(1).map(function (r) {
      var x = r.slice();
      while (x.length < width) x.push("");
      return x;
    });
    return { headers: headers, rows: body };
  }

  function readTable(bytes) {
    var dec = decodeBytes(bytes);
    var delim = detectDelimiter(dec.text);
    var t = normalise(parseCSV(dec.text, delim));
    t.delimiter = delim; t.encoding = dec.encoding;
    return t;
  }

  function sheetToTable(XLSX, ws) {
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", blankrows: false });
    var t = normalise(rows.map(function (r) { return r.map(function (v) { return v == null ? "" : String(v); }); }));
    t.delimiter = ","; t.encoding = "Excel";
    return t;
  }
  function readWorkbook(XLSX, bytes) {
    var wb = XLSX.read(bytes, { type: "array", cellDates: false });
    return { workbook: wb, sheets: wb.SheetNames.slice() };
  }
  function toXLSX(XLSX, headers, rows, sheetName) {
    var ws = XLSX.utils.aoa_to_sheet([headers].concat(rows).map(function (r) { return r.map(function (v) { return v == null ? "" : String(v); }); }));
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, (sheetName || "Sheet1").replace(/[\\\/?*\[\]:]/g, "_").slice(0, 31) || "Sheet1");
    return new Uint8Array(XLSX.write(wb, { bookType: "xlsx", type: "array" }));
  }

  function csvField(v, d) {
    v = v == null ? "" : String(v);
    // guard against spreadsheet formula injection is NOT applied: data is returned unchanged
    if (v.indexOf(d) >= 0 || /["\r\n]/.test(v) || /^\s|\s$/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
    return v;
  }

  function toCSV(headers, rows, delim) {
    delim = delim || ",";
    var out = [headers.map(function (h) { return csvField(h, delim); }).join(delim)];
    rows.forEach(function (r) { out.push(r.map(function (v) { return csvField(v, delim); }).join(delim)); });
    return out.join("\r\n") + "\r\n";
  }

  function colIndex(headers, names) {
    return names.map(function (n) {
      var i = headers.indexOf(n);
      if (i < 0) throw new Error("Column not found: " + n);
      return i;
    });
  }

  function normKey(v, ic, is) {
    v = String(v == null ? "" : v);
    if (is) v = v.trim().replace(/\s+/g, " ");
    if (ic) v = v.toLowerCase();
    return v;
  }

  function rowKey(r, idxs, ic, is) {
    return JSON.stringify(idxs.map(function (i) { return normKey(r[i], ic, is); }));
  }

  /* ---------- FREE ---------- */
  function profile(t) {
    var n = t.rows.length;
    var cols = t.headers.map(function (h, ci) {
      var blanks = 0, set = {};
      t.rows.forEach(function (r) {
        var v = r[ci];
        if (String(v).trim() === "") blanks++;
        set[v] = 1;
      });
      return { name: h, blanks: blanks, unique: Object.keys(set).length };
    });
    var all = t.headers.map(function (_, i) { return i; });
    var seen = {}, dups = 0, ci = {}, cdups = 0;
    t.rows.forEach(function (r) {
      var k = rowKey(r, all, false, false);
      if (seen[k]) dups++; else seen[k] = 1;
      var k2 = rowKey(r, all, true, true);
      if (ci[k2]) cdups++; else ci[k2] = 1;
    });
    return { rows: n, cols: t.headers.length, columns: cols, duplicateRows: dups, duplicateRowsLoose: cdups };
  }

  function dedupe(t, o) {
    o = o || {};
    var idxs = o.keys && o.keys.length ? colIndex(t.headers, o.keys) : t.headers.map(function (_, i) { return i; });
    var keep = o.keep === "last" ? "last" : "first";
    var rows = t.rows, map = {}, order = [];
    rows.forEach(function (r, i) {
      var k = rowKey(r, idxs, o.ignoreCase, o.ignoreSpace);
      if (!(k in map)) { map[k] = i; order.push(k); }
      else if (keep === "last") map[k] = i;
    });
    var keepIdx = {};
    order.forEach(function (k) { keepIdx[map[k]] = 1; });
    var out = rows.filter(function (_, i) { return keepIdx[i]; });
    return { headers: t.headers.slice(), rows: out, removed: rows.length - out.length };
  }

  /* ---------- PRO ---------- */
  function merge(tables) {
    var headers = [], seen = {};
    tables.forEach(function (t) {
      t.headers.forEach(function (h) { if (!seen[h]) { seen[h] = 1; headers.push(h); } });
    });
    var rows = [];
    tables.forEach(function (t) {
      var map = t.headers.map(function (h) { return headers.indexOf(h); });
      t.rows.forEach(function (r) {
        var x = headers.map(function () { return ""; });
        r.forEach(function (v, i) { x[map[i]] = v; });
        rows.push(x);
      });
    });
    return { headers: headers, rows: rows };
  }

  function join(left, right, o) {
    var lk = colIndex(left.headers, o.leftKeys), rk = colIndex(right.headers, o.rightKeys);
    var how = o.how === "inner" ? "inner" : "left";
    var ic = o.ignoreCase !== false, is = o.ignoreSpace !== false;
    var index = {};
    right.rows.forEach(function (r) {
      var k = rowKey(r, rk, ic, is);
      (index[k] = index[k] || []).push(r);
    });
    var rkSet = {};
    rk.forEach(function (i) { rkSet[i] = 1; });
    var rightCols = right.headers.map(function (h, i) { return i; }).filter(function (i) { return !rkSet[i]; });
    var used = {};
    left.headers.forEach(function (h) { used[h] = 1; });
    var rh = rightCols.map(function (i) {
      var h = right.headers[i];
      if (used[h]) h = h + "_right";
      var b = h, k = 2;
      while (used[h]) h = b + k++;
      used[h] = 1;
      return h;
    });
    var out = [], unmatched = 0;
    left.rows.forEach(function (r) {
      var m = index[rowKey(r, lk, ic, is)];
      if (m) m.forEach(function (x) { out.push(r.concat(rightCols.map(function (i) { return x[i]; }))); });
      else {
        unmatched++;
        if (how === "left") out.push(r.concat(rightCols.map(function () { return ""; })));
      }
    });
    return { headers: left.headers.concat(rh), rows: out, unmatched: unmatched };
  }

  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function mk(y, m, d) {
    if (m < 1 || m > 12 || d < 1) return null;
    var dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (d > dim) return null;
    return { y: y, m: m, d: d };
  }
  function yr(s) { var y = parseInt(s, 10); if (s.length <= 2) y += y < 70 ? 2000 : 1900; return y; }

  function parseDate(text, dayFirst) {
    var s = String(text == null ? "" : text).trim(), m;
    if (!s) return null;
    s = s.replace(/[T\s]+\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?\s*([AaPp][Mm])?\s*(Z|[+-]\d{2}:?\d{2})?$/, "").trim();
    s = s.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, "");
    if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})$/.exec(s))) {
      var a = +m[1], b = +m[2], y = yr(m[3]);
      if (a > 12 && b <= 12) return mk(y, b, a);
      if (b > 12 && a <= 12) return mk(y, a, b);
      return dayFirst ? mk(y, b, a) : mk(y, a, b);
    }
    var s2 = s.replace(/(\d)(st|nd|rd|th)\b/gi, "$1").replace(/,/g, " ").replace(/[-\/.]/g, " ").replace(/\bof\b/gi, " ").replace(/\s+/g, " ").trim();
    if ((m = /^(\d{1,2}) ([A-Za-z]{3,9}) (\d{4}|\d{2})$/.exec(s2)) && MONTHS[m[2].slice(0, 3).toLowerCase()])
      return mk(yr(m[3]), MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
    if ((m = /^([A-Za-z]{3,9}) (\d{1,2}) (\d{4}|\d{2})$/.exec(s2)) && MONTHS[m[1].slice(0, 3).toLowerCase()])
      return mk(yr(m[3]), MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
    if ((m = /^(\d{4}) ([A-Za-z]{3,9}) (\d{1,2})$/.exec(s2)) && MONTHS[m[2].slice(0, 3).toLowerCase()])
      return mk(+m[1], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[3]);
    return null;
  }

  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function formatDate(d, fmt) {
    fmt = fmt || "YYYY-MM-DD";
    return fmt.replace("YYYY", String(d.y)).replace("MM", p2(d.m)).replace("DD", p2(d.d));
  }

  function fixDates(t, o) {
    o = o || {};
    var cols = o.columns && o.columns.length ? colIndex(t.headers, o.columns) : [];
    if (!cols.length) { // auto-detect: >=60% of non-empty values parse
      t.headers.forEach(function (h, ci) {
        var vals = t.rows.map(function (r) { return String(r[ci]).trim(); }).filter(Boolean);
        if (vals.length && vals.filter(function (v) { return parseDate(v, o.dayFirst); }).length / vals.length >= 0.6) cols.push(ci);
      });
    }
    var changed = 0, bad = [];
    var rows = t.rows.map(function (r, ri) {
      var x = r.slice();
      cols.forEach(function (ci) {
        var v = String(x[ci]).trim();
        if (!v) return;
        var d = parseDate(v, o.dayFirst);
        if (d) { var f = formatDate(d, o.format); if (f !== x[ci]) changed++; x[ci] = f; }
        else bad.push({ row: ri + 2, column: t.headers[ci], value: v });
      });
      return x;
    });
    return { headers: t.headers.slice(), rows: rows, changed: changed, unparseable: bad, columns: cols.map(function (i) { return t.headers[i]; }) };
  }

  function snake(name) {
    var s = String(name).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    return s || "column";
  }

  function clean(t, o) {
    o = o || {};
    var headers = t.headers.slice(), rows = t.rows.map(function (r) { return r.slice(); });
    var stats = { trimmed: 0, emptyRows: 0, emptyCols: 0, quotes: 0, emails: 0 };
    if (o.trim) rows = rows.map(function (r) { return r.map(function (v) { var x = String(v).trim().replace(/[ \t]{2,}/g, " "); if (x !== v) stats.trimmed++; return x; }); });
    if (o.quotes) rows = rows.map(function (r) {
      return r.map(function (v) {
        var x = String(v).replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"').replace(/ /g, " ");
        if (x !== v) stats.quotes++;
        return x;
      });
    });
    if (o.emails) rows = rows.map(function (r) {
      return r.map(function (v) {
        if (/^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/.test(v)) { var x = v.trim().toLowerCase(); if (x !== v) stats.emails++; return x; }
        return v;
      });
    });
    if (o.emptyRows) {
      var b = rows.length;
      rows = rows.filter(function (r) { return r.some(function (v) { return String(v).trim() !== ""; }); });
      stats.emptyRows = b - rows.length;
    }
    if (o.emptyCols) {
      var keep = headers.map(function (_, i) { return rows.some(function (r) { return String(r[i]).trim() !== ""; }); });
      stats.emptyCols = keep.filter(function (k) { return !k; }).length;
      headers = headers.filter(function (_, i) { return keep[i]; });
      rows = rows.map(function (r) { return r.filter(function (_, i) { return keep[i]; }); });
    }
    if (o.snake) {
      var used = {};
      headers = headers.map(function (h) {
        var s = snake(h), b = s, k = 2;
        while (used[s]) s = b + "_" + k++;
        used[s] = 1; return s;
      });
    }
    return { headers: headers, rows: rows, stats: stats };
  }

  function safeName(s) { return String(s).replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "blank"; }

  function split(t, o) {
    var parts = [];
    if (o.mode === "rows") {
      var n = Math.max(1, parseInt(o.n, 10) || 1);
      for (var i = 0, k = 1; i < t.rows.length; i += n, k++)
        parts.push({ name: "part_" + k, headers: t.headers, rows: t.rows.slice(i, i + n) });
    } else {
      var ci = colIndex(t.headers, [o.column])[0], groups = {}, order = [];
      t.rows.forEach(function (r) {
        var v = String(r[ci]);
        if (!(v in groups)) { groups[v] = []; order.push(v); }
        groups[v].push(r);
      });
      var names = {};
      order.forEach(function (v) {
        var nm = safeName(v), b = nm, k = 2;
        while (names[nm.toLowerCase()]) nm = b + "_" + k++;
        names[nm.toLowerCase()] = 1;
        parts.push({ name: nm, headers: t.headers, rows: groups[v] });
      });
    }
    return parts;
  }

  /* ---------- tiny store-only ZIP writer ---------- */
  var crcTable = null;
  function crc32(bytes) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) { // files: [{name, data:Uint8Array}] -> Uint8Array
    var enc = new TextEncoder(), chunks = [], central = [], offset = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      var lh = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size), u16(name.length), u16(0));
      chunks.push(new Uint8Array(lh), name, f.data);
      central.push({ name: name, crc: crc, size: size, offset: offset });
      offset += lh.length + name.length + size;
    });
    var cdStart = offset, cdSize = 0;
    central.forEach(function (c) {
      var h = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset));
      chunks.push(new Uint8Array(h), c.name);
      cdSize += h.length + c.name.length;
    });
    chunks.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length), u32(cdSize), u32(cdStart), u16(0))));
    var total = 0; chunks.forEach(function (c) { total += c.length; });
    var out = new Uint8Array(total), p = 0;
    chunks.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  }

  return { sheetToTable: sheetToTable, readWorkbook: readWorkbook, toXLSX: toXLSX, decodeBytes: decodeBytes, detectDelimiter: detectDelimiter, parseCSV: parseCSV, readTable: readTable, toCSV: toCSV,
    profile: profile, dedupe: dedupe, merge: merge, join: join, parseDate: parseDate, formatDate: formatDate, fixDates: fixDates,
    clean: clean, snake: snake, split: split, zip: zip, crc32: crc32 };
});
