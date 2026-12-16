(function (root) {
  // Car lease vs buy vs loan: total cost of each way of getting the same car over one horizon (an estimate).
  //   months          = horizon years x 12 (rounded to whole months)
  //   running costs   = yearly running costs x horizon years (the same for every option, so they never change the ranking)
  //   CASH            = price + running costs - resale value at the end of the horizon
  //   LOAN            = deposit + fees + payments made within the horizon + balance still owed at the end (paid off when the
  //                     car is sold) + running costs - resale value
  //                     payment = borrowed x r / (1 - (1 + r)^-n), r = yearly rate / 12, n = term in months (borrowed / n at 0%)
  //   LEASE (buy out) = upfront + monthly x lease term + buyout price + running costs - resale value
  //                     (if the lease runs past the horizon it is treated as handed back: see below)
  //   LEASE (hand back) = leases needed to cover the horizon (a new one on the same terms each time) x (upfront + monthly x term)
  //                     + running costs; a lease still running at the end is a commitment, so its remaining payments count
  //   cost per month  = total / months; cheapest = lowest total. No interest on savings or inflation is applied.
  var DEFAULTS = { price: 32000, years: 5, resale: 14000, running: 3500,
    deposit: 5000, rate: 7.5, loanTerm: 60, loanFees: 400,
    leaseMonthly: 520, leaseUpfront: 2000, leaseTerm: 36, leaseEnd: 'buy', buyout: 15500 };
  var NAMES = { cash: 'Buy with cash', loan: 'Buy with a loan', lease: 'Lease' };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function payment(p, ratePct, n) { var r = ratePct / 1200; return r === 0 ? p / n : p * r / (1 - Math.pow(1 + r, -n)); }
  function balance(p, ratePct, n, k) { // balance after k payments
    if (k >= n) return 0; var r = ratePct / 1200, pm = payment(p, ratePct, n);
    return r === 0 ? p - pm * k : p * Math.pow(1 + r, k) - pm * (Math.pow(1 + r, k) - 1) / r;
  }
  function calculate(input) {
    input = input || {};
    var e = [], v = {};
    ['price', 'years', 'resale', 'running', 'deposit', 'rate', 'loanTerm', 'loanFees', 'leaseMonthly', 'leaseUpfront', 'leaseTerm', 'buyout'].forEach(function (k) { v[k] = num(input[k]); });
    var end = input.leaseEnd === 'return' ? 'return' : 'buy';
    if (!(v.price > 0)) e.push('price');
    if (!(v.years > 0 && v.years <= 20) || Math.round(v.years * 12) < 1) e.push('years');
    ['resale', 'running', 'deposit', 'loanFees', 'leaseUpfront'].forEach(function (k) { if (v[k] === null) v[k] = 0; if (!(v[k] >= 0)) e.push(k); });
    if (v.price > 0 && v.deposit > v.price) e.push('deposit');
    if (v.rate === null) v.rate = 0; if (!(v.rate >= 0 && v.rate <= 50)) e.push('rate');
    if (!(v.loanTerm >= 1 && v.loanTerm <= 120 && Math.floor(v.loanTerm) === v.loanTerm)) e.push('loanTerm');
    if (v.leaseMonthly === null || !(v.leaseMonthly >= 0)) e.push('leaseMonthly');
    if (!(v.leaseTerm >= 1 && v.leaseTerm <= 120 && Math.floor(v.leaseTerm) === v.leaseTerm)) e.push('leaseTerm');
    if (end === 'buy') { if (v.buyout === null || !(v.buyout >= 0)) e.push('buyout'); } else if (v.buyout !== null && !(v.buyout >= 0)) e.push('buyout');
    if (e.length) return { valid: false, errors: e.filter(function (x, i, a) { return a.indexOf(x) === i; }) };
    var M = Math.round(v.years * 12), yrs = M / 12, run = v.running * yrs;
    // cash
    var cash = { key: 'cash', upfront: v.price, payments: 0, endCost: 0, running: run, resale: v.resale, owns: true };
    // loan
    var P = v.price - v.deposit, n = v.loanTerm, pm = P > 0 ? payment(P, v.rate, n) : 0, paid = Math.min(n, M), owed = P > 0 ? balance(P, v.rate, n, paid) : 0;
    var loan = { key: 'loan', upfront: v.deposit + v.loanFees, payments: pm * paid, endCost: owed, running: run, resale: v.resale, owns: true,
      borrowed: P, monthly: pm, paymentsMade: paid, owed: owed, interest: pm * paid + owed - P, interestFullTerm: pm * n - P };
    // lease
    var T = v.leaseTerm, lease = { key: 'lease', end: end, running: run };
    if (end === 'buy' && T <= M) {
      lease.upfront = v.leaseUpfront; lease.payments = v.leaseMonthly * T; lease.endCost = v.buyout; lease.resale = v.resale; lease.owns = true; lease.leases = 1; lease.boughtAt = T;
    } else {
      var k = Math.ceil(M / T); // leases started within the horizon (each one is paid in full)
      lease.upfront = v.leaseUpfront * k; lease.payments = v.leaseMonthly * T * k; lease.endCost = 0; lease.resale = 0; lease.owns = false; lease.leases = k;
      lease.committedMonths = k * T - M; lease.boughtAt = null; lease.runsPast = end === 'buy';
    }
    var opts = [cash, loan, lease];
    opts.forEach(function (o) {
      o.name = NAMES[o.key];
      o.total = r2(o.upfront + o.payments + o.endCost + o.running - o.resale);
      o.perMonth = r2(o.total / M);
      ['upfront', 'payments', 'endCost', 'running', 'resale'].forEach(function (k) { o[k] = r2(o[k]); });
    });
    ['monthly', 'owed', 'interest', 'interestFullTerm'].forEach(function (k) { loan[k] = r2(loan[k]); });
    var sorted = opts.slice().sort(function (a, b) { return a.total - b.total; }), best = sorted[0];
    opts.forEach(function (o) { o.vsCheapest = r2(o.total - best.total); o.rank = sorted.indexOf(o) + 1; });
    var tie = sorted[1].total - best.total < 0.005;
    return { valid: true, errors: [], months: M, years: yrs, runningPerYear: v.running, options: opts, cash: cash, loan: loan, lease: lease,
      cheapest: tie ? null : best.key, cheapestName: tie ? null : best.name, tie: tie, ranking: sorted.map(function (o) { return o.key; }),
      difference: r2(sorted[1].total - best.total), spread: r2(sorted[2].total - best.total), nextName: sorted[1].name };
  }
  var api = { DEFAULTS: DEFAULTS, NAMES: NAMES, num: num, r2: r2, payment: payment, balance: balance, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CarLeaseCalc = api;
})(this);
