(function (root) {
  // Weighted decision matrix: up to 8 criteria and 6 options.
  //   each criterion has a weight (any positive numbers; they are scaled to add up to 100%)
  //   a criterion is scored either 1 to 5 by hand, or from an amount entered for each option:
  //     lower is better (price, days):   score = 5 x lowest amount / this amount  (the lowest gets 5)
  //     higher is better (warranty):     score = 5 x this amount / highest amount (the highest gets 5)
  //   weighted score = sum of (weight share x score), on the same 0 to 5 scale; % of maximum = weighted score / 5 x 100
  //   rank 1 = highest weighted score; equal scores share a rank
  var MAXC = 8, MAXO = 6, TOP = 5;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { options: ['Supplier A', 'Supplier B', 'Supplier C'], criteria: [
    { name: 'Price', weight: 40, type: 'low', values: [12000, 10000, 11000] },
    { name: 'Quality', weight: 30, type: 'score', values: [4, 3, 5] },
    { name: 'Delivery time', weight: 20, type: 'score', values: [3, 4, 3] },
    { name: 'Support', weight: 10, type: 'score', values: [5, 2, 3] }] };
  var EXAMPLE_DAYS = { options: ['Supplier A', 'Supplier B', 'Supplier C'], criteria: [
    { name: 'Price', weight: 40, type: 'low', values: [12000, 10000, 11000] },
    { name: 'Quality', weight: 30, type: 'score', values: [4, 3, 5] },
    { name: 'Lead time (days)', weight: 20, type: 'low', values: [14, 10, 21] },
    { name: 'Warranty (years)', weight: 10, type: 'high', values: [2, 1, 3] }] };
  function calculate(input) {
    input = input || {};
    var errors = [], names = (input.options || []).slice(0, MAXO), crit = [];
    var raw = (input.criteria || []).slice(0, MAXC);
    // an option column is in use if it has a name or any value in an in-use criterion
    var used = [];
    for (var o = 0; o < MAXO; o++) {
      var u = !blank(names[o]);
      raw.forEach(function (c) { if (c && !blank(num(c.weight)) && !blank((c.values || [])[o])) u = true; });
      used.push(u);
    }
    raw.forEach(function (c, i) {
      c = c || {}; var w = num(c.weight);
      if (w === null) return; // no weight: row not in use
      var type = c.type === 'low' || c.type === 'high' ? c.type : 'score';
      if (!(w >= 0)) { errors.push('weight' + (i + 1)); return; }
      var vals = [], bad = false;
      for (var o = 0; o < MAXO; o++) {
        if (!used[o]) { vals.push(null); continue; }
        var v = num((c.values || [])[o]);
        if (v === null || (type === 'score' ? !(v >= 1 && v <= TOP) : !(v > 0))) { bad = true; errors.push('cell' + (i + 1) + '_' + (o + 1)); }
        vals.push(v);
      }
      if (!bad) crit.push({ row: i + 1, name: String(c.name || '').trim() || 'Criterion ' + (i + 1), weight: w, type: type, values: vals });
    });
    if (!errors.length && !crit.length) errors.push('criteria');
    var nOpt = used.filter(Boolean).length;
    if (!errors.length && !nOpt) errors.push('options');
    var wsum = crit.reduce(function (s, c) { return s + c.weight; }, 0);
    if (!errors.length && !(wsum > 0)) errors.push('weights');
    if (errors.length) return { valid: false, errors: errors };
    crit.forEach(function (c) {
      var live = c.values.filter(function (v) { return v !== null; });
      var lo = Math.min.apply(null, live), hi = Math.max.apply(null, live);
      c.share = c.weight / wsum;
      c.scores = c.values.map(function (v) { return v === null ? null : c.type === 'low' ? TOP * lo / v : c.type === 'high' ? TOP * v / hi : v; });
    });
    var options = [];
    for (o = 0; o < MAXO; o++) {
      if (!used[o]) continue;
      var parts = crit.map(function (c) { return c.share * c.scores[o]; });
      var total = parts.reduce(function (s, x) { return s + x; }, 0);
      options.push({ col: o + 1, name: String(names[o] || '').trim() || 'Option ' + (o + 1), scores: crit.map(function (c) { return c.scores[o]; }), parts: parts, total: total, pct: total / TOP * 100 });
    }
    var eq = function (a, b) { return Math.abs(a - b) < 1e-9; };
    var sorted = options.slice().sort(function (a, b) { return b.total - a.total || a.col - b.col; });
    sorted.forEach(function (x, i) { x.rank = i > 0 && eq(x.total, sorted[i - 1].total) ? sorted[i - 1].rank : i + 1; });
    var winners = options.filter(function (x) { return x.rank === 1; });
    var second = sorted.filter(function (x) { return x.rank > 1; })[0] || null;
    return { valid: true, errors: [], criteria: crit, options: options, ranked: sorted, winners: winners, best: sorted[0], second: second,
      lead: second ? sorted[0].total - second.total : null, weightTotal: wsum, max: TOP };
  }
  var api = { DEFAULTS: DEFAULTS, EXAMPLE_DAYS: EXAMPLE_DAYS, MAXC: MAXC, MAXO: MAXO, TOP: TOP, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DecisionMatrixCalc = api;
})(this);
