(function (root) {
  // Project cost forecast: estimate at completion (EAC) by two common earned value methods.
  //   earned value (EV)        = budget (BAC) x % complete
  //   cost performance (CPI)   = EV / actual cost to date (AC)
  //   method 1, budget rate:   EAC = AC + (BAC - EV)    the remaining work costs what was budgeted
  //   method 2, CPI:           EAC = BAC / CPI           the remaining work runs at the cost efficiency to date
  //   variance at completion   VAC = BAC - EAC           negative = forecast overrun
  //   contingency used         = the forecast overrun, up to the contingency; left = contingency - overrun
  //   committed costs (orders placed, not yet invoiced) are part of the cost still to come: EAC - AC - committed
  //   is the forecast spend not yet committed. If it is negative, the forecast is below what is already spent or committed.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { budget: 200000, contingency: 20000, actual: 90000, committed: 30000, pctComplete: 40 };
  var EXAMPLE_UNDER = { budget: 200000, contingency: 20000, actual: 100000, committed: 25000, pctComplete: 55 };
  function forecast(eac, b, cont, ac, committed) {
    var vac = b - eac, over = Math.max(0, eac - b);
    return { eac: eac, vac: vac, vacPct: vac / b * 100, toSpend: eac - ac, uncommitted: eac - ac - committed, belowCommitted: eac - ac - committed < -1e-9,
      contingencyUsed: Math.min(over, cont), contingencyLeft: cont - over, overTotal: Math.max(0, eac - b - cont) };
  }
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [];
    ['budget', 'contingency', 'actual', 'committed', 'pctComplete'].forEach(function (k) { v[k] = num(input[k]); });
    if (v.contingency === null) v.contingency = 0;
    if (v.committed === null) v.committed = 0;
    if (!(v.budget > 0)) errors.push('budget');
    if (!(v.contingency >= 0)) errors.push('contingency');
    if (v.actual === null || !(v.actual >= 0)) errors.push('actual');
    if (!(v.committed >= 0)) errors.push('committed');
    if (v.pctComplete === null || !(v.pctComplete >= 0 && v.pctComplete <= 100)) errors.push('pctComplete');
    if (errors.length) return { valid: false, errors: errors };
    var b = v.budget, ac = v.actual, ev = b * v.pctComplete / 100;
    var cpi = ac > 0 ? ev / ac : null;
    var m1 = forecast(ac + (b - ev), b, v.contingency, ac, v.committed);
    var m2 = cpi ? forecast(b / cpi, b, v.contingency, ac, v.committed) : null;
    return { valid: true, errors: [], budget: b, contingency: v.contingency, totalBudget: b + v.contingency, actual: ac, committed: v.committed, pctComplete: v.pctComplete,
      earned: ev, cpi: cpi, costVariance: ev - ac, spentPct: ac / b * 100, exposure: ac + v.committed, budgetLeft: b - ac,
      budgetRate: m1, cpiMethod: m2, range: m2 ? [Math.min(m1.eac, m2.eac), Math.max(m1.eac, m2.eac)] : [m1.eac, m1.eac] };
  }
  var api = { DEFAULTS: DEFAULTS, EXAMPLE_UNDER: EXAMPLE_UNDER, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ProjectEacCalc = api;
})(this);
