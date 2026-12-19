(function (root) {
  // Plant nursery: margin per pot, margin after markdowns and losses, weeks of cover, reorder point and the price for a target margin (an estimate).
  //   cost per pot = plant cost + pot and potting mix;  full-price margin = price x (1 - card fee %) - cost per pot
  //   average selling price = price x (1 - markdown share % x markdown %);  net price = average price x (1 - card fee %)
  //   loss-adjusted cost = cost per pot / (1 - loss %)  (each pot sold also carries the cost of the plants that died or were binned)
  //   margin after losses = net price - loss-adjusted cost;  margin % = that / average selling price
  //   weeks of cover = units in stock / weekly unit sales (sellable cover uses units x (1 - loss %))
  //   reorder point = weekly unit sales x (lead time weeks + safety weeks)
  //   price for target margin = loss-adjusted cost / ((1 - share x markdown) x (1 - card fee % - target %))
  //   profit from stock on hand = units x (1 - loss %) x net price - units x cost per pot
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { plantCost: 2.4, potCost: 0.6, price: 12, units: 600, weeklySales: 50, lossPct: 8, markdownPct: 30, markdownSharePct: 15,
    cardFeePct: 1.5, leadWeeks: 3, safetyWeeks: 1, targetPct: 75 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; }, under = function (x) { return x >= 0 && x < 100; },
      weeks = function (x) { return x >= 0 && x <= 104; };
    get('plantCost', money); get('potCost', money); get('price', function (x) { return x > 0 && x <= 1e6; }, true);
    get('units', function (x) { return x >= 0 && x <= 1e7 && Math.floor(x) === x; }); get('weeklySales', function (x) { return x > 0 && x <= 1e6; }, true);
    get('lossPct', under); get('markdownPct', pct); get('markdownSharePct', pct); get('cardFeePct', under);
    get('leadWeeks', weeks); get('safetyWeeks', weeks); get('targetPct', under);
    if (errors.length) return { valid: false, errors: errors };
    var cost = v.plantCost + v.potCost, fee = v.cardFeePct / 100, keep = 1 - v.lossPct / 100, k = 1 - v.markdownSharePct / 100 * v.markdownPct / 100;
    var fullMargin = v.price * (1 - fee) - cost, avgPrice = v.price * k, netPrice = avgPrice * (1 - fee), lossCost = cost / keep - cost, adjCost = cost / keep;
    var after = netPrice - adjCost, mdPrice = v.price * (1 - v.markdownPct / 100), mdMargin = mdPrice * (1 - fee) - cost;
    var room = 1 - fee - v.targetPct / 100, target = room > 0 && k > 0 ? adjCost / (k * room) : null;
    var rop = v.weeklySales * (v.leadWeeks + v.safetyWeeks), sellable = v.units * keep;
    return { valid: true, errors: [], inputs: v,
      costPerPot: c(cost), cardFeeFull: c(v.price * fee), marginPerPot: c(fullMargin), marginPct: c(fullMargin / v.price * 100),
      markdownPrice: c(mdPrice), markdownMargin: c(mdMargin), avgPrice: c(avgPrice), cardFeeAvg: c(avgPrice * fee), netPrice: c(netPrice),
      lossCostPerSold: c(lossCost), adjustedCost: c(adjCost), marginAfterLosses: c(after), marginAfterLossesPct: avgPrice > 0 ? c(after / avgPrice * 100) : null,
      isLoss: after < -0.005, weeksCover: c(v.units / v.weeklySales), sellableUnits: c(sellable), sellableWeeksCover: c(sellable / v.weeklySales),
      reorderPoint: c(rop), weeksToReorder: v.units > rop ? c((v.units - rop) / v.weeklySales) : 0, reorderNow: v.units <= rop,
      targetPrice: target == null ? null : c(target), stockProfit: c(sellable * netPrice - v.units * cost), stockCost: c(v.units * cost),
      unitsLost: c(v.units - sellable) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NurseryCalc = api;
})(this);
