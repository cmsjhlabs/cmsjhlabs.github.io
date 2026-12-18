(function (root) {
  // Photo booth package price and event profit (an estimate from the figures entered).
  //   event revenue = package price + extra hours x extra-hour rate + add-ons + travel fee
  //   travel fee = max(0, round-trip km - free km) x fee per km;  vehicle cost = round-trip km x vehicle cost per km
  //   prints cost = prints per event x cost per print;  consumables = ink, paper and props per event
  //   staff cost = staff x (package hours + extra hours + setup and pack-down hours) x hourly rate
  //   booth cost per event = booth cost / expected events over its life
  //   event costs = prints + consumables + staff + vehicle + booth cost per event;  profit = revenue - costs
  //   events to pay off the booth = booth cost / (profit before the booth cost per event), rounded up
  //   package price for a target profit = target + event costs - (extra hours + add-ons + travel fee)
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { packagePrice: 600, packageHours: 3, extraHours: 1, extraRate: 120, addons: 80,
    prints: 200, costPerPrint: 0.35, consumables: 15, staff: 1, setupHours: 1.5, staffRate: 30,
    travelKm: 80, freeKm: 40, travelFee: 1.2, vehicleCost: 0.4, boothCost: 8000, lifeEvents: 400, targetProfit: 600 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 48; };
    get('packagePrice', money, true); get('packageHours', function (x) { return x > 0 && x <= 48; }, true);
    get('extraHours', hrs); get('extraRate', money); get('addons', money);
    get('prints', function (x) { return x >= 0 && x <= 100000 && Math.floor(x) === x; }); get('costPerPrint', money); get('consumables', money);
    get('staff', function (x) { return x >= 0 && x <= 100 && Math.floor(x) === x; }); get('setupHours', hrs); get('staffRate', money);
    get('travelKm', function (x) { return x >= 0 && x <= 100000; }); get('freeKm', function (x) { return x >= 0 && x <= 100000; });
    get('travelFee', money); get('vehicleCost', money);
    get('boothCost', money);
    var le = num(input.lifeEvents); if (le === null) { if (v.boothCost > 0) errors.push('lifeEvents'); v.lifeEvents = 0; } else if (!(le >= 1 && le <= 1e6)) errors.push('lifeEvents'); else v.lifeEvents = le;
    var tp = num(input.targetProfit); if (tp !== null && !(tp >= 0 && tp <= 1e7)) errors.push('targetProfit');
    if (errors.length) return { valid: false, errors: errors };
    var extra = c(v.extraHours * v.extraRate), chargedKm = Math.max(0, v.travelKm - v.freeKm), travelFee = c(chargedKm * v.travelFee);
    var revenue = c(v.packagePrice + extra + v.addons + travelFee);
    var printCost = c(v.prints * v.costPerPrint), staffHours = v.packageHours + v.extraHours + v.setupHours, staffCost = c(v.staff * staffHours * v.staffRate);
    var vehicle = c(v.travelKm * v.vehicleCost), boothPer = v.boothCost > 0 ? c(v.boothCost / v.lifeEvents) : 0;
    var running = c(printCost + v.consumables + staffCost + vehicle), costs = c(running + boothPer), profit = c(revenue - costs), contrib = c(revenue - running);
    var eventHours = v.packageHours + v.extraHours;
    var out = { valid: true, errors: [], inputs: v, extraCharge: extra, chargedKm: chargedKm, travelFee: travelFee, revenue: revenue,
      printCost: printCost, staffHours: staffHours, staffCost: staffCost, vehicleCost: vehicle, boothPerEvent: boothPer,
      runningCosts: running, costs: costs, profit: profit, marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < 0,
      contribution: contrib, eventHours: eventHours, profitPerHour: c(profit / eventHours), profitPerStaffHour: staffHours > 0 ? c(profit / staffHours) : null,
      payoffEvents: null, payoffExact: null, target: null };
    if (v.boothCost > 0 && contrib > 0) { out.payoffExact = c(v.boothCost / contrib); out.payoffEvents = Math.ceil(v.boothCost / contrib - 1e-9); }
    if (tp !== null) { var pkg = c(tp + costs - (extra + v.addons + travelFee)); out.target = { profit: tp, packagePrice: pkg, change: c(pkg - v.packagePrice), eventPrice: c(tp + costs), belowZero: pkg < 0 }; }
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BoothCalc = api;
})(this);
