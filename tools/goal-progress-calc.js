(function (root) {
  // Goal progress against a straight-line plan. Works for goals that go up (savings, books read) and down (a debt balance):
  //   % complete = (current - start) / (target - start) x 100
  //   plan % for today = (today - start date) / (deadline - start date) x 100, kept between 0 and 100
  //   plan value for today = start + (target - start) x plan %; on track when % complete >= plan %
  //   still to go = |target - current| (0 once reached); per week = still to go / (days left / 7); per month = still to go / (days left / 30.4375)
  //   pace so far = (current - start) / weeks since the start date; projected date = today + still to go / daily pace so far
  var DAY = 864e5, MONTH = 365.25 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function parseDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(s, n) { return iso(parseDate(s) + n * DAY); }
  var DEFAULTS = { start: 0, target: 6000, current: 1200, startDate: '2026-09-16', deadline: '2027-09-15', today: '2026-12-16' };
  var EXAMPLE_DEBT = { start: 12000, target: 0, current: 9000 };
  function calculate(input) {
    input = input || {};
    var errors = [], s = num(input.start), tg = num(input.target), c = num(input.current), sd = parseDate(input.startDate), dl = parseDate(input.deadline), td = parseDate(input.today);
    if (s === null || isNaN(s)) errors.push('start');
    if (tg === null || isNaN(tg) || (s !== null && tg === s)) errors.push('target');
    if (c === null || isNaN(c)) errors.push('current');
    if (sd === null) errors.push('startDate');
    if (dl === null || (sd !== null && !(dl > sd))) errors.push('deadline');
    if (td === null) errors.push('today');
    if (errors.length) return { valid: false, errors: errors };
    var span = tg - s, dir = span > 0 ? 'up' : 'down', pct = (c - s) / span * 100, totalDays = Math.round((dl - sd) / DAY), elapsed = Math.round((td - sd) / DAY),
      daysLeft = Math.round((dl - td) / DAY), plan = Math.min(100, Math.max(0, elapsed / totalDays * 100)), planValue = s + span * plan / 100,
      reached = pct >= 100 - 1e-9, toGo = reached ? 0 : Math.abs(tg - c), diff = pct - plan, status;
    if (reached) status = 'reached'; else if (daysLeft <= 0) status = 'overdue'; else status = diff >= -1e-9 ? 'on track' : 'behind';
    var r = { valid: true, errors: [], direction: dir, start: s, target: tg, current: c, pctComplete: pct, planPct: plan, planValue: planValue, pointsVsPlan: diff,
      aheadBy: (c - planValue) * (dir === 'up' ? 1 : -1), status: status, toGo: toGo, totalDays: totalDays, elapsedDays: elapsed, daysLeft: daysLeft,
      perWeek: null, perMonth: null, pacePerWeek: null, projectedDate: null, projectedVsDeadline: null };
    if (!reached && daysLeft > 0) { r.perWeek = toGo / (daysLeft / 7); r.perMonth = toGo / (daysLeft / MONTH); }
    if (elapsed > 0) {
      r.pacePerWeek = (c - s) * (dir === 'up' ? 1 : -1) / (elapsed / 7); // progress per week in the goal's direction
      if (!reached && r.pacePerWeek > 0) { var need = Math.ceil(toGo / (r.pacePerWeek / 7) - 1e-9); r.projectedDate = iso(td + need * DAY); r.projectedVsDeadline = need - daysLeft; }
    }
    return r;
  }
  var api = { DEFAULTS: DEFAULTS, EXAMPLE_DEBT: EXAMPLE_DEBT, MONTH: MONTH, num: num, r2: r2, parseDate: parseDate, addDays: addDays, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GoalProgressCalc = api;
})(this);
