(function (root) {
  // Budget vs actual variance for up to 15 lines, each revenue or expense:
  //   variance = actual - budget; variance % = variance / budget x 100 (none when the budget is 0)
  //   favourable when revenue is above budget or an expense is below budget; unfavourable the other way; on budget when equal
  //   effect on profit = variance for revenue, -variance for an expense (positive = helps profit)
  //   net profit = revenue - expenses; profit variance = actual profit - budget profit = sum of the effects;
  //   its % is divided by the size of the budget profit (so a budgeted loss still gives a sensible sign)
  // A line is flagged when |variance %| >= the threshold, or when it had no budget but some actual.
  var MAX = 15;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var EPS = 1e-9;
  var DEFAULTS = { threshold: 10, lines: [
    { name: 'Product sales', type: 'revenue', budget: 50000, actual: 46500 },
    { name: 'Service income', type: 'revenue', budget: 8000, actual: 9200 },
    { name: 'Cost of goods sold', type: 'expense', budget: 20000, actual: 18600 },
    { name: 'Wages', type: 'expense', budget: 15000, actual: 15800 },
    { name: 'Rent', type: 'expense', budget: 4000, actual: 4000 },
    { name: 'Marketing', type: 'expense', budget: 2500, actual: 3100 },
    { name: 'Utilities', type: 'expense', budget: 900, actual: 840 }
  ] };
  function status(effect) { return Math.abs(effect) < EPS ? 'on budget' : effect > 0 ? 'favourable' : 'unfavourable'; }
  function pctOf(v, base) { return Math.abs(base) > EPS ? v / Math.abs(base) * 100 : null; }
  function group(rows, type) {
    var b = 0, a = 0; rows.forEach(function (r) { if (r.type === type) { b += r.budget; a += r.actual; } });
    var v = a - b; return { budget: b, actual: a, variance: v, pct: pctOf(v, b), status: status(type === 'revenue' ? v : -v) };
  }
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], th = num(input.threshold);
    if (th === null) th = 0;
    if (!(th >= 0)) errors.push('threshold');
    (input.lines || []).slice(0, MAX).forEach(function (l, i) {
      l = l || {}; var b = num(l.budget), a = num(l.actual);
      if (b === null && a === null) return; // empty row
      if (b === null || !(b >= 0) || a === null || !(a >= 0)) { errors.push('line' + (i + 1)); return; }
      var type = l.type === 'revenue' ? 'revenue' : 'expense', v = a - b, effect = type === 'revenue' ? v : 0 - v, pct = pctOf(v, b);
      rows.push({ row: i + 1, name: String(l.name || '').trim() || 'Line ' + (i + 1), type: type, budget: b, actual: a, variance: v, pct: pct,
        effect: effect, status: status(effect), flagged: Math.abs(v) > EPS && (pct === null || (th > 0 && Math.abs(pct) >= th - EPS)) });
    });
    if (!errors.length && !rows.length) errors.push('lines');
    if (errors.length) return { valid: false, errors: errors };
    var rev = group(rows, 'revenue'), exp = group(rows, 'expense');
    var pb = rev.budget - exp.budget, pa = rev.actual - exp.actual, pv = pa - pb;
    var profit = { budget: pb, actual: pa, variance: pv, pct: pctOf(pv, pb), status: status(pv),
      effects: rows.reduce(function (s, r) { return s + r.effect; }, 0) };
    var flagged = rows.filter(function (r) { return r.flagged; });
    var fav = rows.filter(function (r) { return r.status === 'favourable'; }).reduce(function (s, r) { return s + r.effect; }, 0);
    var unf = rows.filter(function (r) { return r.status === 'unfavourable'; }).reduce(function (s, r) { return s + r.effect; }, 0);
    return { valid: true, errors: [], threshold: th, lines: rows, revenue: rev, expense: exp, profit: profit, flagged: flagged,
      favourableTotal: fav, unfavourableTotal: unf };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BudgetVarianceCalc = api;
})(this);
