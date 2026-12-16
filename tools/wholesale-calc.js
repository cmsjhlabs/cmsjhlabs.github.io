(function (root) {
  // Wholesale price and margin calculator for makers and small brands (up to 20 products; an estimate):
  //   wholesale price = retail price x (1 - wholesale discount %), rounded UP to a multiple of the rounding step
  //   distributor price = wholesale price x (1 - distributor extra discount %), rounded UP the same way
  //   margin at a level = (price - unit cost) / price
  //   needed wholesale price = unit cost / (1 - target margin %), rounded UP; max discount = 1 - needed / retail
  //   keystone check: the retailer can at least double its cost, i.e. retail >= 2 x wholesale (retailer margin >= 50%)
  //   case price = wholesale price x units per case
  // Money is handled in cents; margins are rounded to 0.1 of a percentage point.
  var MAX = 20;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function up(x, step) { return (Math.ceil(x / step - 1e-9) + 0) * step; } // round UP to a multiple of step (in cents)
  function pct1(x) { return Math.round(x * 1000 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { wholesaleDisc: 50, distDisc: 25, target: 40, roundTo: 0.5, products: [
    { name: 'Ceramic mug', cost: 6.2, retail: 24, pack: 6 },
    { name: 'Scented candle', cost: 7.4, retail: 28, pack: 4 },
    { name: 'Canvas tote bag', cost: 11.5, retail: 32, pack: 1 },
    { name: 'Greeting card', cost: 1.1, retail: 5.5, pack: 12 },
    { name: 'Enamel pin', cost: 2.3, retail: 12, pack: 10 },
    { name: 'Art print', cost: 3.8, retail: 18, pack: 5 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var wd = num(input.wholesaleDisc), dd = num(input.distDisc), tg = num(input.target), rt = num(input.roundTo);
    if (wd === null) wd = 0; if (dd === null) dd = 0; if (tg === null) tg = 0; if (rt === null || rt === 0) rt = 0.01;
    if (!(wd >= 0 && wd < 100)) errors.push('wholesaleDisc');
    if (!(dd >= 0 && dd < 100)) errors.push('distDisc');
    if (!(tg >= 0 && tg < 100)) errors.push('target');
    if (!(rt >= 0.01 && rt <= 1000) || Math.abs(rt * 100 - Math.round(rt * 100)) > 1e-6) errors.push('roundTo');
    if (errors.length) return { valid: false, errors: errors };
    var step = Math.round(rt * 100);
    (input.products || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), c = num(x.cost), r = num(x.retail), p = num(x.pack);
      if (!name && c === null && r === null && blank(x.pack)) return; // an empty row
      if (p === null) p = 1;
      if (c === null || r === null || !(c >= 0 && c <= 1e9) || !(r > 0 && r <= 1e9) || !(p >= 1 && p <= 100000 && p === Math.floor(p))) { errors.push('prod' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Product ' + (i + 1), cost: c, retail: r, casePack: p });
    });
    if (!errors.length && !rows.length) errors.push('products');
    if (errors.length) return { valid: false, errors: errors };
    var T = { cost: 0, wholesale: 0, distributor: 0, below: 0, distBelow: 0, keystoneFail: 0 };
    rows.forEach(function (p) {
      var cc = cents(p.cost), rc = cents(p.retail);
      var wc = up(rc * (1 - wd / 100), step), dc = up(wc * (1 - dd / 100), step), nc = up(cc / (1 - tg / 100), step);
      p.wholesale = wc / 100; p.distributor = dc / 100;
      p.wholesaleProfit = (wc - cc) / 100; p.distributorProfit = (dc - cc) / 100;
      p.wholesaleMargin = wc > 0 ? pct1((wc - cc) / wc) : null;
      p.distributorMargin = dc > 0 ? pct1((dc - cc) / dc) : null;
      p.retailerMargin = pct1((rc - wc) / rc);
      p.keystone = rc >= 2 * wc; p.keystoneRetail = 2 * wc / 100;
      p.casePrice = wc * p.casePack / 100;
      // the margin test is done on exact cents: margin >= target  <=>  (price - cost) * 100 >= target * price
      p.wholesaleOk = (wc - cc) * 100 >= tg * wc - 1e-7;
      p.distributorOk = (dc - cc) * 100 >= tg * dc - 1e-7;
      p.needed = nc / 100;
      p.maxDiscount = nc <= rc ? pct1(1 - nc / rc) : null;
      p.status = p.wholesaleOk ? (p.distributorOk ? 'OK' : 'Distributor below target') : 'Below target';
      T.cost += cc; T.wholesale += wc; T.distributor += dc;
      if (!p.wholesaleOk) T.below++; if (!p.distributorOk) T.distBelow++; if (!p.keystone) T.keystoneFail++;
    });
    return { valid: true, errors: [], wholesaleDisc: wd, distDisc: dd, target: tg, roundTo: rt, products: rows, count: rows.length,
      totals: { cost: T.cost / 100, wholesale: T.wholesale / 100, distributor: T.distributor / 100,
        wholesaleMargin: T.wholesale > 0 ? pct1((T.wholesale - T.cost) / T.wholesale) : null,
        distributorMargin: T.distributor > 0 ? pct1((T.distributor - T.cost) / T.distributor) : null,
        below: T.below, distBelow: T.distBelow, keystoneFail: T.keystoneFail } };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WholesaleCalc = api;
})(this);
