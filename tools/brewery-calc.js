(function (root) {
  // Small brewery: batch cost per litre and per pint, taproom margin per pint, wholesale margin per keg and batch profit (an estimate).
  //   batch cost = malt + hops + yeast + other ingredients + energy and water
  //   sellable litres = batch litres x (1 - packaging loss %);  excise = sellable litres x the per-litre rate you enter
  //   cost per litre = (batch cost + excise) / sellable litres;  cost per pint = cost per litre x pint ml / 1000
  //   taproom margin per pint = pint price - cost per pint;  keg cost = cost per litre x keg litres;  keg margin = keg price - keg cost
  //   taproom litres = sellable x taproom %; pints = those litres x 1000 / pint ml; wholesale kegs = the rest / keg litres
  //   batch profit = pints x pint price + kegs x keg price - batch cost - excise
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { batchLitres: 1000, malt: 900, hops: 450, yeast: 150, otherIngredients: 100, energyWater: 300, lossPct: 8, excisePerLitre: 0.5,
    pintMl: 500, pintPrice: 7, kegLitres: 50, kegPrice: 180, taproomPct: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('batchLitres', function (x) { return x > 0 && x <= 1e6; }, true); get('malt', money); get('hops', money); get('yeast', money); get('otherIngredients', money);
    get('energyWater', money); get('lossPct', function (x) { return x >= 0 && x < 100; }); get('excisePerLitre', function (x) { return x >= 0 && x <= 1000; });
    get('pintMl', function (x) { return x > 0 && x <= 5000; }, true); get('pintPrice', money);
    get('kegLitres', function (x) { return x > 0 && x <= 1000; }, true); get('kegPrice', money); get('taproomPct', function (x) { return x >= 0 && x <= 100; });
    if (errors.length) return { valid: false, errors: errors };
    var ingredients = v.malt + v.hops + v.yeast + v.otherIngredients, batchCost = ingredients + v.energyWater, sellable = v.batchLitres * (1 - v.lossPct / 100);
    var excise = sellable * v.excisePerLitre, total = batchCost + excise, perLitre = total / sellable, pint = perLitre * v.pintMl / 1000, keg = perLitre * v.kegLitres;
    var tapLitres = sellable * v.taproomPct / 100, wsLitres = sellable - tapLitres, pints = tapLitres * 1000 / v.pintMl, kegs = wsLitres / v.kegLitres;
    var tapRev = pints * v.pintPrice, wsRev = kegs * v.kegPrice, revenue = tapRev + wsRev, profit = revenue - total;
    return { valid: true, errors: [], inputs: v,
      ingredients: c(ingredients), batchCost: c(batchCost), sellableLitres: c(sellable), litresLost: c(v.batchLitres - sellable), excise: c(excise), totalCost: c(total),
      costPerLitreBeforeExcise: c(batchCost / sellable), costPerLitre: c(perLitre), costPerPint: c(pint), pintsPerBatch: c(sellable * 1000 / v.pintMl),
      pintMargin: c(v.pintPrice - pint), pintMarginPct: v.pintPrice > 0 ? c((v.pintPrice - pint) / v.pintPrice * 100) : null,
      kegCost: c(keg), kegMargin: c(v.kegPrice - keg), kegMarginPct: v.kegPrice > 0 ? c((v.kegPrice - keg) / v.kegPrice * 100) : null,
      taproomLitres: c(tapLitres), wholesaleLitres: c(wsLitres), taproomPints: c(pints), wholesaleKegs: c(kegs),
      taproomRevenue: c(tapRev), wholesaleRevenue: c(wsRev), revenue: c(revenue), batchProfit: c(profit), profitPerLitre: c(profit / sellable),
      isLoss: profit < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BreweryCalc = api;
})(this);
