(function (root) {
  // True yearly cost of an employee to the employer:
  //   base pay = salary, or hourly rate x hours per week x 52 (paid leave is paid, so all 52 weeks count)
  //   + employer payroll taxes (% of base) + employer retirement/pension contributions (% of base)
  //   + benefits + equipment and software + training (per year)
  //   + recruiting cost (one-off) / expected tenure in years
  // Productive hours = paid hours (hours per week x 52) - paid leave days x hours per day (hours per week / days per week).
  // Cost per productive hour = total / productive hours; multiplier = total / base pay.
  // Rates differ by country, state and employer: the user enters their own percentages.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { payType: 'salary', salary: 60000, hourly: 30, hoursPerWeek: 40, daysPerWeek: 5, payrollPct: 5, retirementPct: 10, benefits: 4000,
    equipment: 2500, training: 1000, recruiting: 6000, tenure: 3, leaveDays: 25 };
  var YEARLY = ['benefits', 'equipment', 'training'];
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [], payType = input.payType === 'hourly' ? 'hourly' : 'salary';
    ['salary', 'hourly', 'hoursPerWeek', 'daysPerWeek', 'payrollPct', 'retirementPct', 'recruiting', 'tenure', 'leaveDays'].concat(YEARLY).forEach(function (k) { v[k] = num(input[k]); });
    ['payrollPct', 'retirementPct', 'recruiting', 'leaveDays'].concat(YEARLY).forEach(function (k) { if (v[k] === null) v[k] = 0; });
    if (payType === 'salary' && (v.salary === null || !(v.salary > 0))) errors.push('salary');
    if (payType === 'hourly' && (v.hourly === null || !(v.hourly > 0))) errors.push('hourly');
    if (v.hoursPerWeek === null || !(v.hoursPerWeek > 0) || v.hoursPerWeek > 168) errors.push('hoursPerWeek');
    if (v.daysPerWeek === null || !(v.daysPerWeek >= 1) || v.daysPerWeek > 7) errors.push('daysPerWeek');
    ['payrollPct', 'retirementPct'].forEach(function (k) { if (!(v[k] >= 0) || v[k] > 100) errors.push(k); });
    YEARLY.concat(['recruiting']).forEach(function (k) { if (!(v[k] >= 0)) errors.push(k); });
    if (v.recruiting > 0 && (v.tenure === null || !(v.tenure > 0) || v.tenure > 50)) errors.push('tenure');
    else if (v.tenure !== null && (!(v.tenure > 0) || v.tenure > 50)) errors.push('tenure');
    var paidHours = v.hoursPerWeek * 52, hoursPerDay = v.hoursPerWeek / v.daysPerWeek;
    if (!(v.leaveDays >= 0) || (errors.indexOf('hoursPerWeek') < 0 && errors.indexOf('daysPerWeek') < 0 && v.leaveDays * hoursPerDay >= paidHours)) errors.push('leaveDays');
    if (errors.length) return { valid: false, errors: errors };
    var base = payType === 'hourly' ? v.hourly * paidHours : v.salary;
    var parts = { base: base, payroll: base * v.payrollPct / 100, retirement: base * v.retirementPct / 100, benefits: v.benefits, equipment: v.equipment,
      training: v.training, recruiting: v.recruiting > 0 ? v.recruiting / v.tenure : 0 };
    var total = 0; Object.keys(parts).forEach(function (k) { total += parts[k]; });
    var leaveHours = v.leaveDays * hoursPerDay, productive = paidHours - leaveHours;
    return { valid: true, errors: [], payType: payType, parts: parts, base: base, onCosts: total - base, total: total, perMonth: total / 12, perWeek: total / 52,
      multiplier: total / base, paidHours: paidHours, hoursPerDay: hoursPerDay, leaveHours: leaveHours, productiveHours: productive,
      baseHourly: base / paidHours, costPerPaidHour: total / paidHours, costPerProductiveHour: total / productive, hourlyMultiplier: (total / productive) / (base / paidHours),
      leaveCost: base / paidHours * leaveHours,
      shares: Object.keys(parts).map(function (k) { return { key: k, amount: parts[k], pct: total > 0 ? parts[k] / total * 100 : 0 }; }) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EmployeeCostCalc = api;
})(this);
