(function (root) {
  // Blood pressure averaging tool (an arithmetic helper, not a medical tool).
  //   average systolic = sum of systolic readings / count; the same for diastolic; pulse is averaged over the readings that have one
  //   morning (AM) and evening (PM) averages use only the readings marked AM or PM; difference = AM average - PM average
  //   min / max are taken over all readings
  //   categories are counted ONLY against the threshold values the user enters (blank = no categories):
  //     "at or above upper" if systolic >= upper systolic OR diastolic >= upper diastolic
  //     "below lower" if systolic < lower systolic OR diastolic < lower diastolic (checked after upper); otherwise "between"
  var MAX = 30, LIMITS = { sys: [50, 300], dia: [30, 200], pulse: [20, 250] };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r1(x) { return x === null ? null : Math.round(x * 10 + (x >= 0 ? 1e-9 : -1e-9)) / 10; }
  function period(v) { var s = String(v || '').trim().toLowerCase(); return /^(am|a\.m\.|morning|mor|m)$/.test(s) ? 'am' : /^(pm|p\.m\.|evening|eve|e|night)$/.test(s) ? 'pm' : ''; }
  // Example readings: 7 mornings and 7 evenings (example numbers only)
  var AM = [[132, 84, 72], [128, 82, 70], [135, 86, 74], [130, 83, 71], [126, 80, 68], [130, 85, 72], [129, 81, 70]],
    PM = [[124, 78, 76], [121, 76, 74], [126, 80, 78], [122, 77, 75], [118, 74, 73], [123, 79, 77], [120, 75, 72]], ex = [];
  for (var i = 0; i < 7; i++) { ex.push({ sys: AM[i][0], dia: AM[i][1], pulse: AM[i][2], period: 'am' }); ex.push({ sys: PM[i][0], dia: PM[i][1], pulse: PM[i][2], period: 'pm' }); }
  // Example thresholds only: the user should replace them with the values their own health professional uses.
  var DEFAULTS = { readings: ex, upperSys: 130, upperDia: 80, lowerSys: 90, lowerDia: 60 };

  // Parse pasted text: one reading per line, e.g. "128/82 71 AM", "128,82,71,pm", "2026-12-01 07:30 128/82 70".
  // Dates (YYYY-MM-DD or D/M/YYYY) are ignored; a time without AM/PM sets the period (before 12:00 = AM, otherwise PM).
  function parse(text) {
    var out = [], bad = [];
    String(text || '').split(/\r?\n/).forEach(function (line, i) {
      var s = line.trim(); if (!s) return;
      var p = '', low = s.toLowerCase(), m;
      if (/\b(am|a\.m\.|morning)\b/.test(low)) p = 'am'; else if (/\b(pm|p\.m\.|evening|night)\b/.test(low)) p = 'pm';
      s = s.replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, ' ').replace(/\b\d{1,2}[\/.]\d{1,2}[\/.]\d{4}\b/g, ' ');
      var tm = /\b(\d{1,2})[:h](\d{2})\b/.exec(s);
      if (tm) { if (!p) p = +tm[1] < 12 ? 'am' : 'pm'; s = s.replace(tm[0], ' '); }
      var n = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
      if (n.length < 2) { bad.push(i + 1); return; }
      out.push({ sys: n[0], dia: n[1], pulse: n.length > 2 ? n[2] : '', period: p });
    });
    return { readings: out.slice(0, MAX), skipped: bad, truncated: out.length > MAX };
  }

  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    (input.readings || []).slice(0, MAX).forEach(function (r, i) {
      r = r || {}; var s = num(r.sys), d = num(r.dia), p = num(r.pulse);
      if (s === null && d === null && p === null) return; // empty row
      var ok = function (v, k) { return v !== null && v >= LIMITS[k][0] && v <= LIMITS[k][1]; };
      if (!ok(s, 'sys') || !ok(d, 'dia') || !(s > d) || (p !== null && !ok(p, 'pulse'))) { errors.push('r' + (i + 1)); return; }
      rows.push({ row: i + 1, sys: s, dia: d, pulse: p, period: period(r.period) });
    });
    if (!errors.length && !rows.length) errors.push('readings');
    var th = {};
    ['upperSys', 'upperDia', 'lowerSys', 'lowerDia'].forEach(function (k) { var v = num(input[k]); if (v !== null && !(v > 0 && v <= 300)) errors.push(k); th[k] = v; });
    if (!errors.length && th.upperSys !== null && th.lowerSys !== null && !(th.lowerSys < th.upperSys)) errors.push('lowerSys');
    if (errors.indexOf('lowerSys') < 0 && !errors.filter(function (e) { return /^(upper|lower)/.test(e); }).length && th.upperDia !== null && th.lowerDia !== null && !(th.lowerDia < th.upperDia)) errors.push('lowerDia');
    if (errors.length) return { valid: false, errors: errors };
    var hasUpper = th.upperSys !== null || th.upperDia !== null, hasLower = th.lowerSys !== null || th.lowerDia !== null;
    function cat(s, d) {
      if (!hasUpper && !hasLower) return null;
      if ((th.upperSys !== null && s >= th.upperSys) || (th.upperDia !== null && d >= th.upperDia)) return 'upper';
      if ((th.lowerSys !== null && s < th.lowerSys) || (th.lowerDia !== null && d < th.lowerDia)) return 'lower';
      return 'between';
    }
    function stats(list) {
      if (!list.length) return null;
      var ss = 0, dd = 0, pp = 0, pn = 0;
      list.forEach(function (r) { ss += r.sys; dd += r.dia; if (r.pulse !== null) { pp += r.pulse; pn++; } });
      return { count: list.length, sys: ss / list.length, dia: dd / list.length, pulse: pn ? pp / pn : null, pulseCount: pn };
    }
    function ext(k, f) { var v = null, at = null; rows.forEach(function (r) { if (r[k] !== null && (v === null || f(r[k], v))) { v = r[k]; at = r.row; } }); return { value: v, row: at }; }
    var lt = function (a, b) { return a < b; }, gt = function (a, b) { return a > b; };
    rows.forEach(function (r) { r.category = cat(r.sys, r.dia); });
    var all = stats(rows), am = stats(rows.filter(function (r) { return r.period === 'am'; })), pm = stats(rows.filter(function (r) { return r.period === 'pm'; }));
    var counts = { upper: 0, between: 0, lower: 0 };
    rows.forEach(function (r) { if (r.category) counts[r.category]++; });
    return { valid: true, errors: [], rows: rows, count: rows.length, overall: all, am: am, pm: pm,
      unlabelled: rows.filter(function (r) { return !r.period; }).length,
      diff: am && pm ? { sys: am.sys - pm.sys, dia: am.dia - pm.dia, pulse: am.pulse !== null && pm.pulse !== null ? am.pulse - pm.pulse : null } : null,
      min: { sys: ext('sys', lt), dia: ext('dia', lt), pulse: ext('pulse', lt) }, max: { sys: ext('sys', gt), dia: ext('dia', gt), pulse: ext('pulse', gt) },
      thresholds: th, hasThresholds: hasUpper || hasLower, counts: hasUpper || hasLower ? counts : null, averageCategory: cat(all.sys, all.dia) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, LIMITS: LIMITS, num: num, r1: r1, period: period, parse: parse, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BPAverageCalc = api;
})(this);
