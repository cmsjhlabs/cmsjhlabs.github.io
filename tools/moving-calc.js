(function (root) {
  // Moving / removalist job quote and job profit (an estimate from the figures entered).
  //   hourly rate = the rate charged for the chosen crew size (1 to 4 movers), truck included
  //   estimated hours = cubic metres / cubic metres moved per hour, or the hours entered;  billed hours = max(estimated, minimum hours)
  //   labour = billed hours x hourly rate;  distance = km x rate per km;  materials = boxes x box price + tape and wrap
  //   extras = piano + stairs + storage weeks x storage rate per week
  //   quote before tax = labour + callout fee + distance + materials + extras;  tax = quote x tax %;  total = quote + tax
  //   deposit = total x deposit %;  balance = total - deposit
  //   estimated cost = crew x billed hours x crew pay + billed hours x truck cost + km x fuel per km + materials x materials cost %
  //   profit = quote before tax - estimated cost;  margin = profit / quote before tax
  //   revenue per crew hour = quote before tax / (crew x billed hours)
  //   quote for a target margin = cost / (1 - target %);  hourly rate for it = (that quote - non-labour charges) / billed hours
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { crew: 2, rate1: 90, rate2: 150, rate3: 200, rate4: 250, hoursMode: 'volume', volume: 30, m3PerHour: 6, hours: 5, minHours: 3,
    callout: 100, km: 40, kmRate: 2, boxes: 20, boxPrice: 4, tapeWrap: 40, piano: 0, stairs: 50, storageWeeks: 0, storageRate: 50,
    taxPct: 10, depositPct: 20, crewPay: 35, truckCost: 25, fuelPerKm: 0.5, materialsCostPct: 50, targetMargin: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, hrs = function (x) { return x >= 0 && x <= 200; };
    get('crew', function (x) { return x >= 1 && x <= 4 && Math.floor(x) === x; }, true);
    get('rate1', money); get('rate2', money); get('rate3', money); get('rate4', money);
    var mode = input.hoursMode === 'hours' ? 'hours' : 'volume'; v.hoursMode = mode;
    if (mode === 'volume') {
      get('volume', function (x) { return x > 0 && x <= 10000; }, true); get('m3PerHour', function (x) { return x > 0 && x <= 1000; }, true);
    } else get('hours', function (x) { return x > 0 && x <= 200; }, true);
    get('minHours', hrs); get('callout', money); get('km', function (x) { return x >= 0 && x <= 100000; }); get('kmRate', money);
    get('boxes', function (x) { return x >= 0 && x <= 100000 && Math.floor(x) === x; }); get('boxPrice', money); get('tapeWrap', money);
    get('piano', money); get('stairs', money); get('storageWeeks', function (x) { return x >= 0 && x <= 520; }); get('storageRate', money);
    get('taxPct', pct); get('depositPct', pct); get('crewPay', money); get('truckCost', money); get('fuelPerKm', money); get('materialsCostPct', pct);
    var tm = num(input.targetMargin); if (tm !== null && !(tm >= 0 && tm < 100)) errors.push('targetMargin');
    if (!errors.length && !(v['rate' + v.crew] > 0)) errors.push('rate' + v.crew);
    if (errors.length) return { valid: false, errors: errors };
    var rate = v['rate' + v.crew];
    var est = mode === 'volume' ? v.volume / v.m3PerHour : v.hours, billed = Math.max(est, v.minHours);
    var labour = billed * rate, distance = v.km * v.kmRate, boxesCharge = v.boxes * v.boxPrice, materials = boxesCharge + v.tapeWrap;
    var storage = v.storageWeeks * v.storageRate, extras = v.piano + v.stairs + storage;
    var other = v.callout + distance + materials + extras, quote = labour + other, tax = quote * v.taxPct / 100, total = quote + tax;
    var deposit = total * v.depositPct / 100;
    var crewCost = v.crew * billed * v.crewPay, truckCost = billed * v.truckCost, fuel = v.km * v.fuelPerKm, matCost = materials * v.materialsCostPct / 100;
    var cost = crewCost + truckCost + fuel + matCost, profit = quote - cost, crewHours = v.crew * billed;
    var target = null;
    if (tm !== null) { var tq = cost / (1 - tm / 100); target = { marginPct: tm, quote: c(tq), total: c(tq * (1 + v.taxPct / 100)), change: c(tq - quote), hourlyRate: billed > 0 ? c((tq - other) / billed) : null, rateCovers: tq - other >= 0 }; }
    var lines = [
      { key: 'labour', name: 'Labour (' + v.crew + (v.crew === 1 ? ' mover' : ' movers') + ' and truck)', detail: billed, amount: c(labour) },
      { key: 'callout', name: 'Travel and callout fee', amount: c(v.callout) },
      { key: 'distance', name: 'Distance', amount: c(distance) },
      { key: 'materials', name: 'Boxes, tape and wrap', amount: c(materials) },
      { key: 'piano', name: 'Piano', amount: c(v.piano) },
      { key: 'stairs', name: 'Stairs', amount: c(v.stairs) },
      { key: 'storage', name: 'Storage', amount: c(storage) }];
    return { valid: true, errors: [], inputs: v, rate: rate, estHours: c(est), billedHours: c(billed), minApplied: est < v.minHours,
      labour: c(labour), distance: c(distance), boxesCharge: c(boxesCharge), materials: c(materials), storage: c(storage), extras: c(extras), lines: lines,
      quote: c(quote), tax: c(tax), total: c(total), deposit: c(deposit), balance: c(c(total) - c(deposit)),
      crewCost: c(crewCost), truckCostTotal: c(truckCost), fuel: c(fuel), materialsCost: c(matCost), cost: c(cost),
      profit: c(profit), marginPct: quote > 0 ? c(profit / quote * 100) : null, isLoss: profit < 0,
      crewHours: c(crewHours), revenuePerCrewHour: crewHours > 0 ? c(quote / crewHours) : null, profitPerCrewHour: crewHours > 0 ? c(profit / crewHours) : null,
      target: target };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MovingCalc = api;
})(this);
