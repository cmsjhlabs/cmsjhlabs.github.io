(function (root) {
  // Delivery app commission and menu item profit (an estimate from the figures entered).
  // Channels: Delivery app A, B, C and Direct orders. For each channel, per order of n items at menu price p:
  //   food sales = n x p;  promo = food sales x promo %;  net food = food sales - promo
  //   order value = net food + delivery fee charged to the customer (kept by you)
  //   commission = net food x commission %;  payment fee = order value x payment fee %;  plus the fixed fee per order
  //   cost of food = n x (food cost + packaging)
  //   profit per order = order value - commission - payment fee - fixed fee - cost of food - delivery cost you pay
  //   profit per item = profit per order / n;  margin = profit / order value
  //   effective commission % = (commission + payment fee + fixed fee) / order value
  //   price needed to match direct profit per order:
  //     p* = (direct profit - delivery fee x (1 - payment %) + fixed fee + cost of food + delivery cost) / (n x (1 - promo %) x (1 - commission % - payment %))
  // Money is rounded to the cent.
  var CHANNELS = ['Delivery app A', 'Delivery app B', 'Delivery app C', 'Direct'], FIELDS = ['commissionPct', 'fixedFee', 'paymentPct', 'promoPct', 'deliveryFee', 'deliveryCost'];
  var DIRECT = 3;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { menuPrice: 18, foodCost: 5.4, packaging: 0.6, itemsPerOrder: 2,
    channels: [{ commissionPct: 30, fixedFee: 0, paymentPct: 0, promoPct: 0, deliveryFee: 0, deliveryCost: 0 },
      { commissionPct: 25, fixedFee: 0.5, paymentPct: 2.5, promoPct: 10, deliveryFee: 0, deliveryCost: 0 },
      { commissionPct: 15, fixedFee: 0, paymentPct: 3, promoPct: 0, deliveryFee: 0, deliveryCost: 6 },
      { commissionPct: 0, fixedFee: 0, paymentPct: 2, promoPct: 0, deliveryFee: 5, deliveryCost: 6 }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; };
    get('menuPrice', function (x) { return x > 0 && x <= 1e6; }, true); get('foodCost', money); get('packaging', money);
    get('itemsPerOrder', function (x) { return x > 0 && x <= 1000; }, true);
    var ch = [], used = [];
    for (var i = 0; i < CHANNELS.length; i++) {
      var src = (input.channels || [])[i] || {}, o = { name: CHANNELS[i] }, empty = true;
      FIELDS.forEach(function (f) {
        var x = num(src[f]); if (x === null) x = 0; else empty = false;
        var ok = /Pct$/.test(f) ? x >= 0 && x < 100 : x >= 0 && x <= 1e6;
        if (!ok) errors.push('c' + i + '_' + f); o[f] = x;
      });
      if (o.commissionPct + o.paymentPct >= 100) errors.push('c' + i + '_fees');
      o.used = i === DIRECT || !empty; ch.push(o);
    }
    if (errors.length) return { valid: false, errors: errors };
    var n = v.itemsPerOrder, unitCost = v.foodCost + v.packaging;
    function profitAt(o, p) {
      var food = n * p, promo = food * o.promoPct / 100, net = food - promo, value = net + o.deliveryFee;
      var comm = net * o.commissionPct / 100, pay = value * o.paymentPct / 100, cogs = n * unitCost;
      return { food: food, promo: promo, value: value, comm: comm, pay: pay, cogs: cogs, profit: value - comm - pay - o.fixedFee - cogs - o.deliveryCost };
    }
    var directProfit = profitAt(ch[DIRECT], v.menuPrice).profit, rows = [];
    ch.forEach(function (o, i) {
      if (!o.used) return;
      var r = profitAt(o, v.menuPrice), fees = r.comm + r.pay + o.fixedFee;
      var denom = n * (1 - o.promoPct / 100) * (1 - (o.commissionPct + o.paymentPct) / 100);
      var need = (directProfit - o.deliveryFee * (1 - o.paymentPct / 100) + o.fixedFee + r.cogs + o.deliveryCost) / denom;
      rows.push({ index: i, name: o.name, direct: i === DIRECT, inputs: o,
        foodSales: c(r.food), promo: c(r.promo), orderValue: c(r.value), commission: c(r.comm), paymentFee: c(r.pay), fixedFee: c(o.fixedFee),
        channelFees: c(fees), foodCost: c(r.cogs), deliveryCost: c(o.deliveryCost),
        profitPerOrder: c(r.profit), profitPerItem: c(r.profit / n), isLoss: r.profit < -0.005,
        marginPct: r.value > 0 ? c(r.profit / r.value * 100) : null, effectiveCommissionPct: r.value > 0 ? c(fees / r.value * 100) : null,
        gapVsDirect: c(r.profit - directProfit), priceToMatchDirect: c(need), priceIncreasePct: c((need / v.menuPrice - 1) * 100) });
    });
    var apps = rows.filter(function (r) { return !r.direct; }), best = null, worst = null;
    apps.forEach(function (r) { if (!best || r.profitPerOrder > best.profitPerOrder) best = r; if (!worst || r.profitPerOrder < worst.profitPerOrder) worst = r; });
    return { valid: true, errors: [], inputs: v, rows: rows, direct: rows[rows.length - 1], best: best, worst: worst,
      foodCostPct: c(unitCost / v.menuPrice * 100), unitCost: c(unitCost) };
  }
  var api = { DEFAULTS: DEFAULTS, CHANNELS: CHANNELS, FIELDS: FIELDS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DeliveryAppCalc = api;
})(this);
