(function (root) {
  // Handyman hourly rate and job price (an estimate from the figures entered).
  //   billable hours a year = working weeks x billable hours per week
  //   overheads a year = van + insurance + tools + other business costs
  //   income before tax = target take-home income / (1 - tax set-aside %)
  //   revenue needed = income before tax + overheads;  required hourly rate = revenue needed / billable hours a year
  //   overhead per billable hour = overheads / billable hours a year (the break-even rate if you paid yourself nothing)
  //   job: labour = job hours x hourly rate (blank rate = the required rate);  materials charged = materials cost x (1 + markup %)
  //        travel = km x charge per km;  job price before tax = the larger of (labour + materials charged + call-out fee + travel) and the minimum charge
  //        sales tax = price x sales tax %;  job costs = materials cost + overhead per hour x job hours;  profit = price - job costs
  //        effective hourly rate = (price - materials cost) / (job hours + unpaid travel hours)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { targetIncome: 60000, workingWeeks: 46, billableHours: 25, vanCost: 9000, insuranceCost: 1800, toolsCost: 2400, otherCost: 1200, taxPct: 25,
    jobHours: 6, travelHours: 0.5, hourlyRate: 85, materialsCost: 240, markupPct: 15, minCharge: 150, calloutFee: 60, km: 30, kmRate: 0.9, salesTaxPct: 10 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('targetIncome', money); get('workingWeeks', function (x) { return x > 0 && x <= 52; }, true); get('billableHours', function (x) { return x > 0 && x <= 100; }, true);
    get('vanCost', money); get('insuranceCost', money); get('toolsCost', money); get('otherCost', money); get('taxPct', function (x) { return x >= 0 && x < 100; });
    get('jobHours', function (x) { return x > 0 && x <= 1000; }, true); get('travelHours', function (x) { return x >= 0 && x <= 100; });
    var rateBlank = blank(input.hourlyRate); if (!rateBlank) get('hourlyRate', money);
    get('materialsCost', money); get('markupPct', function (x) { return x >= 0 && x <= 1000; }); get('minCharge', money); get('calloutFee', money);
    get('km', function (x) { return x >= 0 && x <= 1e5; }); get('kmRate', money); get('salesTaxPct', pct);
    if (errors.length) return { valid: false, errors: errors };
    var hoursYear = v.workingWeeks * v.billableHours, overheads = v.vanCost + v.insuranceCost + v.toolsCost + v.otherCost;
    var gross = v.targetIncome / (1 - v.taxPct / 100), revenueNeeded = gross + overheads, required = revenueNeeded / hoursYear, ohHour = overheads / hoursYear;
    var rate = rateBlank ? c(required) : v.hourlyRate, labour = v.jobHours * rate, matCharged = v.materialsCost * (1 + v.markupPct / 100), travel = v.km * v.kmRate;
    var subtotal = labour + matCharged + v.calloutFee + travel, minApplied = v.minCharge > subtotal + 0.005, price = minApplied ? v.minCharge : subtotal;
    var tax = c(price) * v.salesTaxPct / 100, ohShare = ohHour * v.jobHours, jobCosts = v.materialsCost + ohShare, profit = price - jobCosts;
    var effective = (price - v.materialsCost) / (v.jobHours + v.travelHours);
    return { valid: true, errors: [], inputs: v, rateFromRequired: rateBlank, hoursYear: c(hoursYear), overheads: c(overheads), taxSetAside: c(gross - v.targetIncome), grossIncome: c(gross),
      revenueNeeded: c(revenueNeeded), requiredRate: c(required), overheadPerHour: c(ohHour), breakEvenRate: c(ohHour),
      rate: c(rate), labour: c(labour), materialsCharged: c(matCharged), markup: c(matCharged - v.materialsCost), travel: c(travel), subtotal: c(subtotal), minApplied: minApplied,
      priceEx: c(price), salesTax: c(tax), priceInc: c(c(price) + tax), overheadShare: c(ohShare), jobCosts: c(jobCosts), profit: c(profit), isLoss: profit < -0.005,
      marginPct: price > 0 ? c(profit / price * 100) : null, effectiveHourly: c(effective), rateGap: c(effective - required), meetsRate: effective >= required - 0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HandyCalc = api;
})(this);
