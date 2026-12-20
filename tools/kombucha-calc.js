(function (root) {
  // Kombucha cost per litre, per bottle and per keg, margin per litre by pack and channel (an estimate). One batch.
  //   batch cost = tea + sugar + culture + flavouring + labour per batch
  //   litres to pack = batch litres x (1 - loss %); cost per litre = batch cost / litres to pack
  //   cost per bottle = cost per litre x bottle ml / 1000 + packaging per bottle (bottle or can, cap, label)
  //   cost per keg = cost per litre x keg litres + keg fill and cleaning cost per fill
  //   margin per unit = price - cost; margin per litre = margin / litres in the unit; margin % = margin / price
  //   bottles if the batch is all bottled = litres to pack x 1000 / bottle ml, rounded down; kegs = litres to pack / keg litres, rounded down
  //   the keg deposit is money held and refunded when the keg comes back: it is shown but never counted as revenue
  // Money is rounded to the cent. Not food-safety advice.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { tea: 6, sugar: 9, culture: 3, flavour: 12, labour: 60, batchLitres: 100, lossPct: 10, bottleMl: 330, bottlePack: 0.85,
    kegLitres: 20, kegFill: 6, retailPrice: 5.5, wholesalePrice: 3, kegPrice: 90, kegDeposit: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; };
    get('tea', money); get('sugar', money); get('culture', money); get('flavour', money); get('labour', money);
    get('batchLitres', function (x) { return x > 0 && x <= 1e6; }, true); get('lossPct', function (x) { return x >= 0 && x < 100; });
    get('bottleMl', function (x) { return x >= 50 && x <= 5000; }, true); get('bottlePack', money);
    get('kegLitres', function (x) { return x >= 1 && x <= 1000; }, true); get('kegFill', money);
    get('retailPrice', money); get('wholesalePrice', money); get('kegPrice', money); get('kegDeposit', money);
    var ok = errors.indexOf('batchLitres') < 0 && errors.indexOf('lossPct') < 0 && errors.indexOf('bottleMl') < 0;
    var litres = ok ? v.batchLitres * (1 - v.lossPct / 100) : 0;
    if (ok && litres * 1000 < v.bottleMl - 1e-9) errors.push('batchLitres');
    if (errors.length) return { valid: false, errors: errors };
    var ingr = v.tea + v.sugar + v.culture + v.flavour, batch = ingr + v.labour, perL = batch / litres;
    var bl = v.bottleMl / 1000, bottleCost = perL * bl + v.bottlePack, kegCost = perL * v.kegLitres + v.kegFill;
    var bottles = Math.floor(litres * 1000 / v.bottleMl + 1e-9), kegs = Math.floor(litres / v.kegLitres + 1e-9);
    function ch(price, cost, l, units) { var m = price - cost; return { price: c(price), cost: c(cost), margin: c(m), perLitre: c(m / l), marginPct: price > 0 ? p1(m / price * 100) : null, units: units, batch: c(m * units) }; }
    return { valid: true, errors: [], inputs: v, litres: Math.round(litres * 1000) / 1000, lostLitres: Math.round((v.batchLitres - litres) * 1000) / 1000,
      ingredients: c(ingr), batchCost: c(batch), costPerLitre: c(perL), costPerBottle: c(bottleCost), costPerKeg: c(kegCost),
      bottleCostPerLitre: c(bottleCost / bl), kegCostPerLitre: c(kegCost / v.kegLitres), bottles: bottles, kegs: kegs,
      bottleRetail: ch(v.retailPrice, bottleCost, bl, bottles), bottleWholesale: ch(v.wholesalePrice, bottleCost, bl, bottles), keg: ch(v.kegPrice, kegCost, v.kegLitres, kegs),
      deposit: c(v.kegDeposit), cafeKegPayment: c(v.kegPrice + v.kegDeposit), depositsHeld: c(v.kegDeposit * kegs) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KombuchaCalc = api;
})(this);
