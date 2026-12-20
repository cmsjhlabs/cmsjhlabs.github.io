(function (root) {
  // Firewood load price and delivery run profit (an estimate).
  //   stock cost per cubic metre bought = wood cost (bought or cut) + seasoning months x storage cost per cubic metre per month
  //   shrink and waste: only (100 - shrink %) of the wood bought is sold, so stock cost per cubic metre sold = stock cost per m3 bought / (1 - shrink)
  //   wood cost per load = load size (m3) x stock cost per m3 sold
  //   run cost = run km x fuel use per 100 km / 100 x fuel price + driver hours x hourly rate; run cost per load = run cost / loads per run
  //   cost per load = wood cost per load + run cost per load; revenue per load = price per load + zone fee
  //   profit per load = revenue per load - cost per load; per run = x loads per run; per cubic metre = / load size
  //   price per load for a target margin = cost per load / (1 - margin) - zone fee
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { woodCost: 60, shrinkPct: 20, seasonMonths: 9, storageMonth: 2, loadSize: 2, pricePerLoad: 300, zoneFee: 20, loadsPerRun: 3,
    runKm: 80, fuelPer100: 14, fuelPrice: 1.9, driverHours: 4, driverRate: 35, targetMargin: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('woodCost', money); get('shrinkPct', function (x) { return x >= 0 && x < 100; }); get('seasonMonths', function (x) { return x >= 0 && x <= 60; }); get('storageMonth', money);
    get('loadSize', function (x) { return x > 0 && x <= 1000; }, true); get('pricePerLoad', money); get('zoneFee', money);
    get('loadsPerRun', function (x) { return x > 0 && x <= 1000; }, true); get('runKm', function (x) { return x >= 0 && x <= 1e5; });
    get('fuelPer100', function (x) { return x >= 0 && x <= 200; }); get('fuelPrice', money); get('driverHours', function (x) { return x >= 0 && x <= 48; }); get('driverRate', money);
    get('targetMargin', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var keep = 1 - v.shrinkPct / 100, storage = v.seasonMonths * v.storageMonth, stockBought = v.woodCost + storage, stockSold = stockBought / keep;
    var woodLoad = v.loadSize * stockSold, litres = v.runKm * v.fuelPer100 / 100, fuel = litres * v.fuelPrice, driver = v.driverHours * v.driverRate;
    var run = fuel + driver, runLoad = run / v.loadsPerRun, costLoad = woodLoad + runLoad, revLoad = v.pricePerLoad + v.zoneFee, profitLoad = revLoad - costLoad;
    var priceNeeded = costLoad / (1 - v.targetMargin / 100) - v.zoneFee;
    return { valid: true, errors: [], inputs: v,
      storagePerM3: c(storage), stockCostBought: c(stockBought), stockCostSold: c(stockSold), m3BoughtPerRun: Math.round(v.loadSize * v.loadsPerRun / keep * 100) / 100,
      woodPerLoad: c(woodLoad), fuelLitres: Math.round(litres * 100) / 100, fuelCost: c(fuel), driverCost: c(driver), runCost: c(run), runCostPerLoad: c(runLoad),
      costPerLoad: c(costLoad), revenuePerLoad: c(revLoad), profitPerLoad: c(profitLoad), profitPerRun: c(profitLoad * v.loadsPerRun),
      revenuePerRun: c(revLoad * v.loadsPerRun), costPerRun: c(costLoad * v.loadsPerRun), profitPerM3: c(profitLoad / v.loadSize), costPerM3: c(costLoad / v.loadSize),
      marginPct: revLoad > 0 ? Math.round(profitLoad / revLoad * 1000 + (profitLoad >= 0 ? 1e-7 : -1e-7)) / 10 : null,
      priceNeeded: c(Math.max(0, priceNeeded)) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FirewoodCalc = api;
})(this);
