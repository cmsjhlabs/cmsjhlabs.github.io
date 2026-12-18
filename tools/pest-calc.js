(function (root) {
  // Pest control recurring contract value and job profit (an estimate from the figures entered).
  //   visits a year = visits entered, or 365 / frequency in days when visits are left blank
  //   annual contract value = price per visit x visits a year
  //   product cost per visit = product 1 qty x unit cost + product 2 qty x unit cost
  //   labour per visit = (minutes on site + drive minutes) / 60 x labour cost per hour
  //   vehicle per visit = km per visit x cost per km;  callback allowance per visit = callback rate % x cost of one callback
  //   cost per visit = products + labour + vehicle + callback allowance;  profit per visit = price - cost per visit
  //   effective hourly rate = (price - products - vehicle - callback allowance) / hours per visit (on site + driving)
  //   break-even price = cost per visit;  price for a target margin = cost per visit / (1 - target %)
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { price: 180, visits: 4, freqDays: '', p1Qty: 0.5, p1Cost: 40, p2Qty: 2, p2Cost: 4.5, siteMin: 45, driveMin: 20, labourRate: 45,
    kmCost: 0.6, km: 24, callbackPct: 10, callbackCost: 60, targetPct: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('price', money, true);
    var vis = num(input.visits), fd = num(input.freqDays);
    if (vis !== null) { if (!(vis > 0 && vis <= 365)) errors.push('visits'); }
    else if (fd !== null) { if (!(fd >= 1 && fd <= 3650)) errors.push('freqDays'); }
    else errors.push('visits');
    ['p1Qty', 'p1Cost', 'p2Qty', 'p2Cost'].forEach(function (k) { get(k, function (x) { return x >= 0 && x <= 1e6; }); });
    get('siteMin', function (x) { return x >= 0 && x <= 1440; }); get('driveMin', function (x) { return x >= 0 && x <= 1440; });
    get('labourRate', money); get('kmCost', money); get('km', function (x) { return x >= 0 && x <= 10000; });
    get('callbackPct', function (x) { return x >= 0 && x <= 100; }); get('callbackCost', money);
    var tg = num(input.targetPct); if (tg !== null && !(tg >= 0 && tg < 100)) errors.push('targetPct');
    if (errors.length) return { valid: false, errors: errors };
    var visits = vis !== null ? vis : 365 / fd, byFreq = vis === null;
    var p1 = c(v.p1Qty * v.p1Cost), p2 = c(v.p2Qty * v.p2Cost), products = c(p1 + p2);
    var minutes = v.siteMin + v.driveMin, hours = minutes / 60, labour = c(hours * v.labourRate);
    var vehicle = c(v.km * v.kmCost), callback = c(v.callbackPct / 100 * v.callbackCost);
    var cost = c(products + labour + vehicle + callback), profit = c(v.price - cost);
    return { valid: true, errors: [], inputs: v, price: c(v.price), visits: c(visits), byFreq: byFreq, freqDays: byFreq ? fd : c(365 / visits),
      annualValue: c(v.price * visits), product1: p1, product2: p2, products: products, minutes: minutes, hours: c(hours), labour: labour,
      vehicle: vehicle, callback: callback, callbacksYear: c(v.callbackPct / 100 * visits), cost: cost, costYear: c(cost * visits),
      profit: profit, profitYear: c(profit * visits), marginPct: v.price > 0 ? c(profit / v.price * 100) : null, isLoss: profit < 0,
      hourly: hours > 0 ? c((v.price - products - vehicle - callback) / hours) : null, revenuePerHour: hours > 0 ? c(v.price / hours) : null,
      costShares: v.price > 0 ? { products: c(products / v.price * 100), labour: c(labour / v.price * 100), vehicle: c(vehicle / v.price * 100), callback: c(callback / v.price * 100) } : null,
      breakEven: cost, target: tg === null ? null : { pct: tg, price: c(cost / (1 - tg / 100)), annual: c(cost / (1 - tg / 100) * visits) } };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PestCalc = api;
})(this);
