(function (root) {
  // Small distillery cost per bottle and channel margin (an estimate). One batch.
  //   batch inputs = base ingredients + botanicals + yeast + energy
  //   bottles = litres produced at bottling strength x 1000 / bottle size ml, rounded down
  //   litres of pure alcohol (LPA) per bottle = bottle ml / 1000 x ABV %
  //   spirit cost per bottle = batch inputs / bottles; packaging = bottle + label + closure + carton share
  //   duty per bottle = LPA per bottle x duty rate per LPA (the rate is entered by the user; not tax advice)
  //   cost per bottle = spirit + packaging + duty
  //   margin per bottle by channel = price x (1 - channel fees %) - cost per bottle; margin % = margin / price
  //   wholesale price for a target margin = cost per bottle / (1 - wholesale fees % - target margin %)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { base: 900, botanicals: 150, yeast: 50, energy: 300, litres: 350, abv: 40, bottleMl: 700, bottle: 2.5, label: 0.6, closure: 0.9, carton: 0.5,
    dutyRate: 100, cellarPrice: 75, cellarFees: 2, wholesalePrice: 52, wholesaleFees: 10, targetMargin: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x < 100; };
    get('base', money); get('botanicals', money); get('yeast', money); get('energy', money);
    get('litres', function (x) { return x > 0 && x <= 1e7; }, true); get('abv', function (x) { return x > 0 && x <= 100; }, true); get('bottleMl', function (x) { return x >= 10 && x <= 5000; }, true);
    get('bottle', money); get('label', money); get('closure', money); get('carton', money); get('dutyRate', money);
    get('cellarPrice', money); get('cellarFees', pct); get('wholesalePrice', money); get('wholesaleFees', pct); get('targetMargin', pct);
    if (errors.indexOf('litres') < 0 && errors.indexOf('bottleMl') < 0 && Math.floor(v.litres * 1000 / v.bottleMl + 1e-9) < 1) errors.push('litres');
    if (errors.length) return { valid: false, errors: errors };
    var inputs = v.base + v.botanicals + v.yeast + v.energy, bottles = Math.floor(v.litres * 1000 / v.bottleMl + 1e-9);
    var lpa = v.bottleMl / 1000 * v.abv / 100, spirit = inputs / bottles, pack = v.bottle + v.label + v.closure + v.carton, duty = lpa * v.dutyRate;
    var cost = spirit + pack + duty;
    function ch(price, fees) { var net = price * (1 - fees / 100), m = net - cost; return { net: c(net), fees: c(price - net), margin: c(m), marginPct: price > 0 ? Math.round(m / price * 1000 + (m >= 0 ? 1e-7 : -1e-7)) / 10 : null }; }
    var cd = ch(v.cellarPrice, v.cellarFees), ws = ch(v.wholesalePrice, v.wholesaleFees), room = 1 - v.wholesaleFees / 100 - v.targetMargin / 100;
    return { valid: true, errors: [], inputs: v, batchInputs: c(inputs), bottles: bottles, leftoverMl: Math.round((v.litres * 1000 - bottles * v.bottleMl) * 100) / 100,
      lpaPerBottle: Math.round(lpa * 10000 + 1e-9) / 10000, lpaBatch: Math.round(bottles * lpa * 100) / 100,
      spiritPerBottle: c(spirit), packagingPerBottle: c(pack), dutyPerBottle: c(duty), costPerBottle: c(cost),
      dutyBatch: c(duty * bottles), costBatch: c(cost * bottles),
      cellar: cd, wholesale: ws, wholesaleNeeded: room > 0 ? c(cost / room) : null,
      cellarNeeded: (1 - v.cellarFees / 100 - v.targetMargin / 100) > 0 ? c(cost / (1 - v.cellarFees / 100 - v.targetMargin / 100)) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DistilleryCalc = api;
})(this);
