(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // Months per cycle for month-based cycles. Day-based cycles use 365 days a year:
  // weekly = amount x 365 / 7 per year, every N days = amount x 365 / N per year. Monthly = yearly / 12.
  var MONTHS = { monthly: 1, quarterly: 3, yearly: 12 };
  var CYCLES = ['weekly', 'monthly', 'quarterly', 'yearly', 'days'];
  // row: {amount, cycle, days} -> {yearly, monthly, valid}
  function normalise(row) {
    var a = num(row.amount), c = row.cycle, yearly;
    if (c === 'weekly') yearly = a * 365 / 7;
    else if (c === 'days') { var d = num(row.days); if (!(d > 0)) return { yearly: 0, monthly: 0, valid: false }; yearly = a * 365 / d; }
    else if (MONTHS[c]) yearly = a * 12 / MONTHS[c];
    else return { yearly: 0, monthly: 0, valid: false };
    return { yearly: yearly, monthly: yearly / 12, valid: a >= 0 };
  }
  // rows: [{name, amount, cycle, days}], sort: 'none' | 'desc' | 'asc' | 'name'
  function summarise(rows, sort) {
    var out = [], invalid = [];
    (rows || []).forEach(function (r, i) {
      var name = r.name || 'Subscription ' + (i + 1), n = normalise(r);
      if (!n.valid || String(r.amount == null ? '' : r.amount).trim() === '') { if (String(r.amount == null ? '' : r.amount).trim() !== '') invalid.push(name); return; }
      out.push({ i: i, name: name, amount: num(r.amount), cycle: r.cycle, days: r.cycle === 'days' ? num(r.days) : null,
        monthly: n.monthly, yearly: n.yearly, fiveYear: n.yearly * 5 });
    });
    var tm = out.reduce(function (s, r) { return s + r.monthly; }, 0), ty = tm * 12;
    out.forEach(function (r) { r.share = tm > 0 ? r.monthly / tm * 100 : 0; });
    if (sort === 'desc') out.sort(function (a, b) { return b.monthly - a.monthly || a.i - b.i; });
    else if (sort === 'asc') out.sort(function (a, b) { return a.monthly - b.monthly || a.i - b.i; });
    else if (sort === 'name') out.sort(function (a, b) { return a.name.localeCompare(b.name) || a.i - b.i; });
    return { rows: out, totalMonthly: tm, totalYearly: ty, totalFiveYear: ty * 5, invalid: invalid };
  }
  var api = { normalise: normalise, summarise: summarise, CYCLES: CYCLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SubscriptionCostCalc = api;
})(this);
