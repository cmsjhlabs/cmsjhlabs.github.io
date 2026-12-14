(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  var PER_YEAR = { monthly: 12, fortnightly: 26, weekly: 52 };
  // Repayment per period (PMT): P r / (1 - (1 + r)^-n); with r = 0 it is P / n.
  function pmt(principal, r, n) {
    if (!(n > 0)) return NaN;
    if (r === 0) return principal / n;
    return principal * r / (1 - Math.pow(1 + r, -n));
  }
  // Walk the loan period by period: interest = balance x r, then the repayment (plus any extra) comes off.
  // The last repayment is only what is left owing. Returns periods taken and total interest.
  function schedule(principal, r, payment, maxPeriods) {
    var bal = principal, periods = 0, interest = 0;
    while (bal > 1e-9 && periods < maxPeriods) {
      var i = bal * r; interest += i; bal += i;
      bal -= Math.min(payment, bal); periods++;
    }
    return { periods: periods, interest: interest, paidOff: bal <= 1e-9 };
  }
  // o: { amount, ratePct (annual %), years, frequency: monthly|fortnightly|weekly, extra (per period) }
  function calc(o) {
    o = o || {};
    var amount = num(o.amount), ratePct = num(o.ratePct), years = num(o.years), extra = Math.max(0, num(o.extra));
    var freq = PER_YEAR[o.frequency] ? o.frequency : 'monthly', ppy = PER_YEAR[freq];
    var errors = [];
    if (!(amount > 0)) errors.push('amount');
    if (ratePct < 0 || ratePct > 100) errors.push('rate');
    var n = Math.round(years * ppy);
    if (!(n >= 1) || years > 100) errors.push('term');
    if (errors.length) return { valid: false, errors: errors };
    var r = ratePct / 100 / ppy, payment = pmt(amount, r, n), totalPaid = payment * n;
    var res = { valid: true, errors: [], frequency: freq, perYear: ppy, rate: r, periods: n, payment: payment,
      totalPaid: totalPaid, totalInterest: totalPaid - amount, extra: extra };
    if (extra > 0) {
      var s = schedule(amount, r, payment + extra, n);
      res.periodsWithExtra = s.periods; res.interestWithExtra = s.interest;
      res.periodsSaved = n - s.periods; res.monthsSaved = (n - s.periods) * 12 / ppy;
      res.interestSaved = res.totalInterest - s.interest;
    } else {
      res.periodsWithExtra = n; res.interestWithExtra = res.totalInterest; res.periodsSaved = 0; res.monthsSaved = 0; res.interestSaved = 0;
    }
    return res;
  }
  var api = { PER_YEAR: PER_YEAR, pmt: pmt, schedule: schedule, calc: calc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LoanPaymentCalc = api;
})(this);
