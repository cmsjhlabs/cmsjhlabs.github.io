(function (root) {
  // Weighted scorecard for up to 5 homes on up to 6 criteria (names and weights editable):
  //   weighted score out of 100 = sum(weight x score 1-5) / (sum of weights x 5) x 100; a weight of 0 leaves a criterion out
  //   price per area = price / size (m2 or sq ft, whichever you enter)
  //   value = score per 100,000 of price = score / price x 100,000; best value = the highest value among homes within budget
  //   (among all homes if none is within budget, or if no budget is entered); over budget when price > budget
  var MAXH = 5, CRITERIA = [['Location', 5], ['Commute', 4], ['Size and layout', 3], ['Condition', 3], ['Outdoor space', 2], ['Quiet / noise', 3]];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { budget: 500000, unit: 'm2', criteria: CRITERIA.map(function (c) { return { name: c[0], weight: c[1] }; }), homes: [
    { name: 'Elm Street', price: 450000, size: 120, scores: [4, 3, 4, 3, 4, 3] }, { name: 'Hill Road', price: 520000, size: 140, scores: [5, 4, 4, 4, 3, 4] },
    { name: 'Park Avenue', price: 390000, size: 95, scores: [3, 4, 2, 4, 2, 3] }] };
  function calculate(input) {
    input = input || {};
    var errors = [], budget = num(input.budget), unit = input.unit === 'sqft' ? 'sqft' : 'm2', crit = [], homes = [], wsum = 0;
    if (budget !== null && !(budget > 0)) errors.push('budget');
    (input.criteria || []).slice(0, CRITERIA.length).forEach(function (c, i) {
      c = c || {}; var w = num(c.weight); if (w === null) w = 0;
      if (!(w >= 0 && w <= 100)) errors.push('weight' + (i + 1));
      crit.push({ name: String(c.name || '').trim() || 'Criterion ' + (i + 1), weight: w }); if (w > 0) wsum += w;
    });
    if (!errors.length && !(wsum > 0)) errors.push('weights');
    (input.homes || []).slice(0, MAXH).forEach(function (h, i) {
      h = h || {}; var p = num(h.price), sz = num(h.size), sc = (h.scores || []).slice(0, crit.length).map(num), any = p !== null || sz !== null || sc.some(function (x) { return x !== null; });
      if (!any) return; // empty column
      var bad = p === null || !(p > 0) || (sz !== null && !(sz > 0));
      crit.forEach(function (c, j) { var x = sc[j]; if (c.weight > 0 && (x === null || x === undefined || !(x >= 1 && x <= 5))) bad = true; if (c.weight === 0 && x !== null && x !== undefined && !(x >= 1 && x <= 5)) bad = true; });
      if (bad) { errors.push('home' + (i + 1)); return; }
      homes.push({ col: i + 1, name: String(h.name || '').trim() || 'Home ' + (i + 1), price: p, size: sz, scores: sc });
    });
    if (!errors.length && !homes.length) errors.push('homes');
    if (errors.length) return { valid: false, errors: errors };
    var rows = homes.map(function (h) {
      var pts = 0; crit.forEach(function (c, j) { if (c.weight > 0) pts += c.weight * h.scores[j]; });
      var score = pts / (wsum * 5) * 100;
      return { col: h.col, name: h.name, price: h.price, size: h.size, scores: h.scores, points: pts, score: score, perArea: h.size === null ? null : h.price / h.size,
        value: score / h.price * 100000, overBudget: budget !== null && h.price > budget + 1e-9, rank: 0, bestValue: false, topScore: false };
    });
    var order = rows.slice().sort(function (a, b) { return b.score - a.score || a.price - b.price; });
    order.forEach(function (r, i) { r.rank = i + 1; });
    var pool = rows.filter(function (r) { return !r.overBudget; }); if (!pool.length) pool = rows;
    var best = pool.reduce(function (a, b) { return b.value > a.value + 1e-12 ? b : a; }); best.bestValue = true; order[0].topScore = true;
    return { valid: true, errors: [], budget: budget, unit: unit, criteria: crit, weightSum: wsum, maxPoints: wsum * 5, rows: rows, ranked: order, top: order[0], best: best,
      overBudget: rows.filter(function (r) { return r.overBudget; }).map(function (r) { return r.name; }), withinBudgetCount: rows.filter(function (r) { return !r.overBudget; }).length };
  }
  var api = { DEFAULTS: DEFAULTS, MAXH: MAXH, CRITERIA: CRITERIA, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HomeCompareCalc = api;
})(this);
