(function (root) {
  // Security guard charge rate and site margin (an estimate from the figures entered; not payroll or award advice).
  //   for each shift type (weekday, night, weekend, public holiday):
  //     loaded cost per hour = pay rate x (1 + on-costs %) + uniform and equipment per hour
  //     cost per hour (break-even charge rate) = loaded cost x (1 + admin overhead %)
  //     charge rate = cost per hour / (1 - target margin %), rounded to the cent
  //     weekly revenue = charge rate x hours a week;  wages = pay rate x hours a week
  //   direct cost = wages + on-costs + uniform;  gross margin = revenue - direct cost;  admin overhead = direct cost x admin %
  //   net margin = gross margin - admin overhead;  monthly figures = weekly x 52 / 12
  // Money is rounded to the cent.
  var SHIFTS = [['Weekday', 'Weekday day'], ['Night', 'Night'], ['Weekend', 'Weekend'], ['Holiday', 'Public holiday']];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { payWeekday: 30, hrsWeekday: 40, payNight: 36, hrsNight: 56, payWeekend: 42, hrsWeekend: 24, payHoliday: 60, hrsHoliday: 0,
    onCostPct: 25, uniformPerHour: 0.6, adminPct: 10, marginPct: 20 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    SHIFTS.forEach(function (s) { get('pay' + s[0], function (x) { return x >= 0 && x <= 1e4; }); get('hrs' + s[0], function (x) { return x >= 0 && x <= 168; }); });
    get('onCostPct', function (x) { return x >= 0 && x <= 200; }); get('uniformPerHour', function (x) { return x >= 0 && x <= 1e3; });
    get('adminPct', function (x) { return x >= 0 && x <= 200; }); get('marginPct', function (x) { return x >= 0 && x < 100; });
    if (!errors.length) SHIFTS.forEach(function (s) { if (v['hrs' + s[0]] > 0 && !(v['pay' + s[0]] > 0)) errors.push('pay' + s[0]); });
    var hours = 0; SHIFTS.forEach(function (s) { hours += v['hrs' + s[0]] || 0; });
    if (!errors.length && !(hours > 0)) errors.push('hours');
    if (errors.length) return { valid: false, errors: errors };
    var oc = v.onCostPct / 100, ad = v.adminPct / 100, m = v.marginPct / 100, rev = 0, wages = 0, onc = 0, uni = 0;
    var shifts = SHIFTS.map(function (s) {
      var pay = v['pay' + s[0]], h = v['hrs' + s[0]], loaded = pay * (1 + oc) + v.uniformPerHour, cost = loaded * (1 + ad), charge = c(cost / (1 - m));
      rev += charge * h; wages += pay * h; onc += pay * oc * h; uni += v.uniformPerHour * h;
      return { key: s[0].toLowerCase(), name: s[1], pay: pay, hours: h, loaded: c(loaded), cost: c(cost), breakEven: c(cost), charge: charge, revenue: c(charge * h), wages: c(pay * h) };
    });
    var direct = wages + onc + uni, admin = direct * ad, gross = rev - direct, net = gross - admin, total = direct + admin, mo = 52 / 12;
    return { valid: true, errors: [], inputs: v, shifts: shifts, hours: c(hours), revenue: c(rev), wages: c(wages), onCosts: c(onc), uniform: c(uni), directCost: c(direct),
      grossMargin: c(gross), grossPct: rev > 0 ? c(gross / rev * 100) : null, admin: c(admin), totalCost: c(total), netMargin: c(net), netPct: rev > 0 ? c(net / rev * 100) : null,
      blendedRate: c(rev / hours), breakEvenRate: c(total / hours), monthlyRevenue: c(rev * mo), monthlyNet: c(net * mo), monthlyHours: c(hours * mo), isLoss: net < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, SHIFTS: SHIFTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SecurityCalc = api;
})(this);
