(function (root) {
  // Retirement savings projection. Each year the balance earns the return, then that year's contribution is added
  // (contributions at the end of the year). Contributions can rise by a set % each year. "Today's money" divides a
  // future amount by (1 + inflation)^years. Income estimate = balance in today's money x withdrawal rate.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s%]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { age: 35, retireAge: 65, balance: 50000, contribution: 10000, returnPct: 6, inflationPct: 2.5, contribGrowthPct: 0, withdrawalPct: 4 };
  // input: { age, retireAge, balance, contribution (per year), returnPct, inflationPct, contribGrowthPct (default 0), withdrawalPct (default 4) }
  function calculate(input) {
    input = input || {};
    var age = num(input.age), ra = num(input.retireAge), bal = num(input.balance), c = num(input.contribution);
    var rp = num(input.returnPct), ip = num(input.inflationPct), gp = num(input.contribGrowthPct), wp = num(input.withdrawalPct), errors = [];
    if (bal === null) bal = 0; if (c === null) c = 0; if (ip === null) ip = 0; if (gp === null) gp = 0; if (wp === null) wp = 4;
    if (age === null || !(age >= 0 && age <= 120) || Math.floor(age) !== age) errors.push('age');
    if (ra === null || !(ra >= 0 && ra <= 120) || Math.floor(ra) !== ra || (age !== null && ra <= age)) errors.push('retireAge');
    if (!(bal >= 0)) errors.push('balance');
    if (!(c >= 0)) errors.push('contribution');
    if (rp === null || !(rp > -100 && rp <= 50)) errors.push('returnPct');
    if (!(ip > -100 && ip <= 50)) errors.push('inflationPct');
    if (!(gp > -100 && gp <= 50)) errors.push('contribGrowthPct');
    if (!(wp >= 0 && wp <= 100)) errors.push('withdrawalPct');
    if (errors.length) return { valid: false, errors: errors };
    var n = ra - age, r = rp / 100, i = ip / 100, g = gp / 100, b = bal, put = bal, cy = c, rows = [];
    for (var y = 1; y <= n; y++) {
      var growth = b * r; b = b + growth + cy; put += cy;
      var defl = Math.pow(1 + i, y);
      rows.push({ year: y, age: age + y, contribution: cy, growth: growth, balance: b, real: b / defl, totalIn: put });
      cy = cy * (1 + g);
    }
    var real = b / Math.pow(1 + i, n);
    return { valid: true, errors: [], years: n, balance: b, real: real, totalIn: put, contributions: put - bal, growth: b - put,
      realReturnPct: ((1 + r) / (1 + i) - 1) * 100, income: b * wp / 100, realIncome: real * wp / 100, withdrawalPct: wp, rows: rows };
  }
  // Nest egg needed for an income in today's money (after other income such as a pension): (income - other) / withdrawal rate.
  function nestEgg(income, otherIncome, withdrawalPct) {
    var need = Math.max(0, (income || 0) - (otherIncome || 0)); return withdrawalPct > 0 ? need / (withdrawalPct / 100) : null;
  }
  // Level yearly saving (end of year) to grow pv to target in n years at rate r%: (target - pv(1+r)^n) x r / ((1+r)^n - 1).
  function savingNeeded(target, pv, n, ratePct) {
    var r = ratePct / 100, f = Math.pow(1 + r, n), gap = target - pv * f;
    if (gap <= 0) return 0; return r === 0 ? gap / n : gap * r / (f - 1);
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, calculate: calculate, nestEgg: nestEgg, savingNeeded: savingNeeded };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RetirementCalc = api;
})(this);
