(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function parse(d) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(d || '')); return m ? { y: +m[1], m: +m[2] } : null; }
  function ym(t) { var y = Math.floor(t / 12), m = t % 12 + 1; return y + '-' + (m < 10 ? '0' : '') + m; }
  // Months left = whole calendar months from today's month to the target date's month
  // ((target year - this year) x 12 + target month - this month), minimum 1. The day of the month is ignored,
  // so 15 Dec 2026 -> 10 Apr 2027 is 4 months. A target in this month, or already passed, counts as 1.
  function monthsLeft(today, target) {
    var a = parse(today), b = parse(target);
    if (!a || !b) return null;
    return Math.max(1, (b.y - a.y) * 12 + (b.m - a.m));
  }
  // goals: [{name, target, saved, date:'YYYY-MM-DD'}], today: 'YYYY-MM-DD'.
  // Needed per month = max(0, target - saved) / months left. Contributions are scheduled in the months
  // starting this month, so a goal with 4 months left is funded this month and the next 3.
  function plan(goals, today) {
    var a = parse(today), rows = [], invalid = [];
    (goals || []).forEach(function (g, i) {
      var name = g.name || 'Goal ' + (i + 1), t = num(g.target), s = Math.max(0, num(g.saved)), months = monthsLeft(today, g.date);
      if (!(t > 0) || months === null) { if (String(g.target || '') !== '' || String(g.date || '') !== '') invalid.push(name); return; }
      var b = parse(g.date), raw = a ? (b.y - a.y) * 12 + (b.m - a.m) : 0, remaining = Math.max(0, t - s);
      rows.push({ name: name, target: t, saved: s, remaining: remaining, months: months, monthly: remaining / months,
        progress: Math.min(100, s / t * 100), done: remaining <= 0, overdue: raw < 0, date: g.date });
    });
    var totalMonthly = rows.reduce(function (x, r) { return x + r.monthly; }, 0);
    var totalRemaining = rows.reduce(function (x, r) { return x + r.remaining; }, 0);
    var span = rows.reduce(function (x, r) { return r.done ? x : Math.max(x, r.months); }, 0), timeline = [];
    var start = a ? a.y * 12 + a.m - 1 : 0;
    for (var k = 0; k < span; k++) {
      var active = rows.filter(function (r) { return !r.done && k < r.months; });
      timeline.push({ month: a ? ym(start + k) : '', total: active.reduce(function (x, r) { return x + r.monthly; }, 0),
        goals: active.map(function (r) { return r.name; }) });
    }
    return { rows: rows, totalMonthly: totalMonthly, totalRemaining: totalRemaining, timeline: timeline, invalid: invalid };
  }
  var api = { monthsLeft: monthsLeft, plan: plan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SinkingFundCalc = api;
})(this);
