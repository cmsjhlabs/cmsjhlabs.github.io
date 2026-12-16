(function (root) {
  // Weighted performance review score on a 1-5 scale for up to 10 competencies:
  //   weighted score = SUM(weight x score) / SUM(weights)  (= SUMPRODUCT / 100 when the weights total 100%)
  //   if the weights do not total 100%, they are normalised (each weight / total weight) and a note is shown
  //   rating band = the highest band whose "from" score is at or below the weighted score (user-editable)
  //   comparison = weighted score - team average (optional)
  var MAX = 10, MAXB = 6, LO = 1, HI = 5, EPS = 1e-9;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { teamAverage: 3.6, items: [
    { name: 'Job knowledge', weight: 20, score: 4 }, { name: 'Quality of work', weight: 25, score: 3.5 },
    { name: 'Productivity', weight: 15, score: 4 }, { name: 'Communication', weight: 15, score: 3 },
    { name: 'Teamwork', weight: 10, score: 5 }, { name: 'Goal achievement', weight: 15, score: 4 }],
    bands: [{ label: 'Outstanding', from: 4.5 }, { label: 'Exceeds expectations', from: 3.75 }, { label: 'Meets expectations', from: 3 },
      { label: 'Partly meets expectations', from: 2 }, { label: 'Below expectations', from: 1 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], bands = [];
    (input.items || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var w = num(x.weight), s = num(x.score);
      if (w === null && s === null && blank(x.name)) return; // empty row
      if (w === null || !(w >= 0 && w <= 1000) || !(s >= LO && s <= HI)) { errors.push('item' + (i + 1)); return; }
      rows.push({ row: i + 1, name: String(x.name || '').trim() || 'Competency ' + (i + 1), weight: w, score: s });
    });
    (input.bands || []).slice(0, MAXB).forEach(function (b, i) {
      b = b || {}; var f = num(b.from);
      if (f === null && blank(b.label)) return;
      if (blank(b.label) || !(f >= LO && f <= HI)) { errors.push('band' + (i + 1)); return; }
      bands.push({ row: i + 1, label: String(b.label).trim(), from: f });
    });
    var seen = {}; bands.forEach(function (b) { if (seen[b.from]) errors.push('bandDup'); seen[b.from] = 1; });
    var team = num(input.teamAverage);
    if (team !== null && !(team >= LO && team <= HI)) errors.push('teamAverage');
    var wsum = rows.reduce(function (a, r) { return a + r.weight; }, 0);
    if (!errors.length && !rows.length) errors.push('items');
    else if (!errors.length && !(wsum > 0)) errors.push('weights');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var score = 0, simple = 0;
    rows.forEach(function (r) { r.share = r.weight / wsum * 100; r.points = r.weight / wsum * r.score; score += r.points; simple += r.score; });
    rows.forEach(function (r) { r.pctOfScore = r.points / score * 100; });
    simple /= rows.length;
    bands.sort(function (a, b) { return b.from - a.from; });
    var band = null; for (var i = 0; i < bands.length; i++) if (score + EPS >= bands[i].from) { band = bands[i]; break; }
    var top = rows.slice().sort(function (a, b) { return b.points - a.points || a.row - b.row; })[0];
    var low = rows.slice().sort(function (a, b) { return a.score - b.score || b.weight - a.weight || a.row - b.row; })[0];
    return { valid: true, errors: [], items: rows, count: rows.length, weightTotal: wsum, normalised: Math.abs(wsum - 100) > 1e-6,
      score: score, pctOfMax: score / HI * 100, simpleAverage: simple, bands: bands, band: band ? band.label : null, bandFrom: band ? band.from : null,
      nextBand: (function () { for (var j = bands.length - 1; j >= 0; j--) if (bands[j].from > score + EPS) return { label: bands[j].label, from: bands[j].from, gap: bands[j].from - score }; return null; })(),
      teamAverage: team, vsTeam: team === null ? null : score - team, vsTeamPct: team === null ? null : (score - team) / team * 100,
      biggest: top.name, lowest: low.name };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, MAXB: MAXB, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PerfReviewCalc = api;
})(this);
