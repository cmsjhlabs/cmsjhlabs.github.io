(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  var PER_YEAR = { annually: 1, semiannually: 2, quarterly: 4, monthly: 12, daily: 365 };
  // Effective monthly rate for an annual rate compounded k times a year: (1 + r/k)^(k/12) - 1.
  // With monthly compounding this is exactly r / 12.
  function monthlyRate(r, k) { return k === 12 ? r / 12 : Math.pow(1 + r / k, k / 12) - 1; }
  // Future value of a lump sum: P (1 + r/k)^(k t).
  function fvLump(P, r, k, t) { return P * Math.pow(1 + r / k, k * t); }
  // Future value of C paid at the end of every month for m months at monthly rate i: C ((1 + i)^m - 1) / i; C m at 0%.
  function fvContrib(C, i, m) { return i === 0 ? C * m : C * (Math.pow(1 + i, m) - 1) / i; }
  // o: { principal, ratePct (annual %), years (whole, 1-100), frequency, monthly (contribution at the end of each month) }
  function calc(o) {
    o = o || {};
    var P = num(o.principal), ratePct = num(o.ratePct), years = num(o.years), C = num(o.monthly);
    var freq = PER_YEAR[o.frequency] ? o.frequency : 'monthly', k = PER_YEAR[freq];
    var errors = [];
    if (P < 0) errors.push('principal');
    if (ratePct < 0 || ratePct > 100) errors.push('rate');
    if (!(years >= 1 && years <= 100 && Math.floor(years) === years)) errors.push('years');
    if (C < 0) errors.push('monthly');
    if (!errors.length && P === 0 && C === 0) errors.push('principal');
    if (errors.length) return { valid: false, errors: errors };
    var r = ratePct / 100, i = monthlyRate(r, k), rows = [];
    for (var y = 1; y <= years; y++) {
      var bal = fvLump(P, r, k, y) + fvContrib(C, i, 12 * y), dep = P + C * 12 * y;
      rows.push({ year: y, deposits: dep, interest: bal - dep, balance: bal });
    }
    var last = rows[rows.length - 1];
    return { valid: true, errors: [], frequency: freq, perYear: k, rate: r, monthlyRate: i,
      effectiveAnnual: Math.pow(1 + r / k, k) - 1, principal: P, monthly: C, years: years,
      fromPrincipal: fvLump(P, r, k, years), fromContributions: fvContrib(C, i, 12 * years),
      balance: last.balance, deposits: last.deposits, interest: last.interest, rows: rows };
  }
  var api = { PER_YEAR: PER_YEAR, monthlyRate: monthlyRate, fvLump: fvLump, fvContrib: fvContrib, calc: calc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CompoundInterestCalc = api;
})(this);
