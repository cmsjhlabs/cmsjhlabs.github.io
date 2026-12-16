(function (root) {
  // Petty cash reconciliation (imprest system):
  //   expected cash = opening cash + top-ups - spending (receipts and vouchers)
  //   counted cash  = sum of denomination x count (worked in cents to avoid rounding drift)
  //   variance      = counted - expected: 0 = BALANCED, negative = SHORT, positive = OVER
  //   top-up to restore the float = float - counted cash (0 if the tin already holds the float or more)
  var MAX = 15, EPS = 0.005;
  var DENOMS = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100); }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var COUNTS = [0, 2, 3, 1, 2, 2, 1, 1, 0, 0, 1];
  var DEFAULTS = { float: 500, opening: 500, topUps: 0, spent: 312.45,
    denoms: DENOMS.map(function (d, i) { return { value: d, count: COUNTS[i] }; }) };
  function calculate(input) {
    input = input || {};
    var errors = [], fl = num(input.float), op = num(input.opening), tu = num(input.topUps), sp = num(input.spent);
    if (!(fl > 0)) errors.push('float');
    if (op === null) op = fl > 0 ? fl : 0; // blank opening cash = the float
    if (!(op >= 0)) errors.push('opening');
    if (tu === null) tu = 0; if (!(tu >= 0)) errors.push('topUps');
    if (sp === null) sp = 0; if (!(sp >= 0)) errors.push('spent');
    var rows = [], countedC = 0, pieces = 0;
    (input.denoms || []).slice(0, MAX).forEach(function (d, i) {
      d = d || {}; var v = num(d.value), c = num(d.count);
      if (v === null && c === null) return; // empty row
      if (c === null) c = 0;
      if (!(v > 0) || !(c >= 0) || Math.floor(c) !== c) { errors.push('den' + (i + 1)); return; }
      var sub = cents(v) * c; countedC += sub; pieces += c;
      rows.push({ row: i + 1, value: v, count: c, subtotal: sub / 100 });
    });
    if (!errors.length && !rows.length) errors.push('denoms');
    if (errors.length) return { valid: false, errors: errors };
    var expectedC = cents(op) + cents(tu) - cents(sp), varianceC = countedC - expectedC;
    var expected = expectedC / 100, counted = countedC / 100, variance = varianceC / 100;
    var status = Math.abs(variance) < EPS ? 'BALANCED' : variance < 0 ? 'SHORT' : 'OVER';
    var restoreC = cents(fl) - countedC;
    rows.forEach(function (r) { r.share = counted > 0 ? r.subtotal / counted * 100 : 0; });
    return { valid: true, errors: [], float: fl, opening: op, topUps: tu, spent: sp, rows: rows, pieces: pieces,
      expected: expected, counted: counted, variance: variance, status: status,
      variancePct: expected > 0 ? variance / expected * 100 : null,
      topUp: Math.max(0, restoreC) / 100, excess: Math.max(0, -restoreC) / 100,
      expectedNegative: expectedC < 0, accounted: (countedC + cents(sp)) / 100 };
  }
  var api = { DEFAULTS: DEFAULTS, DENOMS: DENOMS, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PettyCashCalc = api;
})(this);
