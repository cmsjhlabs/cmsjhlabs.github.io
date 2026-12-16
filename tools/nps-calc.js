(function (root) {
  // Net Promoter Score from 0-10 answers to "How likely are you to recommend us?"
  //   promoters = 9-10, passives = 7-8, detractors = 0-6
  //   NPS = % promoters - % detractors (from -100 to +100)
  //   approximate 95% margin of error, in points: 1.96 x sqrt((p + d - (p - d)^2) / n) x 100, with p and d as proportions
  // Optional CSAT on a 1-5 scale: average score and % satisfied (4 or 5).
  var Z = 1.96, SMALL = 30;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function wholeCount(v) { var n = num(v); if (n === null) return 0; return n >= 0 && Math.floor(n) === n ? n : NaN; }
  // Parse a pasted list of scores: separated by spaces, commas, semicolons, tabs or new lines.
  function parseScores(text, lo, hi) {
    lo = lo === undefined ? 0 : lo; hi = hi === undefined ? 10 : hi;
    var counts = []; for (var i = lo; i <= hi; i++) counts.push(0);
    var bad = [], n = 0;
    String(text || '').split(/[\s,;]+/).forEach(function (t) {
      if (!t) return; var v = Number(t);
      if (isFinite(v) && Math.floor(v) === v && v >= lo && v <= hi) { counts[v - lo]++; n++; } else bad.push(t);
    });
    return { counts: counts, n: n, bad: bad };
  }
  var DEFAULTS = { mode: 'counts', counts: [1, 0, 1, 1, 2, 2, 3, 5, 10, 12, 13], list: '', csat: [2, 3, 5, 20, 10] };
  function calculate(input) {
    input = input || {};
    var errors = [], counts, bad = [];
    if (input.mode === 'list') { var p = parseScores(input.list, 0, 10); counts = p.counts; bad = p.bad; if (bad.length) errors.push('list'); }
    else {
      counts = []; for (var i = 0; i <= 10; i++) { var c = wholeCount((input.counts || [])[i]); if (isNaN(c)) errors.push('s' + i); counts.push(c); }
    }
    var csat = [], csatN = 0;
    for (var j = 0; j < 5; j++) { var k = wholeCount((input.csat || [])[j]); if (isNaN(k)) errors.push('c' + (j + 1)); else csatN += k; csat.push(k); }
    var n = errors.length ? 0 : counts.reduce(function (a, b) { return a + b; }, 0);
    if (!errors.length && n === 0) errors.push(input.mode === 'list' ? 'list' : 'counts');
    if (errors.length) return { valid: false, errors: errors, bad: bad };
    var pro = counts[9] + counts[10], pas = counts[7] + counts[8], det = n - pro - pas, sum = 0;
    counts.forEach(function (c, s) { sum += c * s; });
    var pp = pro / n, dp = det / n, nps = (pp - dp) * 100;
    var se = Math.sqrt(Math.max(0, pp + dp - (pp - dp) * (pp - dp)) / n) * 100, moe = Z * se;
    var out = { valid: true, errors: [], counts: counts, n: n, promoters: pro, passives: pas, detractors: det,
      promoterPct: pp * 100, passivePct: pas / n * 100, detractorPct: dp * 100, nps: nps, average: sum / n,
      se: se, margin: moe, low: Math.max(-100, nps - moe), high: Math.min(100, nps + moe), small: n < SMALL,
      csat: null };
    if (csatN > 0) {
      var cs = 0, sat = csat[3] + csat[4]; csat.forEach(function (c, s) { cs += c * (s + 1); });
      out.csat = { counts: csat, n: csatN, average: cs / csatN, satisfied: sat, satisfiedPct: sat / csatN * 100 };
    }
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, Z: Z, SMALL: SMALL, num: num, parseScores: parseScores, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NpsCalc = api;
})(this);
