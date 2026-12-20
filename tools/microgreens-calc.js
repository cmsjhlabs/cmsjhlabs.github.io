(function (root) {
  // Microgreens cost per tray and per 100 g, margin per tray by channel and trays to sow a week for a target profit (an estimate).
  //   seed = seed grams per tray / 1000 x seed cost per kg; labour = minutes per tray / 60 x hourly rate
  //   cost per tray sown = seed + growing medium + tray wear and cleaning + water and light energy + labour
  //   cost per harvested tray = cost per tray sown / (1 - failed trays %): failed trays are paid for by the good ones
  //   cost per 100 g = cost per harvested tray / (harvest grams / 100)
  //   retail: clamshell packs of pack grams; cost per 100 g = growing cost + clamshell cost / (pack grams / 100)
  //   restaurant: sold loose by weight (no packaging); subscription: box price / (box grams / 100) per 100 g, box packaging spread the same way
  //   margin per 100 g = price - cost; margin per tray = margin per 100 g x harvest grams / 100
  //   trays to sow a week = target weekly profit / margin per tray / (1 - failed %), rounded up
  // Money is rounded to the cent. Not food-safety advice.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function q3(x) { return Math.round(x * 1000 + 1e-7) / 1000; }
  var DEFAULTS = { seedG: 30, seedPerKg: 40, medium: 0.8, trayCost: 0.2, energy: 0.3, labourMin: 5, labourRate: 24, failPct: 10, harvestG: 250,
    packG: 50, packCost: 0.35, retailPrice: 8, restaurantPrice: 5, subPrice: 9, boxG: 125, boxPack: 0.5, targetProfit: 300 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, grams = function (x) { return x >= 1 && x <= 1e5; };
    get('seedG', function (x) { return x >= 0 && x <= 1e5; }); get('seedPerKg', money); get('medium', money); get('trayCost', money); get('energy', money);
    get('labourMin', function (x) { return x >= 0 && x <= 1440; }); get('labourRate', money); get('failPct', function (x) { return x >= 0 && x < 100; });
    get('harvestG', grams, true); get('packG', grams, true); get('packCost', money); get('retailPrice', money); get('restaurantPrice', money);
    get('subPrice', money); get('boxG', grams, true); get('boxPack', money); get('targetProfit', money);
    if (errors.length) return { valid: false, errors: errors };
    var seed = v.seedG / 1000 * v.seedPerKg, labour = v.labourMin / 60 * v.labourRate, sown = seed + v.medium + v.trayCost + v.energy + labour;
    var good = 1 - v.failPct / 100, perTray = sown / good, h = v.harvestG / 100, per100 = perTray / h;
    function ch(price100, pack100, units, unitG) {
      var cost = per100 + pack100, m = price100 - cost, mt = m * h;
      return { price: c(price100), cost: c(cost), margin: c(m), marginPct: price100 > 0 ? p1(m / price100 * 100) : null, perTray: c(mt),
        units: q3(units), unitPrice: c(price100 * unitG / 100), unitCost: c(cost * unitG / 100), unitMargin: c(m * unitG / 100),
        traysPerWeek: mt > 0 ? Math.ceil(v.targetProfit / mt / good - 1e-9) : null };
    }
    return { valid: true, errors: [], inputs: v, seed: c(seed), labour: c(labour), costPerTraySown: c(sown), costPerTray: c(perTray), costPer100: c(per100),
      seedYield: c(v.seedG > 0 ? v.harvestG / v.seedG : 0), failedCostPerTray: c(perTray - sown),
      retail: ch(v.retailPrice, v.packCost / (v.packG / 100), v.harvestG / v.packG, v.packG),
      restaurant: ch(v.restaurantPrice, 0, h, 100),
      subscription: ch(v.subPrice / (v.boxG / 100), v.boxPack / (v.boxG / 100), v.harvestG / v.boxG, v.boxG) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MicrogreensCalc = api;
})(this);
