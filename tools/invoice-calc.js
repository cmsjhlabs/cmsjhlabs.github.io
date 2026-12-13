(function (root) {
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // items: [{qty, price}], taxPct: percent, discount: number, discountType: 'percent' | 'amount'
  // Discount is applied to the subtotal first, then tax on the discounted amount.
  function computeInvoice(opts) {
    var items = opts.items || [];
    var lines = items.map(function (it) { return round2(num(it.qty) * num(it.price)); });
    var subtotal = round2(lines.reduce(function (a, b) { return a + b; }, 0));
    var d = Math.max(0, num(opts.discount));
    var discountAmt = opts.discountType === 'amount' ? d : subtotal * d / 100;
    discountAmt = round2(Math.min(discountAmt, subtotal));
    var taxable = round2(subtotal - discountAmt);
    var tax = round2(taxable * Math.max(0, num(opts.taxPct)) / 100);
    var total = round2(taxable + tax);
    return { lines: lines, subtotal: subtotal, discountAmt: discountAmt, taxable: taxable, tax: tax, total: total };
  }
  var api = { computeInvoice: computeInvoice, round2: round2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.InvoiceCalc = api;
})(this);
