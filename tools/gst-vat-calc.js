(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // Round to cents, half away from zero (with a small nudge for binary floating point).
  function r2(x) { var s = x < 0 ? -1 : 1; return s * Math.round(Math.abs(x) * 100 + 1e-7) / 100; }
  function rateOk(v) { var p = parseFloat(v); return String(v).trim() !== '' && isFinite(p) && p >= 0 && p <= 1000; }
  // Add tax: tax = net x rate. Remove tax: tax = gross x rate / (1 + rate) (for 10%: gross / 11).
  // Tax is rounded to cents and the other figure is worked out from it, so net + tax = gross exactly.
  function one(amount, ratePct, mode) {
    var a = num(amount), p = parseFloat(ratePct) / 100, tax;
    if (mode === 'remove') { tax = r2(a * p / (1 + p)); return { net: r2(a - tax), tax: tax, gross: r2(a) }; }
    tax = r2(a * p); return { net: r2(a), tax: tax, gross: r2(a + tax) };
  }
  // o: { amount, ratePct, mode: add|remove }
  function calc(o) {
    o = o || {};
    if (!rateOk(o.ratePct)) return { valid: false, errors: ['rate'] };
    var mode = o.mode === 'remove' ? 'remove' : 'add';
    var res = one(o.amount, o.ratePct, mode);
    res.valid = true; res.errors = []; res.mode = mode;
    var p = parseFloat(o.ratePct);
    res.fraction = p / (100 + p);           // share of a tax-inclusive price that is tax
    res.divisor = p > 0 ? (100 + p) / p : null; // gross / divisor = tax (11 for 10%)
    return res;
  }
  // Several amounts (array, or text with one amount per line; blank lines ignored). Each line is rounded, then totalled.
  function lines(o) {
    o = o || {};
    if (!rateOk(o.ratePct)) return { valid: false, errors: ['rate'] };
    var mode = o.mode === 'remove' ? 'remove' : 'add', raw = o.amounts, items = [], bad = [];
    if (typeof raw === 'string') raw = raw.split(/\r?\n/);
    (raw || []).forEach(function (v, i) {
      var s = String(v).replace(/[,\s$€£]/g, '');
      if (s === '') return;
      if (!isFinite(parseFloat(s)) || !/^-?\d*\.?\d+$/.test(s)) { bad.push(i + 1); return; }
      items.push(one(s, o.ratePct, mode));
    });
    var t = items.reduce(function (a, x) { return { net: a.net + x.net, tax: a.tax + x.tax, gross: a.gross + x.gross }; }, { net: 0, tax: 0, gross: 0 });
    return { valid: true, errors: [], mode: mode, items: items, badLines: bad, net: r2(t.net), tax: r2(t.tax), gross: r2(t.gross) };
  }
  var api = { round2: r2, calc: calc, lines: lines };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GstVatCalc = api;
})(this);
