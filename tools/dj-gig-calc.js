(function (root) {
  // DJ gig price and profit (an estimate from the figures entered).
  //   gig price = package base price + overtime hours x overtime rate + add-on prices + travel km x charge per km
  //   gear depreciation per gig = gear value / (life in years x gigs per year)
  //   costs = add-on costs + performers x pay per performer + travel km x vehicle cost per km + gear depreciation + parking and food
  //   profit = gig price - costs;  margin = profit / gig price
  //   hours = package hours + overtime hours + set-up, pack-down and travel hours;  profit per hour = profit / hours
  //   deposit = gig price x deposit %;  balance due = gig price - deposit
  //   price for a target profit = costs + target profit
  // Money is rounded to the cent.
  var MAX_ADDONS = 4;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { basePrice: 900, baseHours: 4, overtimeHours: 1, overtimeRate: 150,
    addons: [{ name: 'Ceremony sound system', price: 250, cost: 30 }, { name: 'Dance floor uplighting', price: 180, cost: 20 }, { name: '', price: '', cost: '' }, { name: '', price: '', cost: '' }],
    performers: 1, performerPay: 250, travelKm: 60, kmRate: 1, kmCost: 0.7, gearValue: 12000, gearYears: 5, gigsPerYear: 40,
    parkingFood: 30, setupHours: 3, depositPct: 30, targetProfit: 1200 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 100; };
    get('basePrice', money); get('baseHours', hrs); get('overtimeHours', hrs); get('overtimeRate', money);
    get('performers', function (x) { return x >= 0 && x <= 100 && Math.floor(x) === x; }); get('performerPay', money);
    get('travelKm', function (x) { return x >= 0 && x <= 1e5; }); get('kmRate', money); get('kmCost', money);
    get('gearValue', money); get('gearYears', function (x) { return x >= 0 && x <= 50; }); get('gigsPerYear', function (x) { return x >= 0 && x <= 1000; });
    get('parkingFood', money); get('setupHours', hrs); get('depositPct', function (x) { return x >= 0 && x <= 100; }); get('targetProfit', money);
    if (!errors.length && v.gearValue > 0 && !(v.gearYears > 0 && v.gigsPerYear > 0)) errors.push('gearLife');
    var addons = [];
    (input.addons || []).slice(0, MAX_ADDONS).forEach(function (a, i) {
      a = a || {}; if (blank(a.price) && blank(a.cost)) return;
      var p = num(a.price), k = blank(a.cost) ? 0 : num(a.cost);
      if (p === null || !(p >= 0 && p <= 1e7) || !(k >= 0 && k <= 1e7)) { errors.push('addon' + (i + 1)); return; }
      addons.push({ name: String(a.name || '').trim() || 'Add-on ' + (i + 1), price: p, cost: k, profit: c(p - k) });
    });
    if (!errors.length && v.baseHours + v.overtimeHours + v.setupHours <= 0) errors.push('hours');
    if (errors.length) return { valid: false, errors: errors };
    var addPrice = 0, addCost = 0; addons.forEach(function (a) { addPrice += a.price; addCost += a.cost; });
    var overtime = v.overtimeHours * v.overtimeRate, travelCharge = v.travelKm * v.kmRate, travelCost = v.travelKm * v.kmCost;
    var dep = v.gearValue > 0 ? v.gearValue / (v.gearYears * v.gigsPerYear) : 0, performers = v.performers * v.performerPay;
    var price = v.basePrice + overtime + addPrice + travelCharge, costs = addCost + performers + travelCost + dep + v.parkingFood, profit = price - costs;
    var hours = v.baseHours + v.overtimeHours + v.setupHours, deposit = price * v.depositPct / 100, target = costs + v.targetProfit;
    return { valid: true, errors: [], inputs: v, addons: addons, overtime: c(overtime), addonPrice: c(addPrice), addonCost: c(addCost), addonProfit: c(addPrice - addCost),
      travelCharge: c(travelCharge), travelCost: c(travelCost), depreciation: c(dep), performerCost: c(performers),
      price: c(price), costs: c(costs), profit: c(profit), isLoss: profit < -0.005, marginPct: price > 0 ? c(profit / price * 100) : null,
      hours: c(hours), profitPerHour: c(profit / hours), deposit: c(deposit), balance: c(price - deposit),
      targetPrice: c(target), targetGap: c(target - price), meetsTarget: price >= target - 0.005, breakEven: c(costs) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_ADDONS: MAX_ADDONS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DjGigCalc = api;
})(this);
