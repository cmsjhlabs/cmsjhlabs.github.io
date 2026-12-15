(function (root) {
  // Rental property cash flow, cap rate, cash-on-cash return and DSCR (estimates, before income tax):
  //   loan = price x loan %; down payment = price - loan; cash invested = down payment + closing costs
  //   monthly payment = loan x r / (1 - (1 + r)^-n), r = annual rate / 12, n = years x 12 (r = 0: loan / n)
  //   gross rent = monthly rent x 12; vacancy loss = gross rent x vacancy %; effective income = gross rent - vacancy loss
  //   NOI (net operating income) = effective income - operating expenses (no loan payments)
  //   cap rate = NOI / price; cash flow = NOI - yearly loan payments; cash-on-cash = cash flow / cash invested
  //   DSCR = NOI / yearly loan payments; break-even occupancy = (expenses + loan payments) / gross rent
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { price: 300000, closing: 9000, loanPct: 80, rate: 6.5, term: 30, rent: 2400, vacancyPct: 5, expenses: 700 };
  function payment(loan, ratePct, years) {
    if (!(loan > 0)) return 0;
    var n = years * 12, r = ratePct / 1200;
    return r === 0 ? loan / n : loan * r / (1 - Math.pow(1 + r, -n));
  }
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [];
    Object.keys(DEFAULTS).forEach(function (k) { v[k] = num(input[k]); if (v[k] === null) v[k] = k === 'price' ? NaN : 0; });
    if (!(v.price > 0)) errors.push('price');
    ['closing', 'rent', 'expenses'].forEach(function (k) { if (!(v[k] >= 0)) errors.push(k); });
    if (!(v.loanPct >= 0 && v.loanPct <= 100)) errors.push('loanPct');
    if (!(v.rate >= 0 && v.rate <= 50)) errors.push('rate');
    if (v.loanPct > 0 && !(v.term > 0 && v.term <= 50)) errors.push('term');
    if (!(v.vacancyPct >= 0 && v.vacancyPct <= 100)) errors.push('vacancyPct');
    if (errors.length) return { valid: false, errors: errors };
    var loan = v.price * v.loanPct / 100, down = v.price - loan, invested = down + v.closing;
    var pmt = payment(loan, v.rate, v.term), debt = pmt * 12;
    var gross = v.rent * 12, vacancy = gross * v.vacancyPct / 100, egi = gross - vacancy, opex = v.expenses * 12, noi = egi - opex, cf = noi - debt;
    return { valid: true, errors: [], loan: loan, down: down, invested: invested, payment: pmt, debtService: debt,
      grossRent: gross, vacancyLoss: vacancy, effectiveIncome: egi, opex: opex, noi: noi, noiMonthly: noi / 12,
      capRate: noi / v.price * 100, cashFlow: cf, cashFlowMonthly: cf / 12, cashOnCash: invested > 0 ? cf / invested * 100 : null,
      dscr: debt > 0 ? noi / debt : null, grm: gross > 0 ? v.price / gross : null, expenseRatio: egi > 0 ? opex / egi * 100 : null,
      breakEvenOccupancy: gross > 0 ? (opex + debt) / gross * 100 : null, totalInterest: loan > 0 ? pmt * v.term * 12 - loan : 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, payment: payment, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RentalPropertyCalc = api;
})(this);
