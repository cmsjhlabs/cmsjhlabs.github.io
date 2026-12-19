(function (root) {
  // Shoe repair job price and bench-hour margin (an estimate).
  //   collected job price = job price x (1 - uncollected %)   (an uncollected item is never paid for; materials and bench time are already spent)
  //   holding cost = uncollected % x months held x storage cost per item per month
  //   add-on margin per job = attach rate % x average add-on sale x add-on margin %
  //   margin per job = collected job price - materials - holding cost + add-on margin
  //   margin per bench hour = margin per job / (bench minutes / 60)
  //   price needed for a target margin per bench hour = (target x bench hours + materials + holding - add-on margin) / (1 - uncollected %)
  //   daily takings = jobs per day x (collected job price + attach rate % x add-on sale); daily margin = jobs per day x margin per job
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var DEFAULTS = { jobPrice: 45, materialsCost: 9, benchMinutes: 30, targetPerHour: 80, attachPct: 25, addOnPrice: 16, addOnMarginPct: 50,
    uncollectedPct: 4, monthsHeld: 6, holdCostPerMonth: 0.5, jobsPerDay: 14 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, dflt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = dflt || 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('jobPrice', function (x) { return x > 0 && x <= 1e6; }, true); get('materialsCost', money);
    get('benchMinutes', function (x) { return x > 0 && x <= 1440; }, true); get('targetPerHour', money);
    get('attachPct', pct); get('addOnPrice', money); get('addOnMarginPct', pct);
    get('uncollectedPct', function (x) { return x >= 0 && x < 100; }); get('monthsHeld', function (x) { return x >= 0 && x <= 120; });
    get('holdCostPerMonth', money); get('jobsPerDay', function (x) { return x >= 0 && x <= 1000; });
    if (errors.length) return { valid: false, errors: errors };
    var u = v.uncollectedPct / 100, benchHours = v.benchMinutes / 60;
    var collected = v.jobPrice * (1 - u), lost = v.jobPrice * u, holding = u * v.monthsHeld * v.holdCostPerMonth;
    var addOnSales = v.attachPct / 100 * v.addOnPrice, addOnMargin = addOnSales * v.addOnMarginPct / 100;
    var margin = collected - v.materialsCost - holding + addOnMargin, perHour = margin / benchHours;
    var needed = (v.targetPerHour * benchHours + v.materialsCost + holding - addOnMargin) / (1 - u);
    return { valid: true, errors: [], inputs: v, benchHours: h(benchHours), collected: c(collected), lost: c(lost), holding: c(holding),
      addOnSales: c(addOnSales), addOnMargin: c(addOnMargin), marginPerJob: c(margin), marginPerHour: c(perHour), belowTarget: perHour < v.targetPerHour,
      priceNeeded: c(Math.max(0, needed)), dailyTakings: c(v.jobsPerDay * (collected + addOnSales)), dailyMargin: c(v.jobsPerDay * margin),
      dailyBenchHours: h(v.jobsPerDay * benchHours) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ShoeRepairCalc = api;
})(this);
