(function (root) {
  // Sales tax / VAT / GST collected vs paid for one period (an estimate; check your local rules):
  //   tax-inclusive amount (gross):  tax = gross x rate / (100 + rate),  net = gross - tax
  //   tax-exclusive amount (net):    tax = net x rate / 100,             gross = net + tax
  //   tax collected = tax on taxable sales,  tax paid (input credit) = tax on taxable purchases
  //   net tax = collected - paid:  above 0 is payable, below 0 is refundable, 0 is nil
  //   exempt / zero-rated sales carry no tax but are added to total sales (net)
  // The tax is worked out on the period totals and rounded to the cent. Money is handled in whole cents.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function rc(x) { return Math.round(x + (x >= 0 ? 1e-7 : -1e-7)); } // whole cents from a fractional cent figure
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { ratePct: 10, sales: 27500, salesMode: 'incl', purchases: 9000, purchMode: 'excl', exempt: 4000, price: 119.99, convMode: 'remove' };
  var MODES = { incl: 'tax-inclusive', excl: 'tax-exclusive' };
  // split an amount in cents into net, tax and gross (all cents)
  function split(c, rate, mode) {
    var tax = mode === 'incl' ? rc(c * rate / (100 + rate)) : rc(c * rate / 100);
    return mode === 'incl' ? { net: c - tax, tax: tax, gross: c } : { net: c, tax: tax, gross: c + tax };
  }
  // single price converter: add tax to a price, or remove it from a tax-inclusive price
  function convert(price, mode, ratePct) {
    var rate = num(ratePct), p = num(price);
    if (!(rate >= 0 && rate <= 100) || p === null || !(p >= 0)) return null;
    var s = split(cents(p), rate, mode === 'add' ? 'excl' : 'incl');
    return { mode: mode === 'add' ? 'add' : 'remove', net: s.net / 100, tax: s.tax / 100, gross: s.gross / 100 };
  }
  function calculate(input) {
    input = input || {};
    var errors = [], rate = num(input.ratePct), sm = input.salesMode || 'incl', pm = input.purchMode || 'excl';
    var sales = num(input.sales), purch = num(input.purchases), ex = num(input.exempt);
    if (sales === null) sales = 0; if (purch === null) purch = 0; if (ex === null) ex = 0;
    if (rate === null || !(rate >= 0 && rate <= 100)) errors.push('ratePct');
    if (!(sales >= 0)) errors.push('sales');
    if (!(purch >= 0)) errors.push('purchases');
    if (!(ex >= 0)) errors.push('exempt');
    if (!MODES[sm]) errors.push('salesMode');
    if (!MODES[pm]) errors.push('purchMode');
    if (errors.length) return { valid: false, errors: errors };
    var s = split(cents(sales), rate, sm), p = split(cents(purch), rate, pm), exC = cents(ex);
    var netTax = s.tax - p.tax, totalNet = s.net + exC;
    return { valid: true, errors: [], ratePct: rate, salesMode: sm, purchMode: pm,
      salesNet: s.net / 100, salesTax: s.tax / 100, salesGross: s.gross / 100,
      purchNet: p.net / 100, purchTax: p.tax / 100, purchGross: p.gross / 100,
      exempt: exC / 100, totalSalesNet: totalNet / 100,
      netTax: netTax / 100, amount: Math.abs(netTax) / 100, status: netTax > 0 ? 'payable' : netTax < 0 ? 'refundable' : 'nil',
      // net tax as a share of all sales before tax (incl. exempt); null when there are no sales
      netTaxPct: totalNet > 0 ? netTax / totalNet * 100 : null,
      taxablePct: totalNet > 0 ? s.net / totalNet * 100 : null,
      conversion: convert(input.price, input.convMode, rate) };
  }
  var api = { DEFAULTS: DEFAULTS, MODES: MODES, num: num, r2: r2, convert: convert, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SalesTaxCalc = api;
})(this);
