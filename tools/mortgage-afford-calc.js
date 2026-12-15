(function (root) {
  // Mortgage affordability estimate from two debt-to-income limits the user sets:
  //   monthly income = gross yearly income / 12
  //   housing limit = income x max housing %; total-debt limit = income x max total-debt % - other monthly debts
  //   max housing payment = the lower of the two; principal and interest = that - property tax, insurance and fees
  //   max loan = payment x (1 - (1 + r)^-n) / r, r = annual rate / 12, n = years x 12 (r = 0: payment x n)
  //   max price = max loan + deposit. Lenders use their own rules, stress rates and expense checks.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { income: 120000, debts: 500, housingPct: 28, totalPct: 36, housingCosts: 400, rate: 6.5, term: 30, deposit: 60000 };
  function loanFor(pmt, ratePct, years) {
    if (!(pmt > 0)) return 0;
    var n = years * 12, r = ratePct / 1200;
    return r === 0 ? pmt * n : pmt * (1 - Math.pow(1 + r, -n)) / r;
  }
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [];
    Object.keys(DEFAULTS).forEach(function (k) { v[k] = num(input[k]); if (v[k] === null) v[k] = /income|Pct|term/.test(k) ? NaN : 0; });
    if (!(v.income > 0)) errors.push('income');
    ['debts', 'housingCosts', 'deposit'].forEach(function (k) { if (!(v[k] >= 0)) errors.push(k); });
    if (!(v.housingPct > 0 && v.housingPct <= 100)) errors.push('housingPct');
    if (!(v.totalPct > 0 && v.totalPct <= 100)) errors.push('totalPct');
    if (!(v.rate >= 0 && v.rate <= 50)) errors.push('rate');
    if (!(v.term > 0 && v.term <= 50)) errors.push('term');
    if (errors.length) return { valid: false, errors: errors };
    var monthly = v.income / 12, housingLimit = monthly * v.housingPct / 100, debtLimit = monthly * v.totalPct / 100 - v.debts;
    var maxHousing = Math.max(0, Math.min(housingLimit, debtLimit)), pi = Math.max(0, maxHousing - v.housingCosts);
    var loan = loanFor(pi, v.rate, v.term), price = loan + v.deposit;
    return { valid: true, errors: [], monthlyIncome: monthly, housingLimit: housingLimit, debtLimit: debtLimit,
      limitedBy: housingLimit <= debtLimit ? 'housing' : 'total', maxHousing: maxHousing, maxPI: pi, maxLoan: loan, maxPrice: price,
      lvr: price > 0 ? loan / price * 100 : null, depositPct: price > 0 ? v.deposit / price * 100 : null,
      totalInterest: pi * v.term * 12 - loan, housingRatio: maxHousing / monthly * 100, totalRatio: (maxHousing + v.debts) / monthly * 100,
      noRoom: pi <= 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, loanFor: loanFor, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MortgageAffordCalc = api;
})(this);
