(function (root) {
  // Trucking cost per mile (or per km) for an owner-operator (an estimate from the figures entered).
  // "Distance" is miles or km; every per-distance figure uses the same unit.
  //   fixed costs a month = truck payment + trailer + insurance + permits and plates + other
  //   loaded distance = total distance x (1 - deadhead %);  revenue = loaded distance x rate per loaded mile
  //   fuel per mile = fuel price per gallon / MPG   (km: fuel price per litre x L/100km / 100)
  //   variable costs a month = fuel + maintenance + tyres (per mile x total distance) + tolls + driver pay + factoring/broker fee
  //   driver pay = pay per mile x total distance, or revenue x driver %;  factoring fee = revenue x fee %
  //   cost per mile = cost a month / total distance (fixed, variable and total);  revenue per total mile = revenue / total distance
  //   profit a month = revenue - total cost;  profit per mile = profit / total distance
  //   break-even rate per loaded mile = (fixed + variable costs that do not depend on revenue) / (loaded distance x (1 - driver % - fee %))
  //   rate for a target profit per mile = (the same costs + target x total distance) / (loaded distance x (1 - driver % - fee %))
  // Money a month is rounded to the cent; per-mile figures to 3 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r3(x) { return Math.round(x * 1000 + (x >= 0 ? 1e-7 : -1e-7)) / 1000; }
  var DEFAULTS = { unit: 'mi', truck: 2200, trailer: 600, insurance: 1100, permits: 250, otherFixed: 350,
    fuelPrice: 4, economy: 6.4, maintPerMile: 0.15, tyresPerMile: 0.05, tolls: 250, driverMode: 'perMile', driverPay: 0.6, driverPct: 25,
    miles: 10000, deadheadPct: 15, rate: 2.8, feePct: 3, targetPerMile: 0.5 };
  // [min, max, value used when blank]
  var RULES = { truck: [0, 1e7, 0], trailer: [0, 1e7, 0], insurance: [0, 1e7, 0], permits: [0, 1e7, 0], otherFixed: [0, 1e7, 0],
    fuelPrice: [0, 1000, 0], maintPerMile: [0, 100, 0], tyresPerMile: [0, 100, 0], tolls: [0, 1e7, 0],
    deadheadPct: [0, 99, 0], rate: [0, 1000, 0], feePct: [0, 50, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var unit = blank(input.unit) ? 'mi' : String(input.unit); if (unit !== 'mi' && unit !== 'km') errors.push('unit');
    var mode = blank(input.driverMode) ? 'perMile' : String(input.driverMode); if (mode !== 'perMile' && mode !== 'pct') errors.push('driverMode');
    var miles = num(input.miles); if (!(miles !== null && miles > 0 && miles <= 1e6)) errors.push('miles');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    var economy = num(input.economy);
    if (economy !== null && !(economy > 0 && economy <= 1000)) errors.push('economy');
    else if (economy === null && v.fuelPrice > 0) errors.push('economy');
    var driverPay = 0, driverPct = 0;
    if (mode === 'perMile') { driverPay = num(input.driverPay); if (driverPay === null) driverPay = 0; if (!(driverPay >= 0 && driverPay <= 100)) errors.push('driverPay'); }
    else { driverPct = num(input.driverPct); if (driverPct === null) driverPct = 0; if (!(driverPct >= 0 && driverPct <= 90)) errors.push('driverPct'); }
    var target = num(input.targetPerMile); if (target !== null && !(target >= 0 && target <= 1000)) errors.push('targetPerMile');
    if (errors.length) return { valid: false, errors: errors };
    var fixed = c(v.truck + v.trailer + v.insurance + v.permits + v.otherFixed);
    var deadhead = miles * v.deadheadPct / 100, loaded = miles - deadhead, revenue = c(loaded * v.rate);
    var fuelPerMile = v.fuelPrice > 0 ? (unit === 'mi' ? v.fuelPrice / economy : v.fuelPrice * economy / 100) : 0;
    var fuel = c(fuelPerMile * miles), maint = c(v.maintPerMile * miles), tyres = c(v.tyresPerMile * miles), tolls = c(v.tolls);
    var driver = mode === 'perMile' ? c(driverPay * miles) : c(revenue * driverPct / 100), fee = c(revenue * v.feePct / 100);
    var variable = c(fuel + maint + tyres + tolls + driver + fee), total = c(fixed + variable), profit = c(revenue - total);
    var costBase = fixed + fuel + maint + tyres + tolls + (mode === 'perMile' ? driver : 0);
    var keep = loaded * (1 - (mode === 'pct' ? driverPct : 0) / 100 - v.feePct / 100);
    var breakEven = keep > 0 ? r3(costBase / keep) : null, targetRate = keep > 0 && target !== null ? r3((costBase + target * miles) / keep) : null;
    var items = [['Truck payment', c(v.truck), 'fixed'], ['Trailer', c(v.trailer), 'fixed'], ['Insurance', c(v.insurance), 'fixed'], ['Permits and plates', c(v.permits), 'fixed'], ['Other fixed costs', c(v.otherFixed), 'fixed'],
      ['Fuel', fuel, 'variable'], ['Maintenance', maint, 'variable'], ['Tyres', tyres, 'variable'], ['Tolls', tolls, 'variable'], ['Driver pay', driver, 'variable'], ['Factoring or broker fee', fee, 'variable']]
      .map(function (x) { return { name: x[0], month: x[1], type: x[2], perMile: r3(x[1] / miles), pctOfCost: total > 0 ? Math.round(x[1] / total * 10000) / 100 : null }; });
    return { valid: true, errors: [], unit: unit, driverMode: mode, miles: miles, deadhead: r3(deadhead), loaded: r3(loaded), rate: v.rate, revenue: revenue,
      fixed: fixed, fuelPerMile: r3(fuelPerMile), fuel: fuel, maint: maint, tyres: tyres, tolls: tolls, driver: driver, fee: fee, variable: variable, total: total,
      fixedPerMile: r3(fixed / miles), variablePerMile: r3(variable / miles), costPerMile: r3(total / miles), costPerLoaded: loaded > 0 ? r3(total / loaded) : null,
      revenuePerMile: r3(revenue / miles), profit: profit, profitPerMile: r3(profit / miles), profitPerYear: c(profit * 12),
      breakEven: breakEven, target: target, targetRate: targetRate, items: items };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TruckCalc = api;
})(this);
