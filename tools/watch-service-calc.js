(function (root) {
  // Watch and clock service price (an estimate).
  //   labour = bench hours x hourly bench rate
  //   parts price = parts cost x (1 + parts markup %); parts margin = parts price - parts cost
  //   service price = labour + parts price + cleaning consumables + postage and insurance (passed on at cost)
  //   net of costs = service price - parts cost - consumables - postage
  //   hours per approved job = bench hours + estimate (assessment) hours
  //   revenue per bench hour = net of costs / hours per approved job
  //   per month: N pieces assessed; approved = N x approval %; declined = N - approved
  //     revenue = approved x service price + declined x estimate fee (the fee is waived when approved)
  //     blended revenue per bench hour = (approved x net + declined x fee) / (approved x job hours + declined x estimate hours)
  //   unapproved estimate shortfall = declined x (estimate hours x rate - estimate fee), shown per month and per approved job
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  // Typical bench hours by service type (edit the hours field to suit your workshop).
  var SERVICES = { mechanical: { name: 'Full service, mechanical watch', hours: 3 }, quartz: { name: 'Quartz watch movement service', hours: 1.5 },
    battery: { name: 'Battery, seals and water test', hours: 0.5 }, mantel: { name: 'Mantel clock overhaul', hours: 6 },
    longcase: { name: 'Longcase clock movement overhaul', hours: 10 }, custom: { name: 'Other service', hours: null } };
  var DEFAULTS = { serviceType: 'mechanical', benchHours: 3, hourlyRate: 60, partsCost: 25, partsMarkupPct: 40, consumables: 8, postage: 12,
    estimateFee: 20, estimateHours: 0.75, approvalPct: 80, perMonth: 20 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, hrs = function (x) { return x > 0 && x <= 1000; }, hrs0 = function (x) { return x >= 0 && x <= 100; },
      pct = function (x) { return x >= 0 && x <= 500; }, pct100 = function (x) { return x >= 0 && x <= 100; }, cnt = function (x) { return x >= 0 && x <= 10000; };
    v.serviceType = SERVICES[input.serviceType] ? input.serviceType : 'custom';
    get('benchHours', hrs, true); get('hourlyRate', money); get('partsCost', money); get('partsMarkupPct', pct); get('consumables', money); get('postage', money);
    get('estimateFee', money); get('estimateHours', hrs0); get('approvalPct', pct100, true); get('perMonth', cnt);
    if (errors.length) return { valid: false, errors: errors };
    var labour = v.benchHours * v.hourlyRate, partsPrice = v.partsCost * (1 + v.partsMarkupPct / 100);
    var price = labour + partsPrice + v.consumables + v.postage, costs = v.partsCost + v.consumables + v.postage, net = price - costs;
    var jobHours = v.benchHours + v.estimateHours, perHour = net / jobHours;
    var approved = v.perMonth * v.approvalPct / 100, declined = v.perMonth - approved;
    var monthRevenue = approved * price + declined * v.estimateFee, monthNet = approved * net + declined * v.estimateFee;
    var monthHours = approved * jobHours + declined * v.estimateHours;
    var gapEach = v.estimateHours * v.hourlyRate - v.estimateFee, shortfall = declined * gapEach;
    var perApproved = approved > 0 ? shortfall / approved : null;
    return { valid: true, errors: [], inputs: v, serviceName: SERVICES[v.serviceType].name, labour: c(labour), partsPrice: c(partsPrice),
      partsMargin: c(partsPrice - v.partsCost), price: c(price), costs: c(costs), net: c(net), jobHours: c(jobHours), perHour: c(perHour),
      approved: Math.round(approved * 100) / 100, declined: Math.round(declined * 100) / 100, monthRevenue: c(monthRevenue), monthNet: c(monthNet),
      monthHours: Math.round(monthHours * 100) / 100, blendedPerHour: monthHours > 0 ? c(monthNet / monthHours) : null,
      declinedPerHour: v.estimateHours > 0 ? c(v.estimateFee / v.estimateHours) : null, gapEach: c(gapEach), shortfall: c(shortfall),
      shortfallPerApproved: c(perApproved), priceCoveringDeclined: perApproved == null ? null : c(price + Math.max(0, perApproved)) };
  }
  var api = { DEFAULTS: DEFAULTS, SERVICES: SERVICES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WatchServiceCalc = api;
})(this);
