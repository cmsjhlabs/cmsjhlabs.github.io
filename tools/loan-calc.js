(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // debts: [{name, balance, apr, min}], extra: monthly extra payment, strategy: 'avalanche' | 'snowball'
  // Each month: interest accrues, every debt gets its minimum, then the extra plus the minimums
  // freed by cleared debts ("rollover") goes to the target debt (highest APR or smallest balance).
  function payoff(debts, extra, strategy) {
    var ds = debts.map(function (d, i) {
      return { i: i, name: d.name || 'Debt ' + (i + 1), bal: num(d.balance), rate: num(d.apr) / 100 / 12, min: num(d.min), orig: num(d.balance), paidMonth: null };
    }).filter(function (d) { return d.bal > 0; });
    var budget = ds.reduce(function (a, d) { return a + d.min; }, 0) + Math.max(0, num(extra));
    var totalInterest = 0, month = 0, order = [], LIMIT = 1200;
    if (!ds.length) return { months: 0, totalInterest: 0, order: [], ok: true };
    while (ds.some(function (d) { return d.bal > 0.005; }) && month < LIMIT) {
      month++;
      var avail = budget;
      ds.forEach(function (d) {
        if (d.bal <= 0.005) return;
        var it = d.bal * d.rate; d.bal += it; totalInterest += it;
      });
      ds.forEach(function (d) {
        if (d.bal <= 0.005) return;
        var p = Math.min(d.min, d.bal); d.bal -= p; avail -= p;
      });
      while (avail > 0.005) {
        var open = ds.filter(function (d) { return d.bal > 0.005; });
        if (!open.length) break;
        open.sort(strategy === 'snowball'
          ? function (a, b) { return a.bal - b.bal || b.rate - a.rate || a.i - b.i; }
          : function (a, b) { return b.rate - a.rate || a.bal - b.bal || a.i - b.i; });
        var t = open[0], p2 = Math.min(avail, t.bal); t.bal -= p2; avail -= p2;
      }
      ds.forEach(function (d) {
        if (d.bal <= 0.005 && d.paidMonth === null) { d.bal = 0; d.paidMonth = month; order.push({ name: d.name, month: month, original: d.orig }); }
      });
    }
    var ok = month < LIMIT || !ds.some(function (d) { return d.bal > 0.005; });
    return { months: month, totalInterest: totalInterest, order: order, ok: ok };
  }
  var api = { payoff: payoff };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LoanCalc = api;
})(this);
