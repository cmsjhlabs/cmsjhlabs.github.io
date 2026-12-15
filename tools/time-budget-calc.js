(function (root) {
  // Weekly time budget: a week has 7 x 24 = 168 hours.
  //   weekly hours per category = hours x 7 (per day), x 5 (per weekday, Monday to Friday) or as entered (per week)
  //   % of week = weekly hours / 168 x 100; free hours = 168 - total planned (negative = over-booked)
  //   target (optional, hours a week): difference = planned - target (positive = more than the target)
  var WEEK = 168, MAX = 10, MULT = { day: 7, weekday: 5, week: 1 }, CAP = { day: 24, weekday: 24, week: 168 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { categories: [{ name: 'Sleep', hours: 8, per: 'day', target: 56 }, { name: 'Work', hours: 8, per: 'weekday', target: 40 },
    { name: 'Commute', hours: 1, per: 'weekday', target: '' }, { name: 'Chores and errands', hours: 1, per: 'day', target: 5 },
    { name: 'Meals and personal care', hours: 1.5, per: 'day', target: '' }, { name: 'Exercise', hours: 3, per: 'week', target: 5 },
    { name: 'Family and friends', hours: 14, per: 'week', target: 20 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], cats = [];
    (input.categories || []).slice(0, MAX).forEach(function (c, i) {
      c = c || {}; var h = num(c.hours), t = num(c.target), per = MULT[c.per] ? c.per : 'week';
      if (h === null && t === null) return; // empty row
      if (h === null) h = 0;
      if (!(h >= 0 && h <= CAP[per]) || (t !== null && !(t >= 0 && t <= WEEK))) { errors.push('cat' + (i + 1)); return; }
      cats.push({ row: i + 1, name: String(c.name || '').trim() || 'Category ' + (i + 1), hours: h, per: per, target: t });
    });
    if (!errors.length && !cats.length) errors.push('categories');
    if (errors.length) return { valid: false, errors: errors };
    var total = 0, tsum = 0, tcount = 0;
    var rows = cats.map(function (c) {
      var wk = c.hours * MULT[c.per]; total += wk; if (c.target !== null) { tsum += c.target; tcount++; }
      return { row: c.row, name: c.name, hours: c.hours, per: c.per, weekly: wk, perDay: wk / 7, pct: wk / WEEK * 100, target: c.target,
        diff: c.target === null ? null : wk - c.target };
    });
    var free = WEEK - total;
    return { valid: true, errors: [], rows: rows, count: rows.length, totalPlanned: total, plannedPct: total / WEEK * 100, free: free, freePct: free / WEEK * 100,
      freePerDay: free / 7, overBooked: free < -1e-9, largest: rows.reduce(function (a, b) { return b.weekly > a.weekly ? b : a; }),
      targetTotal: tcount ? tsum : null, over: rows.filter(function (r) { return r.diff !== null && r.diff > 1e-9; }).map(function (r) { return r.name; }),
      under: rows.filter(function (r) { return r.diff !== null && r.diff < -1e-9; }).map(function (r) { return r.name; }) };
  }
  var api = { DEFAULTS: DEFAULTS, WEEK: WEEK, MAX: MAX, MULT: MULT, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TimeBudgetCalc = api;
})(this);
