(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // 'YYYY-MM' + n months -> 'YYYY-MM'
  function addMonths(ym, n) {
    var p = String(ym || '').split('-'), y = parseInt(p[0], 10), m = parseInt(p[1], 10);
    if (!isFinite(y) || !isFinite(m)) return '';
    var t = y * 12 + (m - 1) + n, yy = Math.floor(t / 12), mm = t % 12 + 1;
    return yy + '-' + (mm < 10 ? '0' : '') + mm;
  }
  // debts: [{name, balance, apr, min}] (max 10 used), extra: monthly extra, strategy: 'snowball' | 'avalanche',
  // start: 'YYYY-MM' of the first payment. Each month: interest = balance * APR / 12 on every open debt,
  // every open debt gets its minimum, then the extra plus minimums freed by cleared debts ("rollover")
  // go to the target: smallest balance (snowball) or highest APR (avalanche). Stops after 600 months.
  var CAP = 600;
  function plan(debts, extra, strategy, start) {
    var ds = debts.slice(0, 10).map(function (d, i) {
      return { i: i, name: d.name || 'Debt ' + (i + 1), bal: num(d.balance), rate: num(d.apr) / 100 / 12, min: Math.max(0, num(d.min)), orig: num(d.balance), paidMonth: null };
    }).filter(function (d) { return d.bal > 0; });
    var budget = ds.reduce(function (a, d) { return a + d.min; }, 0) + Math.max(0, num(extra));
    var totalInterest = 0, month = 0, order = [];
    if (!ds.length) return { months: 0, totalInterest: 0, order: [], ok: true, monthlyPayment: budget, remaining: 0, debtFreeDate: start ? addMonths(start, 0) : '' };
    function open() { return ds.filter(function (d) { return d.bal > 0.005; }); }
    while (open().length && month < CAP) {
      month++;
      var avail = budget;
      open().forEach(function (d) { var it = d.bal * d.rate; d.bal += it; totalInterest += it; });
      open().forEach(function (d) { var p = Math.min(d.min, d.bal); d.bal -= p; avail -= p; });
      while (avail > 0.005) {
        var o = open();
        if (!o.length) break;
        o.sort(strategy === 'avalanche'
          ? function (a, b) { return b.rate - a.rate || a.bal - b.bal || a.i - b.i; }
          : function (a, b) { return a.bal - b.bal || b.rate - a.rate || a.i - b.i; });
        var p2 = Math.min(avail, o[0].bal); o[0].bal -= p2; avail -= p2;
      }
      ds.forEach(function (d) {
        if (d.bal <= 0.005 && d.paidMonth === null) {
          d.bal = 0; d.paidMonth = month;
          order.push({ name: d.name, month: month, original: d.orig, date: start ? addMonths(start, month - 1) : '' });
        }
      });
    }
    var left = open(), remaining = left.reduce(function (a, d) { return a + d.bal; }, 0);
    return { months: month, totalInterest: totalInterest, order: order, ok: !left.length, monthlyPayment: budget, remaining: remaining,
      unpaid: left.map(function (d) { return d.name; }), debtFreeDate: !left.length && start ? addMonths(start, month - 1) : '' };
  }
  var api = { plan: plan, addMonths: addMonths, CAP: CAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DebtSnowballCalc = api;
})(this);
