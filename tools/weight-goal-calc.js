(function (root) {
  // Weight goal planner (a planning aid, not medical advice):
  //   to go = current - goal (a loss; a goal above current is treated as a gain); progress = (start - current) / (start - goal) x 100
  //   by a goal date: weeks = days from today / 7; weekly rate needed = to go / weeks
  //   at a weekly pace: weeks needed = to go / pace; projected date = today + weeks x 7 days, rounded up to a whole day
  var LB = 2.20462262185; // pounds per kilogram
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function parseDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(s, n) { return iso(parseDate(s) + n * 864e5); }
  var DEFAULTS = { unit: 'kg', start: 92, current: 88, goal: 80, today: '2026-12-16', goalDate: '2027-04-07', pace: 0.5 };
  function calculate(input) {
    input = input || {};
    var errors = [], unit = input.unit === 'lb' ? 'lb' : 'kg', max = unit === 'lb' ? 1500 : 700;
    var start = num(input.start), cur = num(input.current), goal = num(input.goal), pace = num(input.pace), today = parseDate(input.today), gd = blank(input.goalDate) ? null : parseDate(input.goalDate);
    if (cur === null || !(cur > 0 && cur <= max)) errors.push('current');
    if (goal === null || !(goal > 0 && goal <= max)) errors.push('goal');
    if (start !== null && !(start > 0 && start <= max)) errors.push('start');
    if (pace !== null && !(pace > 0 && pace <= max)) errors.push('pace');
    if (today === null) errors.push('today');
    if (!blank(input.goalDate) && (gd === null || (today !== null && !(gd > today)))) errors.push('goalDate');
    if (errors.length) return { valid: false, errors: errors };
    var diff = cur - goal, dir = diff > 0 ? 'lose' : diff < 0 ? 'gain' : 'reached', toGo = Math.abs(diff), other = unit === 'kg' ? LB : 1 / LB, r = { valid: true, errors: [], unit: unit,
      otherUnit: unit === 'kg' ? 'lb' : 'kg', direction: dir, toGo: toGo, toGoOther: toGo * other, current: cur, goal: goal, start: start, changeSoFar: null, progressPct: null,
      days: null, weeks: null, neededRate: null, neededRateOther: null, weeksAtPace: null, projectedDate: null, projectedDays: null, pace: pace, paceVsNeeded: null };
    if (start !== null) {
      r.changeSoFar = start - cur; // positive = lost
      if (start !== goal) r.progressPct = (start - cur) / (start - goal) * 100;
    }
    if (gd !== null) { r.days = Math.round((gd - today) / 864e5); r.weeks = r.days / 7; r.neededRate = toGo / r.weeks; r.neededRateOther = r.neededRate * other; }
    if (pace !== null) {
      r.weeksAtPace = toGo / pace; r.projectedDays = Math.max(0, Math.ceil(r.weeksAtPace * 7 - 1e-9)); r.projectedDate = iso(today + r.projectedDays * 864e5);
      if (r.days !== null) r.paceVsNeeded = r.projectedDays - r.days; // positive = later than the goal date
    }
    return r;
  }
  var api = { DEFAULTS: DEFAULTS, LB: LB, num: num, r2: r2, parseDate: parseDate, addDays: addDays, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WeightGoalCalc = api;
})(this);
