(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // income = desired take-home after set-aside; expenses are paid from revenue before the set-aside.
  // revenue needed = income / (1 - setAside) + expenses
  function hourlyRate(o) {
    var income = num(o.income), expenses = num(o.expenses), setAside = num(o.setAsidePct) / 100;
    var weeksOff = num(o.weeksOff), hours = num(o.hoursPerWeek), nonBillable = num(o.nonBillablePct) / 100;
    var weeks = 52 - weeksOff, billableWeekly = hours * (1 - nonBillable);
    var r = { valid: setAside >= 0 && setAside < 1 && weeks > 0 && billableWeekly > 0 && nonBillable >= 0 && nonBillable < 1 };
    if (!r.valid) return r;
    r.workingWeeks = weeks;
    r.billableHoursPerWeek = billableWeekly;
    r.billableHoursPerYear = weeks * billableWeekly;
    r.revenueNeeded = income / (1 - setAside) + expenses;
    r.hourly = r.revenueNeeded / r.billableHoursPerYear;
    r.billableHoursPerDay = billableWeekly / 5;
    r.day = r.hourly * r.billableHoursPerDay;
    return r;
  }
  function projectPrice(o) {
    var hours = num(o.hours), rate = num(o.rate), buffer = num(o.bufferPct) / 100;
    var base = hours * rate;
    return { base: base, buffer: base * buffer, price: base * (1 + buffer) };
  }
  var api = { hourlyRate: hourlyRate, projectPrice: projectPrice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FreelanceRateCalc = api;
})(this);
