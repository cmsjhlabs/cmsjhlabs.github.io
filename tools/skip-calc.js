(function (root) {
  // Skip bin and dumpster hire price and profit per hire (an estimate from the figures entered).
  //   tip cost = actual tonnes x tip fee per tonne
  //   transport = delivery and collection distance x truck cost per km;  driver = driver minutes / 60 x wage per hour
  //   fixed cost per hire = transport + driver + permit + bin depreciation per hire;  total cost = fixed cost + tip cost
  //   extra days = max(0, hire days - included days) x extra day fee;  overweight = max(0, actual - included tonnes) x overweight charge per tonne
  //   revenue = your base price + extra days + overweight;  profit = revenue - total cost;  margin % = profit / revenue
  //   price to quote for a target margin = (fixed cost + included tonnes x tip fee) / (1 - target margin %)  (the base price, before extras)
  //   break-even weight at the base price = (base price + extra days - fixed cost) / tip fee  (the load at which the base price alone covers costs if no overweight is charged)
  //   price per cubic metre (or yard) = base price / bin size
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { binSize: 6, hireDays: 7, includedDays: 7, extraDayFee: 15, includedTonnes: 1.5, actualTonnes: 2, tipFeePerTonne: 120, overweightPerTonne: 180,
    deliveryKm: 40, truckCostPerKm: 1.5, driverMinutes: 90, driverWage: 36, permitCost: 0, depreciationPerHire: 12, basePrice: 450, targetMarginPct: 25 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, tonnes = function (x) { return x >= 0 && x <= 100; };
    get('binSize', function (x) { return x >= 0 && x <= 200; }); get('hireDays', function (x) { return x > 0 && x <= 365; }, true);
    get('includedDays', function (x) { return x >= 0 && x <= 365; }); get('extraDayFee', money);
    get('includedTonnes', tonnes); get('actualTonnes', tonnes); get('tipFeePerTonne', money); get('overweightPerTonne', money);
    get('deliveryKm', function (x) { return x >= 0 && x <= 5000; }); get('truckCostPerKm', money);
    get('driverMinutes', function (x) { return x >= 0 && x <= 1440; }); get('driverWage', money); get('permitCost', money); get('depreciationPerHire', money);
    get('basePrice', money); get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var transport = v.deliveryKm * v.truckCostPerKm, driver = v.driverMinutes / 60 * v.driverWage, fixed = transport + driver + v.permitCost + v.depreciationPerHire;
    var tip = v.actualTonnes * v.tipFeePerTonne, cost = fixed + tip;
    var extraDays = Math.max(0, v.hireDays - v.includedDays), extraFee = extraDays * v.extraDayFee;
    var overTonnes = Math.max(0, v.actualTonnes - v.includedTonnes), overFee = overTonnes * v.overweightPerTonne;
    var revenue = v.basePrice + extraFee + overFee, profit = revenue - cost;
    var includedCost = fixed + v.includedTonnes * v.tipFeePerTonne, quote = includedCost / (1 - v.targetMarginPct / 100);
    var be = v.tipFeePerTonne > 0 ? (v.basePrice + extraFee - fixed) / v.tipFeePerTonne : null;
    return { valid: true, errors: [], inputs: v,
      transportCost: c(transport), driverCost: c(driver), fixedCost: c(fixed), tipCost: c(tip), totalCost: c(cost),
      extraDays: extraDays, extraDayCharge: c(extraFee), overTonnes: c(overTonnes), overweightCharge: c(overFee), revenue: c(revenue),
      profit: c(profit), marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < -0.005,
      includedCost: c(includedCost), quotePrice: c(quote), quoteProfit: c(quote - includedCost),
      overweightMarginPerTonne: c(v.overweightPerTonne - v.tipFeePerTonne),
      breakEvenTonnes: be === null ? null : c(Math.max(0, be)), basePriceCoversCosts: be !== null && be >= 0,
      pricePerCubic: v.binSize > 0 ? c(v.basePrice / v.binSize) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SkipCalc = api;
})(this);
