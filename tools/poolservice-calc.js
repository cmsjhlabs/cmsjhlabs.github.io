(function (root) {
  // Pool service route profit per pool, per visit and per day (an estimate from the figures entered).
  //   chemical cost per visit = the figure entered, or chlorine quantity x price + other chemicals when it is left blank
  //   labour per visit = (minutes on site + drive minutes to the next stop) / 60 x technician cost per hour
  //   vehicle per visit = km per visit x cost per km;  cost per visit = chemicals + labour + vehicle
  //   chemicals billed per visit = 0 when included in the price, else chemical cost x (1 + markup %)
  //   revenue per pool a month = monthly price + chemicals billed x visits;  revenue per visit = that / visits
  //   profit per visit = revenue per visit - cost per visit;  profit per pool a month = profit per visit x visits
  //   stops a day = whole stops that fit in the working hours: floor(hours x 60 / (on site + drive minutes))
  //   daily route profit = stops a day x profit per visit;  monthly route profit = pools x profit per pool a month
  //   monthly price for a target profit per visit = (cost per visit + target - chemicals billed) x visits
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { monthlyPrice: 180, visitsPerMonth: 4, siteMin: 30, driveMin: 15, techRate: 30, chemPerVisit: '', chlorineQty: 2, chlorinePrice: 1.5,
    otherChem: 2, kmCost: 0.55, km: 8, chemIncluded: 'yes', markupPct: 25, workHours: 8, pools: 60, targetProfit: 20 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('monthlyPrice', money, true);
    get('visitsPerMonth', function (x) { return x > 0 && x <= 31; }, true);
    get('siteMin', function (x) { return x >= 0 && x <= 600; }, true); get('driveMin', function (x) { return x >= 0 && x <= 600; });
    get('techRate', money);
    var direct = num(input.chemPerVisit); if (direct !== null && !money(direct)) errors.push('chemPerVisit');
    ['chlorineQty', 'chlorinePrice', 'otherChem'].forEach(function (k) { get(k, function (x) { return x >= 0 && x <= 1e6; }); });
    get('kmCost', money); get('km', function (x) { return x >= 0 && x <= 10000; });
    var incl = String(input.chemIncluded == null ? 'yes' : input.chemIncluded).toLowerCase(); incl = !(incl === 'no' || incl === 'n' || incl === 'false');
    get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    get('workHours', function (x) { return x >= 0 && x <= 24; });
    get('pools', function (x) { return x >= 0 && x <= 100000 && Math.floor(x) === x; });
    var tp = num(input.targetProfit); if (tp !== null && !(tp >= 0 && tp <= 1e6)) errors.push('targetProfit');
    if (!errors.length && v.siteMin + v.driveMin <= 0) errors.push('minutes');
    if (errors.length) return { valid: false, errors: errors };
    var vpm = v.visitsPerMonth, chlorine = c(v.chlorineQty * v.chlorinePrice);
    var chem = direct !== null ? c(direct) : c(chlorine + v.otherChem);
    var minutes = v.siteMin + v.driveMin, labour = c(minutes / 60 * v.techRate), vehicle = c(v.km * v.kmCost);
    var cost = c(chem + labour + vehicle), billed = incl ? 0 : c(chem * (1 + v.markupPct / 100));
    var revMonth = c(v.monthlyPrice + billed * vpm), revVisit = c(revMonth / vpm), profit = c(revVisit - cost);
    var profitMonth = c(profit * vpm), stops = v.workHours > 0 ? Math.floor(v.workHours * 60 / minutes + 1e-9) : 0;
    var visitsMonth = v.pools * vpm;
    return { valid: true, errors: [], inputs: v, chemIncluded: incl, visitsPerMonth: vpm,
      revenuePerPoolMonth: revMonth, revenuePerVisit: revVisit, chemBilled: billed, chemBilledMonth: c(billed * vpm),
      chlorine: chlorine, chemFromParts: direct === null, chemPerVisit: chem, chemMonth: c(chem * vpm), chemPct: revVisit > 0 ? c(chem / revVisit * 100) : null,
      minutes: minutes, labour: labour, vehicle: vehicle, costPerVisit: cost, costPerPoolMonth: c(cost * vpm),
      profitPerVisit: profit, profitPerPoolMonth: profitMonth, marginPct: revVisit > 0 ? c(profit / revVisit * 100) : null, isLoss: profit < 0,
      stopsPerDay: stops, dailyRevenue: c(stops * revVisit), dailyProfit: c(stops * profit),
      pools: v.pools, visitsMonth: visitsMonth, routeRevenue: c(v.pools * revMonth), routeCost: c(v.pools * cost * vpm), routeProfit: c(v.pools * profitMonth),
      routeProfitYear: c(v.pools * profitMonth * 12), daysNeeded: stops > 0 ? c(visitsMonth / stops) : null, routeHours: c(visitsMonth * minutes / 60),
      target: tp === null ? null : { profit: tp, perVisit: c(cost + tp - billed), monthly: c((cost + tp - billed) * vpm), change: c((cost + tp - billed) * vpm - v.monthlyPrice) } };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PoolServiceCalc = api;
})(this);
