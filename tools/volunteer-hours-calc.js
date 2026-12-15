(function (root) {
  // Volunteer hours and estimated value for up to 15 volunteers:
  //   total hours = sum of each volunteer's hours; average = total / volunteers with hours entered
  //   estimated value = total hours x your value per hour (you choose the rate: there is no built-in official rate)
  //   milestone (optional): volunteers whose hours are at or above it
  //   shifts: fill rate = shifts filled / shifts needed x 100; open shifts = max(0, needed - filled)
  var MAX = 15;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function whole(n) { return n >= 0 && Math.floor(n) === n; }
  var DEFAULTS = { rate: 25, milestone: 15, shiftsNeeded: 30, shiftsFilled: 24, volunteers: [{ name: 'Ana', hours: 12.5 }, { name: 'Ben', hours: 8 },
    { name: 'Cara', hours: 20 }, { name: 'Dan', hours: 4.5 }, { name: 'Eve', hours: 15 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], vols = [], rate = num(input.rate), ms = num(input.milestone), need = num(input.shiftsNeeded), fill = num(input.shiftsFilled);
    if (rate !== null && !(rate >= 0)) errors.push('rate');
    if (ms !== null && !(ms > 0)) errors.push('milestone');
    if (need !== null && !(need > 0 && whole(need))) errors.push('shiftsNeeded');
    if (fill !== null && !whole(fill)) errors.push('shiftsFilled');
    (input.volunteers || []).slice(0, MAX).forEach(function (v, i) {
      v = v || {}; var h = num(v.hours);
      if (h === null) return; // empty row (a name with no hours is ignored)
      if (!(h >= 0 && h <= 10000)) { errors.push('vol' + (i + 1)); return; }
      vols.push({ row: i + 1, name: String(v.name || '').trim() || 'Volunteer ' + (i + 1), hours: h });
    });
    if (!errors.length && !vols.length) errors.push('volunteers');
    if (errors.length) return { valid: false, errors: errors };
    var total = 0; vols.forEach(function (v) { total += v.hours; });
    var rows = vols.map(function (v) {
      return { row: v.row, name: v.name, hours: v.hours, value: rate === null ? null : v.hours * rate, share: total > 0 ? v.hours / total * 100 : 0,
        milestone: ms !== null && v.hours >= ms - 1e-9, toMilestone: ms === null ? null : Math.max(0, ms - v.hours) };
    });
    var reached = rows.filter(function (r) { return r.milestone; });
    return { valid: true, errors: [], rate: rate, milestone: ms, rows: rows, count: rows.length, totalHours: total, average: total / rows.length,
      value: rate === null ? null : total * rate, averageValue: rate === null ? null : total * rate / rows.length,
      top: rows.reduce(function (a, b) { return b.hours > a.hours ? b : a; }),
      reached: reached.map(function (r) { return r.name; }), reachedCount: reached.length,
      shiftsNeeded: need, shiftsFilled: fill, fillRate: need !== null && fill !== null ? fill / need * 100 : null,
      openShifts: need !== null && fill !== null ? Math.max(0, need - fill) : null, extraShifts: need !== null && fill !== null ? Math.max(0, fill - need) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VolunteerHoursCalc = api;
})(this);
