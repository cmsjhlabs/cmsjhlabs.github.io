(function (root) {
  // Nanny and babysitting agency margin: hourly bookings and permanent placements (an estimate from the figures entered).
  //   hourly: cost per hour = sitter pay x (1 + on-costs %);  margin per hour = charge rate - cost per hour;  margin % = margin per hour / charge rate
  //   per week = margin per hour x hours per week + booking fee x bookings per week;  annual margin per family = per week x weeks per year
  //   charge rate for a target margin = cost per hour / (1 - target margin %)
  //   placement: fee = annual salary x placement fee %;  guarantee risk cost = fee x replacement risk %  (the share of placements you expect to redo or refund)
  //   margin per placement = fee - recruitment cost - guarantee risk cost
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { sitterPay: 28, onCostPct: 15, chargeRate: 40, hoursPerWeek: 20, bookingFee: 20, bookingsPerWeek: 2, weeksPerYear: 48, targetMarginPct: 25,
    annualSalary: 60000, placementFeePct: 12, recruitmentCost: 800, guaranteeRiskPct: 10 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('sitterPay', money); get('onCostPct', function (x) { return x >= 0 && x <= 200; }); get('chargeRate', money);
    get('hoursPerWeek', function (x) { return x >= 0 && x <= 168; }); get('bookingFee', money); get('bookingsPerWeek', function (x) { return x >= 0 && x <= 100; });
    get('weeksPerYear', function (x) { return x >= 0 && x <= 52; }); get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    get('annualSalary', money); get('placementFeePct', pct); get('recruitmentCost', money); get('guaranteeRiskPct', pct);
    if (errors.length) return { valid: false, errors: errors };
    var cost = v.sitterPay * (1 + v.onCostPct / 100), mh = v.chargeRate - cost, fees = v.bookingFee * v.bookingsPerWeek;
    var hourWeek = mh * v.hoursPerWeek, week = hourWeek + fees, year = week * v.weeksPerYear;
    var fee = v.annualSalary * v.placementFeePct / 100, risk = fee * v.guaranteeRiskPct / 100, place = fee - v.recruitmentCost - risk;
    return { valid: true, errors: [], inputs: v,
      costPerHour: c(cost), onCostPerHour: c(cost - v.sitterPay), marginPerHour: c(mh), marginPct: v.chargeRate > 0 ? c(mh / v.chargeRate * 100) : null, isLoss: mh < -0.005,
      chargeForTarget: c(cost / (1 - v.targetMarginPct / 100)), billedPerWeek: c(v.chargeRate * v.hoursPerWeek + fees), hourlyMarginPerWeek: c(hourWeek), bookingFeesPerWeek: c(fees),
      marginPerWeek: c(week), annualMarginPerFamily: c(year), billedPerYear: c((v.chargeRate * v.hoursPerWeek + fees) * v.weeksPerYear),
      placementFee: c(fee), guaranteeCost: c(risk), marginPerPlacement: c(place), placementIsLoss: place < -0.005,
      placementVsHourlyYears: year > 0 ? c(place / year) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NannyCalc = api;
})(this);
