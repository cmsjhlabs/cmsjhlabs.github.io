(function (root) {
  // Golf handicap index estimator (unofficial estimate, World Handicap System style):
  //   score differential = (113 / slope) x (adjusted gross score - course rating), rounded to 1 decimal
  //   with 3-20 rounds, average the lowest N differentials and add the adjustment from TABLE, rounded to 1 decimal (54.0 at most)
  //   course handicap = index x slope / 113 + (course rating - par), rounded to a whole number
  //   (the playing conditions calculation, exceptional score reduction and cap rules of an official index are not applied)
  var MAX = 20, MAX_INDEX = 54;
  // rounds counted -> [lowest differentials used, adjustment]
  var TABLE = { 3: [1, -2], 4: [1, -1], 5: [1, 0], 6: [2, -1], 7: [2, 0], 8: [2, 0], 9: [3, 0], 10: [3, 0], 11: [3, 0], 12: [4, 0], 13: [4, 0], 14: [4, 0],
    15: [5, 0], 16: [5, 0], 17: [6, 0], 18: [6, 0], 19: [7, 0], 20: [8, 0] };
  var A = [71.2, 128], B = [69.8, 121];
  var DEFAULTS = { rating: 71.2, slope: 128, par: 72, rounds: [[92, A], [88, B], [95, A], [90, A], [86, B], [93, B], [89, A], [91, B], [87, A], [94, B]]
    .map(function (x) { return { score: x[0], rating: x[1][0], slope: x[1][1] }; }) };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function okRating(x) { return x !== null && x >= 20 && x <= 90; }
  function okSlope(x) { return x !== null && x >= 55 && x <= 155; }
  function differential(score, rating, slope) { return r1(113 / slope * (score - rating)); }
  function calculate(input) {
    input = input || {};
    var errors = [], rounds = [], rating = num(input.rating), slope = num(input.slope), par = num(input.par);
    (input.rounds || []).slice(0, MAX).forEach(function (g, i) {
      g = g || {};
      var s = num(g.score), cr = num(g.rating), sl = num(g.slope);
      if (s === null && cr === null && sl === null) return;
      if (!(s !== null && s >= 18 && s <= 200 && Math.floor(s) === s && okRating(cr) && okSlope(sl))) { errors.push('round' + (i + 1)); return; }
      rounds.push({ row: i + 1, score: s, rating: cr, slope: sl, diff: differential(s, cr, sl), used: false });
    });
    var course = !(rating === null && slope === null && par === null);
    if (course) {
      if (!okRating(rating)) errors.push('rating');
      if (!okSlope(slope)) errors.push('slope');
      if (!(par !== null && par >= 27 && par <= 90 && Math.floor(par) === par)) errors.push('par');
    }
    if (errors.length) return { valid: false, errors: errors };
    var n = rounds.length, rule = TABLE[n] || null, index = null, used = [], avgLow = null;
    if (rule) {
      used = rounds.slice().sort(function (a, b) { return a.diff - b.diff || a.row - b.row; }).slice(0, rule[0]);
      used.forEach(function (r) { r.used = true; });
      avgLow = used.reduce(function (s, r) { return s + r.diff; }, 0) / rule[0];
      index = Math.min(MAX_INDEX, r1(avgLow + rule[1]));
    }
    var ch = null, chExact = null;
    if (index !== null && course) { chExact = r2(index * slope / 113 + (rating - par)); ch = Math.round(chExact); }
    var sumS = rounds.reduce(function (s, r) { return s + r.score; }, 0), sumD = rounds.reduce(function (s, r) { return s + r.diff; }, 0);
    var best = rounds.slice().sort(function (a, b) { return a.diff - b.diff || a.row - b.row; })[0] || null;
    return { valid: true, errors: [], rounds: rounds, count: n, used: rule ? rule[0] : 0, adjustment: rule ? rule[1] : null, needMore: n < 3 ? 3 - n : 0,
      avgLowest: avgLow === null ? null : r2(avgLow), index: index, capped: avgLow !== null && r1(avgLow + rule[1]) > MAX_INDEX,
      avgScore: n ? r2(sumS / n) : null, avgDiff: n ? r2(sumD / n) : null, best: best, bestScore: n ? Math.min.apply(null, rounds.map(function (r) { return r.score; })) : null,
      course: course ? { rating: rating, slope: slope, par: par } : null, courseHandicap: ch, courseHandicapExact: chExact,
      target: ch === null ? null : par + ch };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, TABLE: TABLE, num: num, differential: differential, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GolfCalc = api;
})(this);
