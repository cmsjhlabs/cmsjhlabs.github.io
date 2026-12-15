(function (root) {
  // Total cost of owning a car over the years you keep it:
  //   depreciation (price - resale) + fuel + yearly fixed costs (insurance, registration, servicing, tyres, other) x years
  //   + finance interest paid while you own the car (a standard monthly amortising loan; if the term is longer than
  //   the years kept, only the interest up to the sale is counted, since the balance is then paid off).
  // Fuel: distance per year (km or miles) and consumption in L/100km, US mpg or UK mpg, with a price per litre,
  // per US gallon or per UK (imperial) gallon. Results per year, per month and per km or mile driven.
  var KM_PER_MI = 1.609344, L_PER_USGAL = 3.785411784, L_PER_UKGAL = 4.54609;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  // litres per 100 km from a consumption figure
  function toL100(value, unit) { if (unit === 'mpgus') return 100 * L_PER_USGAL / (KM_PER_MI * value); if (unit === 'mpguk') return 100 * L_PER_UKGAL / (KM_PER_MI * value); return value; }
  function pricePerLitre(price, unit) { return unit === 'usgal' ? price / L_PER_USGAL : unit === 'ukgal' ? price / L_PER_UKGAL : price; }
  // interest paid in the first `months` payments of a loan of `amount` at `ratePct` a year over `termYears`
  function loanInterest(amount, ratePct, termYears, months) {
    if (!(amount > 0) || !(termYears > 0)) return { payment: 0, interest: 0, balanceAtSale: 0 };
    var n = Math.round(termYears * 12), r = ratePct / 1200, pay = r === 0 ? amount / n : amount * r / (1 - Math.pow(1 + r, -n));
    var bal = amount, interest = 0, m = Math.min(n, months);
    for (var i = 0; i < m; i++) { var int = bal * r; interest += int; bal = bal + int - pay; }
    return { payment: pay, interest: interest, balanceAtSale: Math.max(0, bal) };
  }
  var DEFAULTS = { price: 30000, years: 5, resale: 15000, distance: 15000, distUnit: 'km', economy: 7.5, ecoUnit: 'l100', fuelPrice: 2, priceUnit: 'litre',
    insurance: 1200, registration: 900, servicing: 600, tyres: 250, other: 0, loan: 20000, loanRate: 8, loanYears: 5 };
  var FIXED = ['insurance', 'registration', 'servicing', 'tyres', 'other'];
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [];
    ['price', 'years', 'resale', 'distance', 'economy', 'fuelPrice', 'loan', 'loanRate', 'loanYears'].concat(FIXED).forEach(function (k) { v[k] = num(input[k]); });
    ['resale', 'distance', 'fuelPrice', 'loan', 'loanRate', 'loanYears'].concat(FIXED).forEach(function (k) { if (v[k] === null) v[k] = 0; });
    var distUnit = input.distUnit === 'mi' ? 'mi' : 'km', ecoUnit = ['l100', 'mpgus', 'mpguk'].indexOf(input.ecoUnit) >= 0 ? input.ecoUnit : 'l100';
    var priceUnit = ['litre', 'usgal', 'ukgal'].indexOf(input.priceUnit) >= 0 ? input.priceUnit : 'litre';
    if (v.price === null || !(v.price >= 0)) errors.push('price');
    if (v.years === null || !(v.years > 0) || v.years > 50) errors.push('years');
    if (!(v.resale >= 0) || (v.price >= 0 && v.resale > v.price)) errors.push('resale');
    if (!(v.distance >= 0)) errors.push('distance');
    if (v.economy === null ? v.distance > 0 : !(v.economy > 0)) errors.push('economy');
    if (!(v.fuelPrice >= 0)) errors.push('fuelPrice');
    FIXED.forEach(function (k) { if (!(v[k] >= 0)) errors.push(k); });
    if (!(v.loan >= 0)) errors.push('loan');
    if (!(v.loanRate >= 0) || v.loanRate > 100) errors.push('loanRate');
    if (!(v.loanYears >= 0) || (v.loan > 0 && !(v.loanYears > 0)) || v.loanYears > 30) errors.push('loanYears');
    if (errors.length) return { valid: false, errors: errors };
    var km = distUnit === 'mi' ? v.distance * KM_PER_MI : v.distance, l100 = v.economy ? toL100(v.economy, ecoUnit) : 0;
    var litresYear = km * l100 / 100, ppl = pricePerLitre(v.fuelPrice, priceUnit), fuelYear = litresYear * ppl;
    var fixedYear = FIXED.reduce(function (s, k) { return s + v[k]; }, 0), loan = loanInterest(v.loan, v.loanRate, v.loanYears, Math.round(v.years * 12));
    var parts = { depreciation: v.price - v.resale, fuel: fuelYear * v.years, insurance: v.insurance * v.years, registration: v.registration * v.years,
      servicing: v.servicing * v.years, tyres: v.tyres * v.years, other: v.other * v.years, interest: loan.interest };
    var total = 0; Object.keys(parts).forEach(function (k) { total += parts[k]; });
    var dist = v.distance * v.years;
    return { valid: true, errors: [], distUnit: distUnit, years: v.years, parts: parts, total: total, perYear: total / v.years, perMonth: total / (v.years * 12),
      perWeek: total / (v.years * 52), perDistance: dist > 0 ? total / dist : null, totalDistance: dist, litresPerYear: litresYear, l100: l100,
      pricePerLitre: ppl, fuelPerYear: fuelYear, fixedPerYear: fixedYear, loanPayment: loan.payment, loanBalanceAtSale: loan.balanceAtSale,
      depreciationPerYear: (v.price - v.resale) / v.years, runningPerYear: fuelYear + fixedYear,
      shares: Object.keys(parts).map(function (k) { return { key: k, amount: parts[k], pct: total > 0 ? parts[k] / total * 100 : 0 }; }) };
  }
  var api = { DEFAULTS: DEFAULTS, KM_PER_MI: KM_PER_MI, num: num, r2: r2, toL100: toL100, pricePerLitre: pricePerLitre, loanInterest: loanInterest, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CarCostCalc = api;
})(this);
