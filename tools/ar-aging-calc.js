(function (root) {
  // Accounts receivable aging and DSO for up to 20 open invoices:
  //   days past due = report date - due date (in whole days); 0 or less = current
  //   buckets: current, 1-30, 31-60, 61-90 and over 90 days past due; % = bucket total / total outstanding x 100
  //   DSO (days sales outstanding) = AR balance / credit sales in the period x days in the period
  //   (AR balance = the invoice total unless another balance is entered)
  var MAX = 20, DAY = 86400000;
  var BUCKETS = [{ key: 'current', label: 'Current (not yet due)' }, { key: 'd30', label: '1-30 days' }, { key: 'd60', label: '31-60 days' },
    { key: 'd90', label: '61-90 days' }, { key: 'd90p', label: 'Over 90 days' }];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function day(s) { // 'YYYY-MM-DD' -> whole days since 1970-01-01 (UTC), or NaN
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(t / DAY) : NaN;
  }
  function bucketOf(days) { return days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4; }
  var DEFAULTS = { reportDate: '2026-12-31', creditSales: 45000, periodDays: 90, arBalance: '', invoices: [
    { customer: 'Acme Ltd', amount: 4200, due: '2027-01-15' }, { customer: 'Birch & Co', amount: 1850, due: '2026-12-31' },
    { customer: 'Cedar Studio', amount: 2600, due: '2026-12-10' }, { customer: 'Delta Foods', amount: 3150, due: '2026-11-20' },
    { customer: 'Echo Print', amount: 980, due: '2026-11-05' }, { customer: 'Fern Health', amount: 1700, due: '2026-10-15' },
    { customer: 'Grove Media', amount: 1250, due: '2026-08-31' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], rep = day(input.reportDate);
    if (isNaN(rep)) errors.push('reportDate');
    (input.invoices || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var a = num(x.amount), dueBlank = blank(x.due);
      if (a === null && dueBlank) return; // empty row
      var d = day(x.due);
      if (a === null || !(a > 0) || isNaN(d)) { errors.push('inv' + (i + 1)); return; }
      rows.push({ row: i + 1, customer: String(x.customer || '').trim() || 'Invoice ' + (i + 1), amount: a, due: String(x.due).trim(), dueDay: d });
    });
    var sales = num(input.creditSales), period = num(input.periodDays), bal = num(input.arBalance);
    if (sales !== null && !(sales > 0)) errors.push('creditSales');
    if (period === null) period = sales === null ? null : 365;
    if (period !== null && !(period > 0 && period <= 3660)) errors.push('periodDays');
    if (bal !== null && !(bal >= 0)) errors.push('arBalance');
    if (!errors.length && !rows.length && bal === null) errors.push('invoices');
    if (errors.length) return { valid: false, errors: errors };
    var buckets = BUCKETS.map(function (b) { return { key: b.key, label: b.label, amount: 0, count: 0, pct: 0 }; }), total = 0, wdays = 0;
    rows.forEach(function (r) {
      r.daysPastDue = rep - r.dueDay; r.daysOverdue = Math.max(0, r.daysPastDue); r.bucket = bucketOf(r.daysPastDue); r.bucketLabel = BUCKETS[r.bucket].label;
      buckets[r.bucket].amount += r.amount; buckets[r.bucket].count++; total += r.amount; wdays += r.amount * r.daysOverdue;
    });
    buckets.forEach(function (b) { b.pct = total > 0 ? b.amount / total * 100 : 0; });
    var overdue = total - buckets[0].amount, ar = bal === null ? total : bal;
    return { valid: true, errors: [], invoices: rows, count: rows.length, buckets: buckets, total: total, overdue: overdue,
      overduePct: total > 0 ? overdue / total * 100 : 0, over60: buckets[3].amount + buckets[4].amount,
      avgDaysOverdue: overdue > 0 ? wdays / overdue : 0, arBalance: ar, arFromInvoices: bal === null,
      creditSales: sales, periodDays: period, dso: sales === null ? null : ar / sales * period };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, BUCKETS: BUCKETS, num: num, r2: r2, day: day, bucketOf: bucketOf, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ArAgingCalc = api;
})(this);
