/* CSV Cleaner Online by JH Labs. All processing is local; the only network call is the licence check. */
(function () {
  "use strict";
  var GUMROAD_PRODUCT_ID = "Xe17-vpki7yXiCQtBKj-_A==";     // set when the Gumroad membership product exists
  var LICENSE_API_URL = "";          // optional proxy (see WORKER.md). Empty = call Gumroad directly (CORS allowed, verified 2026-12-13)
  var GUMROAD_VERIFY = "https://api.gumroad.com/v2/licenses/verify";
  var BUY_URL = "https://jhlabs.gumroad.com/l/sciows";
  var LS_KEY = "jhlabs_csv_license";
  var PREVIEW_ROWS = 100;

  var files = [], active = -1, result = null, tool = "profile", pro = false;
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "onclick") e.addEventListener("click", attrs[k]);
      else if (k === "onchange") e.addEventListener("change", attrs[k]);
      else if (attrs[k] === true) e.setAttribute(k, "");
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function status(msg, err) { var s = $("status"); s.textContent = msg || ""; s.className = "status" + (err ? " err" : ""); }
  function cur() { return files[active] ? files[active].table : null; }

  /* ---------- licence ---------- */
  function proLive() { return !!GUMROAD_PRODUCT_ID; }
  function loadLicense() {
    try {
      var s = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      if (s && s.key && s.ok) { pro = true; if (Date.now() - s.t > 7 * 864e5) verify(s.key, true); }
    } catch (e) {}
  }
  function verify(key, silent) {
    var opts;
    if (LICENSE_API_URL) opts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ license_key: key }) };
    else opts = { method: "POST", body: new URLSearchParams({ product_id: GUMROAD_PRODUCT_ID, license_key: key, increment_uses_count: "false" }) };
    return fetch(LICENSE_API_URL || GUMROAD_VERIFY, opts).then(function (r) { return r.json(); }).then(function (j) {
      var p = j.purchase || {};
      var ok = !!j.success && !p.refunded && !p.chargebacked && !p.subscription_cancelled_at && !p.subscription_failed_at && !p.subscription_ended_at;
      if (ok) { localStorage.setItem(LS_KEY, JSON.stringify({ key: key, ok: true, t: Date.now() })); pro = true; }
      else if (silent) { localStorage.removeItem(LS_KEY); pro = false; }
      if (!silent && ok) { renderLicense(); renderTabs(); renderPanel(); }
      return ok;
    }).catch(function () {
      if (!silent) throw new Error("Could not reach the licence server. Check your connection and try again.");
    });
  }
  function renderLicense() {
    var box = $("lic-ui"); box.textContent = "";
    if (pro) {
      box.appendChild(el("p", { text: "Pro is active on this device. Thank you!" }));
      box.appendChild(el("button", { type: "button", text: "Remove licence from this browser", onclick: function () { localStorage.removeItem(LS_KEY); pro = false; renderLicense(); renderTabs(); renderPanel(); } }));
      return;
    }
    if (!proLive()) {
      box.appendChild(el("p", { text: "Pro coming soon. In the meantime the command-line CSV & Excel Cleanup Toolkit has the same features:" }));
      box.appendChild(el("a", { class: "btn", href: BUY_URL, text: "View the toolkit on Gumroad" }));
      return;
    }
    var inp = el("input", { type: "password", id: "lic-key", autocomplete: "off", "aria-label": "Gumroad licence key", size: "34" });
    var msg = el("p", { role: "status", "aria-live": "polite", class: "small" });
    var btn = el("button", { type: "button", class: "primary", text: "Unlock Pro", onclick: function () {
      var k = inp.value.trim(); if (!k) return;
      btn.disabled = true; msg.textContent = "Checking...";
      verify(k).then(function (ok) { if (!ok) { msg.textContent = "That key was not accepted."; btn.disabled = false; } })
        .catch(function (e) { msg.textContent = e.message; btn.disabled = false; });
    } });
    box.appendChild(el("div", { class: "row" }, [el("label", {}, ["Licence key ", inp]), btn,
      el("a", { href: BUY_URL, text: "Get a key" })]));
    box.appendChild(msg);
    box.appendChild(el("p", { class: "small", text: "Only the key is sent for checking. Your files are never sent." }));
  }

  /* ---------- files ---------- */
  var xlsxLoading = null;
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxLoading) xlsxLoading = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = "vendor/xlsx.full.min.js";
      s.onload = function () { res(window.XLSX); };
      s.onerror = function () { xlsxLoading = null; rej(new Error("Could not load the Excel reader.")); };
      document.head.appendChild(s);
    });
    return xlsxLoading;
  }
  function pickSheet(name, wb, sheets, XLSX) {
    return new Promise(function (resolve) {
      var box = $("sheetpick"); box.textContent = ""; box.hidden = false;
      var sel = el("select", { id: "sheet-sel", "aria-label": "Sheet in " + name });
      sheets.forEach(function (n) { sel.appendChild(el("option", { value: n, text: n })); });
      box.appendChild(el("div", { class: "row" }, [el("label", {}, [name + " has " + sheets.length + " sheets. Open sheet: ", sel]),
        el("button", { type: "button", class: "primary", text: "Open sheet", onclick: function () {
          box.hidden = true; box.textContent = "";
          resolve({ name: name + " [" + sel.value + "]", table: Core.sheetToTable(XLSX, wb.Sheets[sel.value]) });
        } })]));
      sel.focus();
    });
  }
  function addExcel(file, buf) {
    return loadXLSX().then(function (XLSX) {
      var w = Core.readWorkbook(XLSX, new Uint8Array(buf));
      if (!w.sheets.length) throw new Error(file.name + ": no sheets found.");
      if (w.sheets.length === 1) return { name: file.name, table: Core.sheetToTable(XLSX, w.workbook.Sheets[w.sheets[0]]) };
      return pickSheet(file.name, w.workbook, w.sheets, XLSX);
    }).then(function (f) { files.push(f); }, function (e) { throw new Error(file.name + ": could not read this Excel file (" + (e && e.message || e) + ")."); });
  }
  function addFile(file) {
    return file.arrayBuffer().then(function (buf) {
      if (/\.xlsx?$/i.test(file.name)) return addExcel(file, buf);
      var t = Core.readTable(new Uint8Array(buf));
      files.push({ name: file.name, table: t });
    });
  }
  function handleFiles(list) {
    var arr = Array.prototype.slice.call(list), errs = [];
    arr.reduce(function (p, f) { return p.then(function () { return addFile(f).catch(function (e) { errs.push(e.message); }); }); }, Promise.resolve())
      .then(function () {
        if (files.length && active < 0) active = 0;
        else if (files.length && arr.length) active = files.length - 1;
        renderFiles(); renderTabs(); renderPanel(); renderPreview(cur());
        status(errs.join(" "), errs.length > 0);
      });
  }
  function renderFiles() {
    var ul = $("files"); ul.textContent = "";
    files.forEach(function (f, i) {
      var li = el("li", { class: i === active ? "active" : "" }, [
        el("span", { class: "fname", text: f.name }),
        el("span", { class: "small", text: f.table.rows.length + " rows, " + f.table.headers.length + " cols, " + (f.table.delimiter === "\t" ? "tab" : "'" + f.table.delimiter + "'") + ", " + f.table.encoding }),
        el("button", { type: "button", text: i === active ? "Selected" : "Select", disabled: i === active, "aria-label": "Select " + f.name, onclick: function () { active = i; result = null; renderFiles(); renderPanel(); renderPreview(cur()); } }),
        el("button", { type: "button", text: "Remove", "aria-label": "Remove " + f.name, onclick: function () { files.splice(i, 1); active = files.length ? Math.min(active, files.length - 1) : -1; result = null; renderFiles(); renderTabs(); renderPanel(); renderPreview(cur()); } })
      ]);
      ul.appendChild(li);
    });
    $("work").hidden = !files.length;
  }
  function renderPreview(t, info) {
    var tb = $("preview"); tb.textContent = "";
    $("preview-sec").hidden = !t;
    if (!t) return;
    var thead = el("thead"), tr = el("tr");
    t.headers.forEach(function (h) { tr.appendChild(el("th", { scope: "col", text: h })); });
    thead.appendChild(tr); tb.appendChild(thead);
    var tbody = el("tbody");
    t.rows.slice(0, PREVIEW_ROWS).forEach(function (r) {
      var row = el("tr"); r.forEach(function (v) { row.appendChild(el("td", { text: v, title: v })); }); tbody.appendChild(row);
    });
    tb.appendChild(tbody);
    $("prev-info").textContent = "(" + (info || "first " + Math.min(PREVIEW_ROWS, t.rows.length) + " of " + t.rows.length + " rows") + ")";
  }

  /* ---------- tools ---------- */
  var TOOLS = [
    { id: "profile", label: "Profile", pro: false }, { id: "dedupe", label: "Dedupe", pro: false },
    { id: "merge", label: "Merge", pro: true }, { id: "dates", label: "Fix dates", pro: true },
    { id: "clean", label: "Clean", pro: true }, { id: "split", label: "Split", pro: true }, { id: "join", label: "Join", pro: true }
  ];
  function renderTabs() {
    var box = $("tabs"); box.textContent = "";
    TOOLS.forEach(function (t) {
      var b = el("button", { type: "button", role: "tab", id: "tab-" + t.id, "aria-selected": String(t.id === tool), "aria-controls": "panel", tabindex: t.id === tool ? "0" : "-1",
        onclick: function () { tool = t.id; result = null; $("result").textContent = ""; status(""); renderTabs(); renderPanel(); } }, [t.label]);
      if (t.pro && !pro) b.appendChild(el("span", { class: "badge", text: "PRO" }));
      b.addEventListener("keydown", function (e) {
        var i = TOOLS.indexOf(t), n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
        if (n == null) return; n = (n + TOOLS.length) % TOOLS.length; tool = TOOLS[n].id; result = null; renderTabs(); renderPanel(); $("tab-" + tool).focus();
      });
      box.appendChild(b);
    });
  }
  function chk(id, label, on) { return el("label", {}, [el("input", { type: "checkbox", id: id, checked: !!on }), " " + label]); }
  function colSelect(id, t, multiple, extra) {
    var s = el("select", { id: id, multiple: !!multiple, "aria-label": extra || "Columns" });
    t.headers.forEach(function (h) { s.appendChild(el("option", { value: h, text: h })); });
    return s;
  }
  function picked(id) { return Array.prototype.filter.call($(id).options, function (o) { return o.selected; }).map(function (o) { return o.value; }); }
  function lockedBox() {
    var d = el("div", { class: "locked" }, [el("p", { text: "This tool is part of Pro." })]);
    if (!proLive()) { d.appendChild(el("p", { text: "Pro coming soon. The command-line toolkit has the same features today." })); d.appendChild(el("a", { class: "btn", href: BUY_URL, text: "View the toolkit" })); }
    else d.appendChild(el("p", { text: "Enter your licence key below to unlock it." }));
    return d;
  }
  function run(btn, fn) {
    btn.addEventListener("click", function () {
      status(""); $("result").textContent = "";
      try { fn(); } catch (e) { status(e.message, true); }
    });
    return btn;
  }
  function runBtn(label) { return el("button", { type: "button", class: "primary", text: label }); }

  function renderPanel() {
    var p = $("panel"); p.textContent = ""; p.setAttribute("aria-labelledby", "tab-" + tool);
    var t = cur(); if (!t) return;
    var def = TOOLS.filter(function (x) { return x.id === tool; })[0];
    if (def.pro && !pro) { p.appendChild(lockedBox()); return; }
    var b;
    if (tool === "profile") {
      p.appendChild(el("p", { text: "Shows row and column counts, blanks, unique values and duplicate rows." }));
      b = run(runBtn("Profile file"), function () {
        var pr = Core.profile(t);
        var tbl = el("table", { class: "stats" }, [el("thead", {}, [el("tr", {}, ["Column", "Blank", "Unique"].map(function (h) { return el("th", { scope: "col", text: h }); }))])]);
        var body = el("tbody");
        pr.columns.forEach(function (c) { body.appendChild(el("tr", {}, [el("td", { text: c.name }), el("td", { text: String(c.blanks) }), el("td", { text: String(c.unique) })])); });
        tbl.appendChild(body);
        $("result").appendChild(el("p", { text: pr.rows + " rows, " + pr.cols + " columns. Exact duplicate rows: " + pr.duplicateRows + ". Duplicates ignoring case and spaces: " + pr.duplicateRowsLoose + "." }));
        $("result").appendChild(tbl);
      });
      p.appendChild(b);
    } else if (tool === "dedupe") {
      p.appendChild(el("div", { class: "row" }, [el("label", {}, ["Key columns (none = whole row) ", colSelect("d-keys", t, true, "Key columns")]),
        el("div", {}, [chk("d-case", "Ignore case", true), el("br"), chk("d-space", "Ignore extra whitespace", true), el("br"),
          el("label", {}, ["Keep ", el("select", { id: "d-keep" }, [el("option", { value: "first", text: "first" }), el("option", { value: "last", text: "last" })]), " occurrence"])])]));
      p.appendChild(run(runBtn("Remove duplicates"), function () {
        var r = Core.dedupe(t, { keys: picked("d-keys"), ignoreCase: $("d-case").checked, ignoreSpace: $("d-space").checked, keep: $("d-keep").value });
        showResult(r, "Removed " + r.removed + " duplicate row" + (r.removed === 1 ? "" : "s") + ". " + r.rows.length + " rows remain.", "deduped");
      }));
    } else if (tool === "merge") {
      p.appendChild(el("p", { text: "Combines all loaded files (" + files.length + ") into one, using the union of their headers. Load more files above." }));
      p.appendChild(run(runBtn("Merge all files"), function () {
        if (files.length < 2) throw new Error("Load at least two files to merge.");
        var r = Core.merge(files.map(function (f) { return f.table; }));
        showResult(r, "Merged " + files.length + " files into " + r.rows.length + " rows and " + r.headers.length + " columns.", "merged");
      }));
    } else if (tool === "dates") {
      p.appendChild(el("div", { class: "row" }, [el("label", {}, ["Date columns (none = auto-detect) ", colSelect("f-cols", t, true, "Date columns")]),
        el("div", {}, [chk("f-day", "Day first (03/04/2024 = 3 April)", false), el("br"),
          el("label", {}, ["Output ", el("select", { id: "f-fmt" }, [["YYYY-MM-DD", "ISO 2024-04-03"], ["DD/MM/YYYY", "DD/MM/YYYY"], ["MM/DD/YYYY", "MM/DD/YYYY"]].map(function (x) { return el("option", { value: x[0], text: x[1] }); }))])])]));
      p.appendChild(run(runBtn("Fix dates"), function () {
        var r = Core.fixDates(t, { columns: picked("f-cols"), dayFirst: $("f-day").checked, format: $("f-fmt").value });
        showResult(r, "Columns processed: " + (r.columns.join(", ") || "none found") + ". Changed " + r.changed + " value(s). Unparseable: " + r.unparseable.length + ".", "dates_fixed");
        if (r.unparseable.length) {
          var ul = el("ul"); r.unparseable.slice(0, 50).forEach(function (u) { ul.appendChild(el("li", { text: "Row " + u.row + ", " + u.column + ": " + u.value })); });
          $("result").appendChild(el("p", { text: "Could not parse (left unchanged)" + (r.unparseable.length > 50 ? ", first 50:" : ":") })); $("result").appendChild(ul);
        }
      }));
    } else if (tool === "clean") {
      p.appendChild(el("div", { class: "row" }, [chk("c-trim", "Trim whitespace", true), chk("c-rows", "Remove empty rows", true), chk("c-cols", "Remove empty columns", true),
        chk("c-quotes", "Straighten curly quotes", true), chk("c-email", "Lowercase emails", true), chk("c-snake", "snake_case headers", false)]));
      p.appendChild(run(runBtn("Clean"), function () {
        var r = Core.clean(t, { trim: $("c-trim").checked, emptyRows: $("c-rows").checked, emptyCols: $("c-cols").checked, quotes: $("c-quotes").checked, emails: $("c-email").checked, snake: $("c-snake").checked });
        var s = r.stats;
        showResult(r, "Trimmed " + s.trimmed + ", quotes fixed " + s.quotes + ", emails lowercased " + s.emails + ", empty rows removed " + s.emptyRows + ", empty columns removed " + s.emptyCols + ".", "cleaned");
      }));
    } else if (tool === "split") {
      p.appendChild(el("div", { class: "row" }, [el("label", {}, ["Split by ", el("select", { id: "s-mode", onchange: function () { $("s-col").hidden = $("s-mode").value !== "column"; $("s-n").hidden = $("s-mode").value !== "rows"; } },
        [el("option", { value: "column", text: "column value" }), el("option", { value: "rows", text: "number of rows" })])]),
        colSelect("s-col", t, false, "Column"), el("input", { type: "number", id: "s-n", min: "1", value: "1000", hidden: true, "aria-label": "Rows per file" })]));
      p.appendChild(run(runBtn("Split"), function () {
        var parts = Core.split(t, { mode: $("s-mode").value, column: $("s-col").value, n: $("s-n").value });
        if (parts.length > 500) throw new Error("That would make " + parts.length + " files. Choose a column with fewer distinct values.");
        var base = files[active].name.replace(/\.[^.]+$/, "");
        var out = parts.map(function (x) { return { name: base + "_" + x.name + ".csv", data: new TextEncoder().encode("﻿" + Core.toCSV(x.headers, x.rows)) }; });
        status("Created " + parts.length + " file(s).");
        var box = $("result");
        box.appendChild(el("button", { type: "button", class: "primary", text: "Download all as .zip", onclick: function () { download(base + "_split.zip", Core.zip(out), "application/zip"); } }));
        var ul = el("ul");
        out.forEach(function (f, i) { ul.appendChild(el("li", {}, [f.name + " (" + parts[i].rows.length + " rows) ", el("button", { type: "button", text: "Download", onclick: function () { download(f.name, f.data, "text/csv;charset=utf-8"); } })])); });
        box.appendChild(ul);
      }));
    } else if (tool === "join") {
      if (files.length < 2) { p.appendChild(el("p", { text: "Load a second file to join. The selected file is the left table." })); return; }
      var rs = el("select", { id: "j-right", "aria-label": "Right file", onchange: function () { fillRight(); } });
      files.forEach(function (f, i) { if (i !== active) rs.appendChild(el("option", { value: String(i), text: f.name })); });
      p.appendChild(el("div", { class: "row" }, [el("label", {}, ["Left key ", colSelect("j-lk", t, false, "Left key column")]), el("label", {}, ["Right file ", rs]),
        el("label", {}, ["Right key ", el("select", { id: "j-rk", "aria-label": "Right key column" })]),
        el("label", {}, ["Type ", el("select", { id: "j-how" }, [el("option", { value: "left", text: "left (keep all left rows)" }), el("option", { value: "inner", text: "inner (matches only)" })])])]));
      fillRight();
      p.appendChild(run(runBtn("Join"), function () {
        var rt = files[+$("j-right").value].table;
        var r = Core.join(t, rt, { leftKeys: [$("j-lk").value], rightKeys: [$("j-rk").value], how: $("j-how").value });
        showResult(r, "Joined: " + r.rows.length + " rows. Left rows with no match: " + r.unmatched + ".", "joined");
      }));
    }
  }
  function fillRight() {
    var s = $("j-right"), rk = $("j-rk"); if (!s || !rk) return; rk.textContent = "";
    files[+s.value].table.headers.forEach(function (h) { rk.appendChild(el("option", { value: h, text: h })); });
  }

  /* ---------- results / download ---------- */
  function download(name, data, type) {
    var blob = new Blob([data], { type: type }), url = URL.createObjectURL(blob), a = el("a", { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function showResult(r, msg, tag) {
    result = r; status(msg);
    var base = files[active].name.replace(/\.[^.]+$/, "");
    var box = $("result");
    box.appendChild(el("div", { class: "row" }, [
      el("button", { type: "button", class: "primary", text: "Download CSV", onclick: function () { download(base + "_" + tag + ".csv", "﻿" + Core.toCSV(r.headers, r.rows), "text/csv;charset=utf-8"); } }),
      el("button", { type: "button", text: "Download .xlsx", onclick: function () {
        loadXLSX().then(function (X) { download(base + "_" + tag + ".xlsx", Core.toXLSX(X, r.headers, r.rows, tag), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); })
          .catch(function (e) { status(e.message, true); });
      } }),
      el("button", { type: "button", text: "Use result as current file", onclick: function () {
        files[active].table = { headers: r.headers, rows: r.rows, delimiter: ",", encoding: "utf-8" }; result = null; box.textContent = ""; status("Result is now the current file."); renderFiles(); renderPanel(); renderPreview(cur());
      } })]));
    renderPreview({ headers: r.headers, rows: r.rows }, "result: first " + Math.min(PREVIEW_ROWS, r.rows.length) + " of " + r.rows.length + " rows");
  }

  /* ---------- init ---------- */
  function init() {
    var drop = $("drop"), inp = $("file");
    drop.addEventListener("click", function () { inp.click(); });
    drop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inp.click(); } });
    inp.addEventListener("change", function () { handleFiles(inp.files); inp.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });
    loadLicense(); renderLicense(); renderTabs();
  }
  init();
})();
