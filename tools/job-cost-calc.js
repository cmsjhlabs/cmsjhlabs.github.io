(function (root) {
  // Job cost variance for a contractor job, estimate vs actual by cost category, with a forecast final cost and margin:
  //   budget to date      = category estimate x % complete
  //   variance to date    = actual to date - budget to date            (positive = spending ahead of progress)
  //   forecast final cost = actual + estimate x (1 - % complete)       (method 'remaining': the rest goes to estimate)
  //                       = actual / % complete                        (method 'percent': the rest runs at the same rate)
  //   forecast variance   = forecast final - estimate                  (positive = over budget)
  //   forecast margin     = quote price - forecast final cost; margin % = forecast margin / quote price x 100
  //   a category (or the whole job) is flagged when its forecast variance is MORE than the warning threshold % of its estimate.
  // Money is handled in whole cents so totals add up exactly.
  var CATS = ['Labour', 'Materials', 'Subcontract', 'Equipment', 'Other'], MAX = CATS.length;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { quote: 48000, pctComplete: 60, method: 'remaining', threshold: 5, items: [
    { name: 'Labour', estimate: 14000, actual: 9600 }, { name: 'Materials', estimate: 12000, actual: 7800 },
    { name: 'Subcontract', estimate: 8000, actual: 4000 }, { name: 'Equipment', estimate: 3000, actual: 2100 },
    { name: 'Other', estimate: 1000, actual: 500 }] };
  // status of a forecast variance against the estimate: 'over' (beyond threshold), 'watch' (over, within threshold), 'ok'
  function status(varC, estC, thr) {
    if (varC <= 0) return 'ok';
    if (thr === null) return 'watch';
    return varC * 100 > thr * estC ? 'over' : 'watch';
  }
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var quote = num(input.quote), pct = num(input.pctComplete), thr = num(input.threshold), method = input.method || 'remaining';
    if (quote === null || !(quote > 0)) errors.push('quote');
    if (pct === null || !(pct >= 0 && pct <= 100)) errors.push('pctComplete');
    if (thr !== null && !(thr >= 0 && thr <= 1000)) errors.push('threshold');
    if (method !== 'remaining' && method !== 'percent') errors.push('method');
    else if (method === 'percent' && pct === 0) errors.push('percentZero');
    (input.items || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var e = num(x.estimate), a = num(x.actual);
      if (e === null && a === null) return; // empty row (a name on its own is ignored)
      if (e === null) e = 0; if (a === null) a = 0;
      if (!(e >= 0) || !(a >= 0)) { errors.push('item' + (i + 1)); return; }
      rows.push({ row: i + 1, name: String(x.name || '').trim() || CATS[i] || 'Category ' + (i + 1), estimate: e, actual: a });
    });
    var estTotal = rows.reduce(function (s, r) { return s + cents(r.estimate); }, 0);
    if (!errors.length && !(estTotal > 0)) errors.push('items');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var p = pct / 100, T = { est: 0, btd: 0, act: 0, fc: 0 };
    rows.forEach(function (r) {
      var e = cents(r.estimate), a = cents(r.actual), b = Math.round(e * p), f = method === 'percent' ? (p > 0 ? Math.round(a / p) : a) : a + Math.round(e * (1 - p));
      r.budgetToDate = b / 100; r.varianceToDate = (a - b) / 100; r.forecast = f / 100; r.remaining = (f - a) / 100;
      r.variance = (f - e) / 100; r.variancePct = e > 0 ? (f - e) / e * 100 : null; r.status = e > 0 ? status(f - e, e, thr) : (f > 0 ? 'over' : 'ok');
      r.spentPct = e > 0 ? a / e * 100 : null;
      T.est += e; T.btd += b; T.act += a; T.fc += f;
    });
    var q = cents(quote), m = q - T.fc, em = q - T.est;
    var flagged = rows.filter(function (r) { return r.status === 'over'; }).map(function (r) { return r.name; });
    var worst = rows.slice().sort(function (a, b) { return b.variance - a.variance || a.row - b.row; })[0];
    return { valid: true, errors: [], method: method, pctComplete: pct, threshold: thr, quote: q / 100, items: rows, count: rows.length,
      estimate: T.est / 100, budgetToDate: T.btd / 100, actual: T.act / 100, varianceToDate: (T.act - T.btd) / 100,
      forecast: T.fc / 100, remaining: (T.fc - T.act) / 100, variance: (T.fc - T.est) / 100, variancePct: (T.fc - T.est) / T.est * 100,
      status: status(T.fc - T.est, T.est, thr), flagged: flagged, worst: worst.variance > 0 ? worst.name : null,
      estMargin: em / 100, estMarginPct: em / q * 100, margin: m / 100, marginPct: m / q * 100, marginChange: (m - em) / 100, marginChangePts: (m - em) / q * 100,
      spentPct: T.act / T.est * 100 };
  }
  var api = { DEFAULTS: DEFAULTS, CATS: CATS, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.JobCostCalc = api;
})(this);
