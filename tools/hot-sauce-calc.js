(function (root) {
  // Small hot sauce maker cost per bottle and margin by channel (an estimate). One batch.
  //   ingredients = chillies + other produce + vinegar, salt and spices
  //   bottles = batch litres x 1000 x (1 - fill loss %) / bottle size ml, rounded down
  //   batch cost (before packaging) = ingredients + kitchen hire + labour hours x rate; per bottle = batch cost / bottles
  //   packaging per bottle = bottle + cap + label + shrink band; cost per bottle = batch share + packaging
  //   margin per bottle: direct = retail price - cost; wholesale = wholesale price - cost;
  //   consignment = retail price x (1 - commission %) - cost; margin % = margin / what you receive per bottle in that channel
  //   wholesale price for a target margin = cost per bottle / (1 - target margin %)
  //   consignment shelf price for the same margin on what you receive = cost / ((1 - commission %) x (1 - target %))
  // Money is rounded to the cent. Not food-safety advice.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { chillies: 70, produce: 40, pantry: 20, batchLitres: 40, bottleMl: 150, fillLossPct: 10, bottle: 0.8, cap: 0.15, label: 0.25, shrink: 0.05,
    kitchenHire: 150, labourHours: 8, labourRate: 25, retailPrice: 12, wholesalePrice: 7, commissionPct: 30, targetMargin: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x < 100; };
    get('chillies', money); get('produce', money); get('pantry', money);
    get('batchLitres', function (x) { return x > 0 && x <= 1e6; }, true); get('bottleMl', function (x) { return x >= 10 && x <= 5000; }, true); get('fillLossPct', pct);
    get('bottle', money); get('cap', money); get('label', money); get('shrink', money);
    get('kitchenHire', money); get('labourHours', function (x) { return x >= 0 && x <= 1e5; }); get('labourRate', money);
    get('retailPrice', money); get('wholesalePrice', money); get('commissionPct', pct); get('targetMargin', pct);
    var ok = errors.indexOf('batchLitres') < 0 && errors.indexOf('bottleMl') < 0 && errors.indexOf('fillLossPct') < 0;
    var filledMl = ok ? v.batchLitres * 1000 * (1 - v.fillLossPct / 100) : 0, bottles = ok ? Math.floor(filledMl / v.bottleMl + 1e-9) : 0;
    if (ok && bottles < 1) errors.push('batchLitres');
    if (errors.length) return { valid: false, errors: errors };
    var ingr = v.chillies + v.produce + v.pantry, labour = v.labourHours * v.labourRate, batch = ingr + v.kitchenHire + labour;
    var share = batch / bottles, pack = v.bottle + v.cap + v.label + v.shrink, cost = share + pack;
    function ch(price, net) { var m = net - cost; return { price: c(price), net: c(net), margin: c(m), marginPct: net > 0 ? p1(m / net * 100) : null, batch: c(m * bottles) }; }
    var t = 1 - v.targetMargin / 100;
    return { valid: true, errors: [], inputs: v, bottles: bottles, lossMl: Math.round((v.batchLitres * 1000 - bottles * v.bottleMl) * 100) / 100,
      ingredients: c(ingr), labour: c(labour), batchCost: c(batch), totalCost: c(cost * bottles),
      ingredientsPerBottle: c(ingr / bottles), kitchenPerBottle: c(v.kitchenHire / bottles), labourPerBottle: c(labour / bottles),
      batchPerBottle: c(share), packagingPerBottle: c(pack), costPerBottle: c(cost),
      direct: ch(v.retailPrice, v.retailPrice), wholesale: ch(v.wholesalePrice, v.wholesalePrice), consignment: ch(v.retailPrice, v.retailPrice * (1 - v.commissionPct / 100)),
      commission: c(v.retailPrice * v.commissionPct / 100),
      wholesaleNeeded: c(cost / t), consignmentRetailNeeded: (1 - v.commissionPct / 100) * t > 0 ? c(cost / ((1 - v.commissionPct / 100) * t)) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HotSauceCalc = api;
})(this);
