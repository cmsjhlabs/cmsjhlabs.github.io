(function (root) {
  // Drone job price and cost per flight hour (an estimate from the figures entered).
  //   drone cost per flight hour = drone cost / life flight hours;  insurance per flight hour = insurance per year / flight hours per year
  //   battery cost per cycle = battery cost / cycle life;  batteries per job = cycles per job x cost per cycle
  //   flight hours = flight minutes / 60
  //   equipment cost per job = (drone + insurance per flight hour) x flight hours + batteries per job
  //   equipment cost per flight hour = equipment cost per job / flight hours
  //   processing = processing hours x processing rate;  travel = km x cost per km
  //   job cost = equipment + processing + travel
  //   job price: per job = flat price;  per hour = flight hours x price per flight hour;  per area = hectares or acres x price per unit
  //   profit = price - job cost;  margin = profit / price;  revenue per flight hour = price / flight hours
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { droneCost: 3000, droneLifeHours: 300, batteryCost: 200, batteryCycles: 200, cyclesPerJob: 6, insurancePerYear: 1200, flightHoursPerYear: 100,
    flightMinutes: 90, processingHours: 3, processingRate: 45, km: 60, kmCost: 0.7, model: 'job', priceJob: 650, priceHour: 300, area: 40, priceArea: 12 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pos = function (x) { return x > 0 && x <= 1e6; }, hrs = function (x) { return x >= 0 && x <= 1000; };
    get('droneCost', money); get('droneLifeHours', pos, true); get('batteryCost', money); get('batteryCycles', function (x) { return x >= 1 && x <= 1e5; }, true);
    get('cyclesPerJob', function (x) { return x >= 0 && x <= 1000; }); get('insurancePerYear', money); get('flightHoursPerYear', pos, true);
    get('flightMinutes', function (x) { return x > 0 && x <= 6000; }, true); get('processingHours', hrs); get('processingRate', money);
    get('km', function (x) { return x >= 0 && x <= 1e5; }); get('kmCost', money); get('priceJob', money); get('priceHour', money);
    get('area', function (x) { return x >= 0 && x <= 1e6; }); get('priceArea', money);
    var model = input.model || 'job'; if (['job', 'hour', 'area'].indexOf(model) < 0) errors.push('model');
    if (errors.length) return { valid: false, errors: errors };
    var fh = v.flightMinutes / 60, droneHr = v.droneCost / v.droneLifeHours, insHr = v.insurancePerYear / v.flightHoursPerYear;
    var cycle = v.batteryCost / v.batteryCycles, batteries = v.cyclesPerJob * cycle;
    var droneJob = droneHr * fh, insJob = insHr * fh, equip = droneJob + insJob + batteries, equipHr = equip / fh;
    var processing = v.processingHours * v.processingRate, travel = v.km * v.kmCost, cost = equip + processing + travel;
    var price = model === 'job' ? v.priceJob : model === 'hour' ? fh * v.priceHour : v.area * v.priceArea, profit = price - cost;
    return { valid: true, errors: [], inputs: v, model: model, flightHours: c(fh), droneHour: c(droneHr), insuranceHour: c(insHr), batteryCycle: c(cycle),
      batteriesJob: c(batteries), droneJob: c(droneJob), insuranceJob: c(insJob), equipmentJob: c(equip), equipmentHour: c(equipHr),
      processing: c(processing), travel: c(travel), cost: c(cost), price: c(price), profit: c(profit), isLoss: profit < -0.005,
      marginPct: price > 0 ? c(profit / price * 100) : null, revenuePerFlightHour: c(price / fh), profitPerFlightHour: c(profit / fh) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DroneCalc = api;
})(this);
