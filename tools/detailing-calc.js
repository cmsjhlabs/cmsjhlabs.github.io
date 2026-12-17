(function (root) {
  // Mobile car detailing price and profit-per-hour calculator (an estimate for planning):
  //   per job: revenue = size price + average add-ons;  travel cost = km per job x cost per km
  //   direct cost = product cost + add-on cost + travel cost;  profit before fixed = revenue - direct cost
  //   hours per job = (job minutes + travel minutes) / 60;  jobs per month = jobs per day x working days
  //   fixed cost per job = monthly fixed costs / jobs per month;  profit per job = profit before fixed - fixed per job
  //   profit per hour = profit per job / hours per job
  //   minimum price = target per hour x hours per job + direct cost + fixed per job - add-ons  (never below 0)
  //   month: jobs by size = jobs per month x size mix % / total mix;  monthly profit = sum of profit before fixed - fixed costs
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function up(x) { return Math.ceil(x - 1e-9); }
  var NAMES = ['Small', 'Medium', 'Large', 'SUV'];
  var DEFAULTS = { sizes: [{ price: 120, minutes: 120, product: 8, mix: 25 }, { price: 150, minutes: 150, product: 10, mix: 35 },
    { price: 180, minutes: 180, product: 12, mix: 20 }, { price: 190, minutes: 210, product: 14, mix: 20 }],
    kmPerJob: 15, costPerKm: 0.40, travelMin: 20, addOn: 20, addOnCost: 4, jobsPerDay: 3, days: 20, fixed: 900, target: 45 };
  // [min, max, value when blank, whole number]
  var RULES = { kmPerJob: [0, 1e4, 0], costPerKm: [0, 100, 0], travelMin: [0, 600, 0], addOn: [0, 1e5, 0], addOnCost: [0, 1e5, 0],
    jobsPerDay: [0, 50, 0], days: [1, 31, 20, true], fixed: [0, 1e7, 0], target: [0, 1e5, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, sizes = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    var list = Array.isArray(input.sizes) ? input.sizes : [];
    NAMES.forEach(function (name, i) {
      var s = list[i] || {}, price = num(s.price), minutes = num(s.minutes), product = num(s.product), mix = num(s.mix);
      if (price === null && minutes === null && product === null && (mix === null || mix === 0)) return;
      if (product === null) product = 0;
      if (mix === null) mix = 0;
      if (!(price > 0 && price <= 1e6) || !(minutes > 0 && minutes <= 1440) || !(product >= 0 && product <= 1e6) || !(mix >= 0 && mix <= 100)) { errors.push('size' + (i + 1)); return; }
      sizes.push({ index: i, name: name, price: price, minutes: minutes, product: product, mix: mix });
    });
    if (errors.length) return { valid: false, errors: errors };
    if (!sizes.length) return { valid: false, errors: ['sizes'] };
    var mixTotal = sizes.reduce(function (a, s) { return a + s.mix; }, 0);
    if (!(mixTotal > 0)) return { valid: false, errors: ['mix'] };
    if (!(v.jobsPerDay > 0)) return { valid: false, errors: ['jobsPerDay'] };
    var monthlyJobs = v.jobsPerDay * v.days, fixedPerJob = r2(v.fixed / monthlyJobs), travel = r2(v.kmPerJob * v.costPerKm);
    var rev = 0, direct = 0, before = 0, hrs = 0;
    sizes.forEach(function (s) {
      var h = (s.minutes + v.travelMin) / 60, jobs = monthlyJobs * s.mix / mixTotal;
      s.revenue = r2(s.price + v.addOn); s.direct = r2(s.product + v.addOnCost + travel); s.profitBefore = r2(s.revenue - s.direct);
      s.hours = r2(h); s.profit = r2(s.profitBefore - fixedPerJob); s.perHour = r2(s.profit / h); s.perHourBefore = r2(s.profitBefore / h);
      s.minPrice = Math.max(0, r2(v.target * h + s.direct + fixedPerJob - v.addOn)); s.gap = r2(s.price - s.minPrice); s.below = s.gap < 0;
      s.share = r1(s.mix / mixTotal * 100); s.jobs = r2(jobs);
      rev += jobs * s.revenue; direct += jobs * s.direct; before += jobs * s.profitBefore; hrs += jobs * h;
    });
    var profit = r2(before - v.fixed), avgBefore = before / monthlyJobs;
    return { valid: true, errors: [], sizes: sizes, travel: travel, fixedPerJob: fixedPerJob, monthlyJobs: r2(monthlyJobs), days: v.days, target: v.target,
      revenue: r2(rev), directCosts: r2(direct), profitBeforeFixed: r2(before), fixed: r2(v.fixed), profit: profit, loss: profit < 0,
      hours: r2(hrs), hoursPerDay: r2(hrs / v.days), perHour: hrs > 0 ? r2(profit / hrs) : null, perJob: r2(profit / monthlyJobs),
      avgRevenue: r2(rev / monthlyJobs), margin: rev > 0 ? r1(profit / rev * 100) : null,
      breakEvenJobs: avgBefore > 1e-9 ? up(v.fixed / avgBefore) : null, belowTarget: sizes.filter(function (s) { return s.below; }).map(function (s) { return s.name; }) };
  }
  var api = { DEFAULTS: DEFAULTS, NAMES: NAMES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DetailCalc = api;
})(this);
