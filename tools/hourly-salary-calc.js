(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  // Paid weeks = weeks per year - unpaid weeks off. Annual pay = hourly rate x hours per week x paid weeks.
  // Weekly and fortnightly figures are annual pay averaged over all weeks in the year (weekly = annual / weeks per year,
  // fortnightly = weekly x 2), and monthly = annual / 12, so unpaid time off lowers every figure.
  // o: {mode:'hourly'|'salary', rate, salary, period:'year'|'month'|'fortnight'|'week', hoursPerWeek, weeksPerYear, unpaidWeeks}
  function convert(o) {
    o = o || {};
    var hours = num(o.hoursPerWeek), weeks = blank(o.weeksPerYear) ? 52 : num(o.weeksPerYear), unpaid = Math.max(0, num(o.unpaidWeeks));
    var paidWeeks = weeks - unpaid, errors = [];
    if (!(hours > 0)) errors.push('hours');
    if (!(weeks > 0) || weeks > 53) errors.push('weeks');
    else if (!(paidWeeks > 0)) errors.push('unpaid');
    if (errors.length) return { valid: false, errors: errors };
    var annual, rate;
    if (o.mode === 'salary') {
      var s = Math.max(0, num(o.salary)), p = o.period || 'year';
      annual = p === 'month' ? s * 12 : p === 'fortnight' ? s * weeks / 2 : p === 'week' ? s * weeks : s;
      rate = annual / (hours * paidWeeks);
    } else {
      rate = Math.max(0, num(o.rate));
      annual = rate * hours * paidWeeks;
    }
    var weekly = annual / weeks;
    return { valid: true, rate: rate, annual: annual, monthly: annual / 12, fortnightly: weekly * 2, weekly: weekly,
      paidWeeks: paidWeeks, paidHours: hours * paidWeeks, hoursPerWeek: hours, weeksPerYear: weeks };
  }
  var api = { convert: convert };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HourlySalaryCalc = api;
})(this);
