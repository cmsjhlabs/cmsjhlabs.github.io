(function (root) {
  // Delivery and rideshare driver earnings calculator (an estimate for planning):
  //   gross = app earnings + tips + incentives (bonuses, promotions)
  //   fuel cost per km = fuel price per litre x L/100 km / 100
  //   vehicle cost per km = fuel per km + maintenance per km + depreciation per km
  //   vehicle cost = km driven x vehicle cost per km;  expenses = vehicle cost + tolls and parking
  //   net = gross - expenses;  net per hour = net / online hours;  per km = net / km;  per trip = net / trips
  //   tax set-aside = net x tax %  (0 when net is a loss);  after-tax estimate = net - set-aside
  //   weekly = the period figures (a week) or x shifts per week (a shift);  yearly = weekly x weeks per year
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function r4(x) { return Math.round((x + (x >= 0 ? 1e-12 : -1e-12)) * 10000) / 10000; }
  var DEFAULTS = { period: 'week', earnings: 820, tips: 145, incentives: 60, hours: 38, trips: 95, km: 760, tolls: 24,
    fuelPrice: 1.9, fuelUse: 7.5, maintPerKm: 0.06, deprPerKm: 0.10, taxPct: 20, shiftsPerWeek: 5, weeksPerYear: 48 };
  // [min, max, value when blank, whole number]
  var RULES = { earnings: [0, 1e6, 0], tips: [0, 1e6, 0], incentives: [0, 1e6, 0], hours: [0, 1000, 0], trips: [0, 1e5, 0, true], km: [0, 1e6, 0],
    tolls: [0, 1e6, 0], fuelPrice: [0, 1000, 0], fuelUse: [0, 100, 0], maintPerKm: [0, 100, 0], deprPerKm: [0, 100, 0], taxPct: [0, 100, 0],
    shiftsPerWeek: [1, 21, 5, true], weeksPerYear: [1, 52, 48, true] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    var period = blank(input.period) ? 'week' : String(input.period).trim().toLowerCase();
    if (period !== 'week' && period !== 'shift') errors.push('period');
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    if (errors.length) return { valid: false, errors: errors };
    var gross = r2(v.earnings + v.tips + v.incentives);
    if (!(gross > 0)) return { valid: false, errors: ['gross'] };
    var fuelPerKm = r4(v.fuelPrice * v.fuelUse / 100), costPerKm = r4(fuelPerKm + v.maintPerKm + v.deprPerKm);
    var fuel = r2(v.km * fuelPerKm), maint = r2(v.km * v.maintPerKm), depr = r2(v.km * v.deprPerKm);
    var vehicle = r2(v.km * costPerKm), expenses = r2(vehicle + v.tolls), net = r2(gross - expenses);
    var tax = net > 0 ? r2(net * v.taxPct / 100) : 0, afterTax = r2(net - tax);
    var mult = period === 'shift' ? v.shiftsPerWeek : 1;
    var weeklyNet = r2(net * mult), weeklyAfterTax = r2(afterTax * mult);
    return { valid: true, errors: [], period: period, earnings: r2(v.earnings), tips: r2(v.tips), incentives: r2(v.incentives), gross: gross,
      hours: v.hours, trips: v.trips, km: v.km, tolls: r2(v.tolls), fuelPerKm: fuelPerKm, costPerKm: costPerKm, fuel: fuel, maint: maint, depr: depr,
      vehicle: vehicle, expenses: expenses, net: net, loss: net < 0, costShare: r1(expenses / gross * 100), taxPct: v.taxPct, tax: tax, afterTax: afterTax,
      grossPerHour: v.hours > 0 ? r2(gross / v.hours) : null, netPerHour: v.hours > 0 ? r2(net / v.hours) : null,
      afterTaxPerHour: v.hours > 0 ? r2(afterTax / v.hours) : null, perKm: v.km > 0 ? r2(net / v.km) : null,
      grossPerKm: v.km > 0 ? r2(gross / v.km) : null, perTrip: v.trips > 0 ? r2(net / v.trips) : null,
      shiftsPerWeek: v.shiftsPerWeek, weeksPerYear: v.weeksPerYear, weeklyNet: weeklyNet, weeklyAfterTax: weeklyAfterTax,
      yearlyGross: r2(gross * mult * v.weeksPerYear), yearlyNet: r2(weeklyNet * v.weeksPerYear), yearlyAfterTax: r2(weeklyAfterTax * v.weeksPerYear) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DriverCalc = api;
})(this);
