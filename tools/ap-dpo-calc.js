(function (root) {
  // Days payable outstanding (DPO) and an accounts payable payment schedule:
  //   average AP = (opening AP + closing AP) / 2 (closing AP alone if opening is blank)
  //   DPO        = average AP / cost of goods sold in the period x days in the period
  //   due date   = the due date entered, otherwise invoice date + terms in days
  //   days until due = due date - as-of date (negative = overdue)
  //   buckets: Overdue (< 0), This week (0-6 days), Next week (7-13 days), Later (14 days or more)
  var MAX = 15, DAY = 86400000;
  var BUCKETS = [{ key: 'overdue', label: 'Overdue' }, { key: 'week', label: 'This week (due in 0-6 days)' },
    { key: 'next', label: 'Next week (due in 7-13 days)' }, { key: 'later', label: 'Later (14 days or more)' }];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100); }
  function day(s) { // 'YYYY-MM-DD' -> whole days since 1970-01-01 (UTC), or NaN
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(t / DAY) : NaN;
  }
  function iso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function bucketOf(days) { return days < 0 ? 0 : days <= 6 ? 1 : days <= 13 ? 2 : 3; }
  var DEFAULTS = { openingAP: 18000, closingAP: 22000, cogs: 60000, periodDays: 90, asOf: '2027-01-04', bills: [
    { supplier: 'Paper supplier', invoiceDate: '2026-11-20', terms: 30, due: '', amount: 1240 },
    { supplier: 'Freight company', invoiceDate: '2026-12-01', terms: 30, due: '', amount: 860.5 },
    { supplier: 'Office rent', invoiceDate: '2026-12-28', terms: '', due: '2027-01-05', amount: 2500 },
    { supplier: 'Packaging supplier', invoiceDate: '2026-12-10', terms: 30, due: '', amount: 1975 },
    { supplier: 'Software subscription', invoiceDate: '2026-12-15', terms: 30, due: '', amount: 320 },
    { supplier: 'Raw materials', invoiceDate: '2026-12-20', terms: 45, due: '', amount: 4780 },
    { supplier: 'Utilities', invoiceDate: '2026-12-22', terms: 21, due: '', amount: 415.25 }] };
  function dpo(input) { // null when every DPO field is blank
    var op = num(input.openingAP), cl = num(input.closingAP), cg = num(input.cogs), pd = num(input.periodDays), errors = [];
    if (op === null && cl === null && cg === null) return { errors: [], result: null };
    if (op !== null && !(op >= 0)) errors.push('openingAP');
    if (cl === null || !(cl >= 0)) errors.push('closingAP');
    if (!(cg > 0)) errors.push('cogs');
    if (pd === null) pd = 365;
    if (!(pd > 0 && pd <= 3660)) errors.push('periodDays');
    if (errors.length) return { errors: errors, result: null };
    var avg = op === null ? cl : (op + cl) / 2;
    return { errors: [], result: { openingAP: op, closingAP: cl, cogs: cg, periodDays: pd, averageAP: avg, averageFromBoth: op !== null,
      dpo: avg / cg * pd, turnover: avg > 0 ? cg / avg : null } };
  }
  function calculate(input) {
    input = input || {};
    var d = dpo(input), errors = d.errors.slice(), asOf = day(input.asOf), rows = [];
    (input.bills || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var a = num(x.amount), inv = day(x.invoiceDate), tm = num(x.terms), du = day(x.due);
      if (a === null && blank(x.invoiceDate) && tm === null && blank(x.due)) return; // empty row
      var dueDay = !blank(x.due) ? du : (!isNaN(inv) && tm !== null && tm >= 0 && tm <= 3660 && Math.floor(tm) === tm ? inv + tm : NaN);
      if (!(a > 0) || isNaN(dueDay) || (!blank(x.invoiceDate) && isNaN(inv))) { errors.push('bill' + (i + 1)); return; }
      rows.push({ row: i + 1, supplier: String(x.supplier || '').trim() || 'Bill ' + (i + 1), amount: a, invoiceDate: isNaN(inv) ? '' : iso(inv),
        terms: blank(x.due) ? tm : (!isNaN(inv) ? du - inv : null), due: iso(dueDay), dueDay: dueDay, fromTerms: blank(x.due) });
    });
    if (rows.length && isNaN(asOf)) errors.push('asOf');
    if (!errors.length && !rows.length && !d.result) errors.push('empty');
    if (errors.length) return { valid: false, errors: errors };
    var buckets = BUCKETS.map(function (b) { return { key: b.key, label: b.label, amount: 0, count: 0, pct: 0 }; }), totalC = 0, bc = [0, 0, 0, 0];
    rows.forEach(function (r) {
      r.daysUntilDue = r.dueDay - asOf; r.bucket = bucketOf(r.daysUntilDue); r.bucketLabel = BUCKETS[r.bucket].label;
      bc[r.bucket] += cents(r.amount); buckets[r.bucket].count++; totalC += cents(r.amount);
    });
    buckets.forEach(function (b, i) { b.amount = bc[i] / 100; b.pct = totalC > 0 ? bc[i] / totalC * 100 : 0; });
    var sorted = rows.slice().sort(function (a, b) { return a.dueDay - b.dueDay || a.row - b.row; });
    return { valid: true, errors: [], dpo: d.result, asOf: rows.length ? iso(asOf) : null, bills: rows, schedule: sorted, count: rows.length,
      buckets: buckets, total: totalC / 100, overdue: bc[0] / 100, next14: (bc[0] + bc[1] + bc[2]) / 100 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, BUCKETS: BUCKETS, num: num, day: day, iso: iso, bucketOf: bucketOf, dpo: dpo, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ApDpoCalc = api;
})(this);
