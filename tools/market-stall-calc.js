(function (root) {
  // Market stall and craft fair profit (up to 20 products sold on the day):
  //   revenue = qty x price x (1 - discount %);  cost of goods = qty x unit cost;  gross profit = revenue - cost of goods
  //   card fees = total revenue x share paid by card % x card fee %
  //   net profit = gross profit - stall fee - travel - card fees;  profit per hour = net profit / hours at the stall (incl. setup)
  //   margin after card fees = gross profit / revenue - card share % x card fee %
  //   break-even sales = (stall fee + travel) / margin after card fees  (the takings that cover the fixed costs of the day)
  // Money is rounded to the cent at each step.
  var MAX = 20;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { stallFee: 60, travel: 20, cardFee: 1.9, cardShare: 60, hours: 8, products: [
    { name: 'Beeswax candles', qty: 18, price: 15, cost: 4.5, discount: 0 },
    { name: 'Large soy candles', qty: 10, price: 28, cost: 9, discount: 10 },
    { name: 'Handmade soap', qty: 30, price: 7, cost: 1.8, discount: 0 },
    { name: 'Gift sets', qty: 6, price: 40, cost: 16, discount: 5 },
    { name: 'Lip balm', qty: 25, price: 5, cost: 1.2, discount: 0 },
    { name: 'Wax melts', qty: 14, price: 6, cost: 1.5, discount: 0 }] };
  // [min, max, value used when blank]
  var RULES = { stallFee: [0, 1e6, 0], travel: [0, 1e6, 0], cardFee: [0, 100, 0], cardShare: [0, 100, 0], hours: [0, 24 * 7, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, rows = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) x = r[2];
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    (input.products || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim(), q = num(a.qty), p = num(a.price), u = num(a.cost), d = num(a.discount);
      if (!name && q === null && p === null && u === null && d === null) return;
      if (q === null) q = 0; if (p === null) p = 0; if (u === null) u = 0; if (d === null) d = 0;
      if (!(q >= 0 && q <= 1e6) || !(p >= 0 && p <= 1e6) || !(u >= 0 && u <= 1e6) || !(d >= 0 && d <= 100)) { errors.push('product' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Product ' + (i + 1), qty: q, price: c(p), cost: u, discount: d });
    });
    if (!errors.length && !rows.length) errors.push('products');
    if (errors.length) return { valid: false, errors: errors };
    var T = { qty: 0, gross: 0, discount: 0, revenue: 0, cogs: 0, profit: 0 };
    var list = rows.map(function (r) {
      var gross = c(r.qty * r.price), revenue = c(r.qty * r.price * (1 - r.discount / 100)), cogs = c(r.qty * r.cost), profit = c(revenue - cogs);
      T.qty += r.qty; T.gross = c(T.gross + gross); T.discount = c(T.discount + gross - revenue); T.revenue = c(T.revenue + revenue); T.cogs = c(T.cogs + cogs); T.profit = c(T.profit + profit);
      return { row: r.row, name: r.name, qty: r.qty, price: r.price, cost: r.cost, discount: r.discount, gross: gross, revenue: revenue, cogs: cogs, profit: profit,
        margin: revenue > 0 ? Math.round(profit / revenue * 1000) / 10 : null, loss: profit < 0 };
    });
    list.forEach(function (o) { o.share = T.profit > 0 && o.profit > 0 ? Math.round(o.profit / T.profit * 1000) / 10 : 0; });
    var cardSales = c(T.revenue * v.cardShare / 100), cardFees = c(T.revenue * v.cardShare / 100 * v.cardFee / 100), fixed = c(v.stallFee + v.travel);
    var net = c(T.profit - fixed - cardFees), m = T.revenue > 0 ? T.profit / T.revenue - v.cardShare / 100 * v.cardFee / 100 : null;
    var be = m !== null && m > 0 ? c(fixed / m) : null, best = null;
    list.forEach(function (o) { if (best === null || o.profit > best.profit) best = o; });
    return { valid: true, errors: [], products: list, count: list.length, items: T.qty, gross: T.gross, discounts: T.discount, revenue: T.revenue, cogs: T.cogs, grossProfit: T.profit,
      margin: T.revenue > 0 ? Math.round(T.profit / T.revenue * 1000) / 10 : null, cardSales: cardSales, cardFees: cardFees, stallFee: c(v.stallFee), travel: c(v.travel), fixed: fixed,
      net: net, hours: v.hours, perHour: v.hours > 0 ? c(net / v.hours) : null, marginAfterCard: m === null ? null : Math.round(m * 1000) / 10,
      breakEven: be, aboveBreakEven: be === null ? null : c(T.revenue - be), covered: be !== null && T.revenue >= be,
      averageSale: T.qty > 0 ? c(T.revenue / T.qty) : null, best: best.name, losses: list.filter(function (o) { return o.loss; }).length };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MarketStallCalc = api;
})(this);
