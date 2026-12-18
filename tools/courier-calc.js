(function (root) {
  // Courier cost per drop and delivery rate (an estimate from the figures entered).
  //   fuel per km = L/100km / 100 x price per litre (metric);  fuel per mile = price per gallon / mpg (imperial)
  //   fuel per run = distance x fuel per km;  running costs = distance x running cost per km (tyres, servicing, wear)
  //   fixed costs per run = fixed costs per month / working days per month / runs per day
  //   driver pay = hours per run x pay per hour;  cost per run = fuel + running + fixed + driver pay + tolls and parking
  //   cost per drop = cost per run / drops;  cost per km = cost per run / distance
  //   revenue per run: per drop = rate x drops; per km = rate x distance; per hour = rate x hours; per run = rate
  //   profit = revenue - cost;  margin = profit / revenue;  break-even rate = cost per run / units in the rate model
  //   rate for a target margin = cost per run / (1 - target margin) / units in the rate model
  //   per month = per run x runs per day x working days
  // Metric: km, litres and L/100km. Imperial: miles, gallons and mpg. Money is rounded to the cent.
  var MODELS = ['drop', 'km', 'hour', 'run'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { units: 'metric', fuelEconomy: 9.5, fuelPrice: 1.9, runningCost: 0.12, fixedMonthly: 1200, workingDays: 22, runsPerDay: 2,
    driverPay: 32, drops: 18, distance: 85, hours: 4.5, tolls: 6, model: 'drop', rate: 13.5, targetMarginPct: 20 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    v.units = input.units === 'imperial' ? 'imperial' : 'metric';
    v.model = MODELS.indexOf(input.model) >= 0 ? input.model : (blank(input.model) ? 'drop' : (errors.push('model'), 'drop'));
    get('fuelEconomy', function (x) { return x > 0 && x <= 500; }, true); get('fuelPrice', money); get('runningCost', money);
    get('fixedMonthly', money); get('workingDays', function (x) { return x > 0 && x <= 31; }, true);
    get('runsPerDay', function (x) { return x > 0 && x <= 50; }, true); get('driverPay', money);
    get('drops', function (x) { return x >= 1 && x <= 10000 && Math.floor(x) === x; }, true); get('distance', function (x) { return x > 0 && x <= 1e5; }, true);
    get('hours', function (x) { return x > 0 && x <= 24; }, true); get('tolls', money); get('rate', money, true);
    get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var fuelPerUnit = v.units === 'imperial' ? v.fuelPrice / v.fuelEconomy : v.fuelEconomy / 100 * v.fuelPrice;
    var fuel = v.distance * fuelPerUnit, running = v.distance * v.runningCost, fixed = v.fixedMonthly / v.workingDays / v.runsPerDay, driver = v.hours * v.driverPay;
    var cost = fuel + running + fixed + driver + v.tolls, units = { drop: v.drops, km: v.distance, hour: v.hours, run: 1 }[v.model];
    var revenue = v.rate * units, profit = revenue - cost, perMonth = v.runsPerDay * v.workingDays, need = cost / (1 - v.targetMarginPct / 100);
    return { valid: true, errors: [], inputs: v, units: units, fuelPerUnit: Math.round(fuelPerUnit * 10000) / 10000,
      fuel: c(fuel), running: c(running), fixed: c(fixed), driver: c(driver), tolls: c(v.tolls), costPerRun: c(cost), costPerDrop: c(cost / v.drops), costPerDistance: c(cost / v.distance), costPerHour: c(cost / v.hours),
      revenue: c(revenue), profit: c(profit), isLoss: profit < -0.005, marginPct: revenue > 0 ? c(profit / revenue * 100) : null,
      revenuePerDrop: c(revenue / v.drops), revenuePerHour: c(revenue / v.hours), profitPerHour: c(profit / v.hours),
      breakEvenRate: c(cost / units), breakEvenPerDrop: c(cost / v.drops), targetRate: c(need / units), targetPerDrop: c(need / v.drops), targetRevenue: c(need),
      runsPerMonth: perMonth, monthlyRevenue: c(revenue * perMonth), monthlyCost: c(cost * perMonth), monthlyProfit: c(profit * perMonth) };
  }
  var api = { DEFAULTS: DEFAULTS, MODELS: MODELS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CourierDropCalc = api;
})(this);
