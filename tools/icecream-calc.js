(function (root) {
  // Ice cream shop: scoops per batch, cost per scoop, labour per scoop, margin and food cost % per single and double serve, profit per batch (an estimate).
  //   frozen litres = mix litres x (1 + overrun %); scoops = frozen litres x 1000 / scoop ml x (1 - waste and melt-off %)
  //   ice cream cost per scoop = (batch base cost + add-ins) / scoops
  //   labour per scoop = staff cost per hour / scoops served per labour hour
  //   single serve: 1 scoop + cone or cup + topping; double serve: 2 scoops + cone or cup + topping
  //   food cost % = (ice cream + cone or cup + topping) / price; margin = price - food cost - labour
  //   serves per batch = scoops / (1 + share of doubles); batch profit = serves x average margin
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { baseCost: 36, addinsCost: 12, mixLitres: 10, overrunPct: 25, scoopMl: 100, wastePct: 4,
    coneCost: 0.15, toppingCost: 0.25, singlePrice: 5, doublePrice: 8, doublePct: 50, staffPerHour: 25, scoopsPerHour: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; };
    get('baseCost', money); get('addinsCost', money); get('mixLitres', function (x) { return x > 0 && x <= 1e5; }, true); get('overrunPct', function (x) { return x >= 0 && x <= 300; });
    get('scoopMl', function (x) { return x > 0 && x <= 5000; }, true); get('wastePct', function (x) { return x >= 0 && x < 100; });
    get('coneCost', money); get('toppingCost', money); get('singlePrice', money); get('doublePrice', money); get('doublePct', function (x) { return x >= 0 && x <= 100; });
    get('staffPerHour', money); get('scoopsPerHour', function (x) { return x > 0 && x <= 10000; }, true);
    if (errors.length) return { valid: false, errors: errors };
    var frozen = v.mixLitres * (1 + v.overrunPct / 100), gross = frozen * 1000 / v.scoopMl, scoops = gross * (1 - v.wastePct / 100);
    var batch = v.baseCost + v.addinsCost, ic = batch / scoops, lab = v.staffPerHour / v.scoopsPerHour;
    var food1 = ic + v.coneCost + v.toppingCost, food2 = 2 * ic + v.coneCost + v.toppingCost;
    var m1 = v.singlePrice - food1 - lab, m2 = v.doublePrice - food2 - 2 * lab, d = v.doublePct / 100;
    var serves = scoops / (1 + d), singles = serves * (1 - d), doubles = serves * d;
    var rev = singles * v.singlePrice + doubles * v.doublePrice, extras = serves * (v.coneCost + v.toppingCost), labour = scoops * lab;
    var profit = rev - batch - extras - labour;
    function pctOf(a, p) { return p > 0 ? c(a / p * 100) : null; }
    return { valid: true, errors: [], inputs: v,
      frozenLitres: c(frozen), grossScoops: c(gross), scoopsLost: c(gross - scoops), scoopsPerBatch: c(scoops), batchCost: c(batch),
      costPerScoop: c(ic), labourPerScoop: c(lab), singleFoodCost: c(food1), doubleFoodCost: c(food2), singleCost: c(food1 + lab), doubleCost: c(food2 + 2 * lab),
      singleMargin: c(m1), doubleMargin: c(m2), singleFoodPct: pctOf(food1, v.singlePrice), doubleFoodPct: pctOf(food2, v.doublePrice),
      singleMarginPct: pctOf(m1, v.singlePrice), doubleMarginPct: pctOf(m2, v.doublePrice),
      servesPerBatch: c(serves), singles: c(singles), doubles: c(doubles), revenue: c(rev), extrasCost: c(extras), labourCost: c(labour),
      batchFoodPct: pctOf(batch + extras, rev), batchProfit: c(profit), profitPerLitre: c(profit / v.mixLitres), isLoss: profit < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IceCreamCalc = api;
})(this);
