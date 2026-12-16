(function (root) {
  // Cleaning job price estimate (up to 10 area types):
  //   base minutes = sum of count x minutes per unit;  job minutes = base x condition factor + setup minutes
  //   cleaner-hours = job minutes / 60;  cleaners needed = cleaner-hours / time window (hours), rounded UP
  //   labour cost = cleaner-hours x hourly labour cost;  supplies = cleaner-hours x supplies per hour
  //   travel = km x cost per km;  cost = labour + supplies + travel
  //   price before discount = cleaner-hours x target charge rate + supplies + travel (supplies and travel at cost)
  //   discount = frequency discount % of that; price = the larger of (price - discount) and the minimum charge
  //   tax = price x tax %;  profit = price - cost;  margin = profit / price;  monthly value = price x visits a month
  // Money is rounded to the cent at each step.
  var MAX = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r6(x) { return Math.round(x * 1e6) / 1e6; }
  function up(x) { return Math.ceil(x - 1e-9) + 0; }
  var DEFAULTS = { condition: 1.2, setup: 30, window: 3, labour: 22, rate: 45, supplies: 1.5, km: 18, kmCost: 0.6, discount: 10, minCharge: 80, tax: 10, visits: 4, areas: [
    { name: 'Bedroom', count: 3, minutes: 20 },
    { name: 'Bathroom', count: 2, minutes: 35 },
    { name: 'Kitchen', count: 1, minutes: 45 },
    { name: 'Living or dining room', count: 2, minutes: 25 },
    { name: 'Hallway and entry', count: 1, minutes: 10 }] };
  var RULES = { condition: [0.1, 5, 1], setup: [0, 600, 0], window: [0.25, 100, null], labour: [0, 1000, 0], rate: [0, 10000, 0], supplies: [0, 1000, 0], km: [0, 2000, 0], kmCost: [0, 100, 0], discount: [0, 90, 0], minCharge: [0, 1e6, 0], tax: [0, 100, 0], visits: [0.1, 100, 1] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, rows = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) x = r[2];
      if (x !== null && !(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    (input.areas || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim(), n = num(a.count), m = num(a.minutes);
      if (!name && n === null && m === null) return;
      if (n === null) n = 0; if (m === null) m = 0;
      if (!(n >= 0 && n <= 1000) || !(m >= 0 && m <= 1440)) { errors.push('area' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Area ' + (i + 1), count: n, perUnit: m, minutes: r6(n * m) });
    });
    if (!errors.length) { var tot = 0; rows.forEach(function (r) { tot += r.minutes; }); if (!(tot > 0)) errors.push('areas'); }
    if (errors.length) return { valid: false, errors: errors };
    var base = 0; rows.forEach(function (r) { base += r.minutes; });
    var adj = r6(base * v.condition), minutes = r6(adj + v.setup), hours = r6(minutes / 60);
    var cleaners = v.window === null ? null : up(r6(hours / v.window));
    var labour = c(hours * v.labour), supplies = c(hours * v.supplies), travel = c(v.km * v.kmCost), cost = c(labour + supplies + travel);
    var work = c(hours * v.rate), before = c(work + supplies + travel), disc = c(before * v.discount / 100), after = c(before - disc);
    var price = Math.max(after, c(v.minCharge)), minApplied = c(v.minCharge) > after;
    var tax = c(price * v.tax / 100), total = c(price + tax), profit = c(price - cost);
    var margin = price > 0 ? Math.round(profit / price * 1000) / 10 : null;
    return { valid: true, errors: [], areas: rows, count: rows.length, baseMinutes: r6(base), adjMinutes: adj, minutes: minutes, hours: hours,
      cleaners: cleaners, hoursEach: cleaners ? r6(hours / cleaners) : null, labour: labour, supplies: supplies, travel: travel, cost: cost,
      work: work, beforeDiscount: before, discount: disc, price: price, minApplied: minApplied, tax: tax, total: total, profit: profit, margin: margin,
      effectiveRate: hours > 0 ? c(price / hours) : null, visits: v.visits, monthly: c(price * v.visits), monthlyProfit: c(profit * v.visits), monthlyTotal: c(total * v.visits) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CleaningJobCalc = api;
})(this);
