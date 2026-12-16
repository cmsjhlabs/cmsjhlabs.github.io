(function (root) {
  // Daily cash up / till count (end-of-day till reconciliation):
  //   counted cash   = sum of denomination x count (worked in cents to avoid rounding drift)
  //   expected cash  = opening float + cash sales - cash paid out of the till
  //   variance       = counted - expected: within +/- tolerance = BALANCED, below = SHORT, above = OVER
  //   amount to bank = counted - float (what leaves the till so the next day starts with the float)
  //   bank / keep    = the bank amount is made from the largest notes first, so the smaller notes and coins
  //                    (the change a till needs) stay in the drawer as the float
  var MAX = 15;
  var DENOMS = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05];
  var COUNTS = [5, 6, 12, 9, 14, 20, 25, 22, 30, 15, 9];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100); }
  var DEFAULTS = { float: 200, cashSales: 1146.85, payouts: 62.5, tolerance: 1,
    denoms: DENOMS.map(function (d, i) { return { value: d, count: COUNTS[i] }; }) };
  function calculate(input) {
    input = input || {};
    var errors = [], fl = num(input.float), cs = num(input.cashSales), po = num(input.payouts), tol = num(input.tolerance);
    if (fl === null) fl = 0; if (!(fl >= 0)) errors.push('float');
    if (cs === null) cs = 0; if (!(cs >= 0)) errors.push('cashSales');
    if (po === null) po = 0; if (!(po >= 0)) errors.push('payouts');
    if (tol === null) tol = 0; if (!(tol >= 0)) errors.push('tolerance');
    var rows = [], countedC = 0, pieces = 0;
    (input.denoms || []).slice(0, MAX).forEach(function (d, i) {
      d = d || {}; var v = num(d.value), c = num(d.count);
      if (v === null && c === null) return; // empty row
      if (c === null) c = 0;
      if (!(v > 0) || !(c >= 0) || Math.floor(c) !== c || cents(v) <= 0) { errors.push('den' + (i + 1)); return; }
      var sub = cents(v) * c; countedC += sub; pieces += c;
      rows.push({ row: i + 1, value: v, vc: cents(v), count: c, subtotal: sub / 100 });
    });
    if (!errors.length && !rows.length) errors.push('denoms');
    if (errors.length) return { valid: false, errors: errors };
    var expectedC = cents(fl) + cents(cs) - cents(po), varianceC = countedC - expectedC, tolC = cents(tol);
    var status = Math.abs(varianceC) <= tolC ? 'BALANCED' : varianceC < 0 ? 'SHORT' : 'OVER';
    // amount to bank: everything above the float; if the till holds less than the float, nothing is banked
    var bankC = Math.max(0, countedC - cents(fl)), floatShortC = Math.max(0, cents(fl) - countedC);
    // split: bank the largest denominations first (greedy, limited by the counts); the rest stays as the float
    var order = rows.slice().sort(function (a, b) { return b.vc - a.vc; }), left = bankC;
    order.forEach(function (r) { var k = Math.min(r.count, Math.floor(left / r.vc)); r.bank = k; r.keep = r.count - k; left -= k * r.vc; });
    var bankMadeC = bankC - left, keepC = countedC - bankMadeC;
    var split = order.map(function (r) { return { row: r.row, value: r.value, count: r.count, bank: r.bank, keep: r.keep, bankAmount: r.bank * r.vc / 100, keepAmount: r.keep * r.vc / 100 }; });
    rows.forEach(function (r) { delete r.vc; delete r.bank; delete r.keep; });
    return { valid: true, errors: [], float: fl, cashSales: cs, payouts: po, tolerance: tol, rows: rows, pieces: pieces,
      expected: expectedC / 100, counted: countedC / 100, variance: varianceC / 100, status: status,
      variancePct: cs > 0 ? varianceC / cents(cs) * 100 : null,
      toBank: bankC / 100, bankMade: bankMadeC / 100, keep: keepC / 100, exact: left === 0, unmatched: left / 100,
      floatShort: floatShortC / 100, expectedBank: Math.max(0, expectedC - cents(fl)) / 100, split: split };
  }
  var api = { DEFAULTS: DEFAULTS, DENOMS: DENOMS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CashUpCalc = api;
})(this);
