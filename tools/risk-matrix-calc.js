(function (root) {
  // 5x5 risk matrix for up to 15 risks:
  //   score = likelihood (1-5) x impact (1-5), so 1 to 25
  //   rating: Low below the Medium threshold, Medium from it, High from the High threshold, Critical from the Critical
  //   threshold (defaults 5, 10 and 15, so Low 1-4, Medium 5-9, High 10-14, Critical 15-25); thresholds are editable
  //   grid[l-1][i-1] = number of risks with likelihood l and impact i
  var MAX = 15, RATINGS = ['Low', 'Medium', 'High', 'Critical'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function lvl(x) { return x !== null && x >= 1 && x <= 5 && Math.floor(x) === x; }
  var DEFAULTS = { medium: 5, high: 10, critical: 15, risks: [
    { name: 'Key supplier delivers late', likelihood: 4, impact: 3 }, { name: 'Budget overrun', likelihood: 3, impact: 4 },
    { name: 'Key team member leaves', likelihood: 2, impact: 4 }, { name: 'Scope creep from change requests', likelihood: 4, impact: 4 },
    { name: 'Data loss from an IT failure', likelihood: 1, impact: 5 }, { name: 'New regulation changes the requirements', likelihood: 2, impact: 2 },
    { name: 'Software licence price rise', likelihood: 3, impact: 1 }, { name: 'Bad weather delays site work', likelihood: 3, impact: 3 }] };
  function rate(score, t) { return score >= t.critical ? 3 : score >= t.high ? 2 : score >= t.medium ? 1 : 0; }
  function calculate(input) {
    input = input || {};
    var errors = [], risks = [], t = {};
    ['medium', 'high', 'critical'].forEach(function (k) { var x = num(input[k]); t[k] = x === null ? DEFAULTS[k] : x; if (!(t[k] >= 2 && t[k] <= 25 && Math.floor(t[k]) === t[k])) errors.push(k); });
    if (!errors.length && !(t.medium < t.high && t.high < t.critical)) errors.push('order');
    (input.risks || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var l = num(x.likelihood), m = num(x.impact), name = String(x.name || '').trim();
      if (l === null && m === null && !name) return; // empty row
      if (!lvl(l) || !lvl(m)) { errors.push('risk' + (i + 1)); return; }
      risks.push({ row: i + 1, name: name || 'Risk ' + (i + 1), likelihood: l, impact: m, score: l * m });
    });
    if (!errors.length && !risks.length) errors.push('risks');
    if (errors.length) return { valid: false, errors: errors };
    var grid = [], counts = [0, 0, 0, 0], total = 0;
    for (var a = 0; a < 5; a++) grid.push([0, 0, 0, 0, 0]);
    risks.forEach(function (r) { r.level = rate(r.score, t); r.rating = RATINGS[r.level]; counts[r.level]++; grid[r.likelihood - 1][r.impact - 1]++; total += r.score; });
    var cells = []; // rating of each cell, same layout as grid
    for (var l = 1; l <= 5; l++) { var row = []; for (var m = 1; m <= 5; m++) row.push(RATINGS[rate(l * m, t)]); cells.push(row); }
    var ranked = risks.slice().sort(function (p, q) { return q.score - p.score || q.impact - p.impact || p.row - q.row; });
    return { valid: true, errors: [], thresholds: t, risks: risks, ranked: ranked, count: risks.length, grid: grid, cellRatings: cells,
      counts: { Low: counts[0], Medium: counts[1], High: counts[2], Critical: counts[3] }, total: total, average: total / risks.length, top: ranked[0] };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, RATINGS: RATINGS, num: num, r2: r2, rate: rate, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RiskMatrixCalc = api;
})(this);
