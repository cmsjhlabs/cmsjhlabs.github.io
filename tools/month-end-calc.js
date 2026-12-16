(function (root) {
  // Month-end close schedule (matches Excel WORKDAY with a holiday list):
  //   day 0 (WD0) = the last working day on or before the month end date  = WORKDAY(monthEnd + 1, -1, holidays)
  //   task due date = WORKDAY(WD0, offset, holidays): WD-2 is 2 working days before day 0, WD+3 is 3 working days after it
  //   weekends (Sat, Sun) and listed holidays are skipped; a holiday on a weekend or listed twice counts once
  //   close target date = the latest due date;  % done = done tasks / tasks
  //   as of a chosen date a task is Overdue if it is not done and due before that date, Due today if due on it
  // Dates are ISO yyyy-mm-dd and handled as UTC day numbers.
  var DAY = 86400000, MAX = 20, MIN_OFF = -2, MAX_OFF = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function parse(s) {
    var m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(String(s == null ? '' : s)); if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return Math.round(t / DAY);
  }
  function fmt(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function dow(n) { return new Date(n * DAY).getUTCDay(); }
  function parseHolidays(h) {
    var list = Array.isArray(h) ? h : String(h == null ? '' : h).split(/[\n,;]+/), days = {}, bad = [];
    list.forEach(function (x) { var t = String(x).replace(/#.*$/, '').trim(); if (!t) return; var n = parse(t.split(/\s+/)[0]); if (n === null) bad.push(t); else days[n] = true; });
    return { days: days, bad: bad };
  }
  function working(n, hol) { var d = dow(n); return d !== 0 && d !== 6 && !hol[n]; }
  function addWorkdays(s, k, hol) { var step = k < 0 ? -1 : 1, left = Math.abs(k), n = s; while (left > 0) { n += step; if (working(n, hol)) left--; } return n; }
  function workdaysBetween(a, b, hol) { var c = 0; for (var n = a; n <= b; n++) if (working(n, hol)) c++; return c; } // both ends counted
  // offset: a whole number, optionally written +3, WD+3, WD-2 or WD0; blank gives null, anything else NaN
  function parseOffset(v) { if (blank(v)) return null; var s = String(v).replace(/\s/g, '').replace(/^wd/i, ''); return /^[+-]?\d+$/.test(s) ? Number(s) : NaN; }
  function yes(v) { var s = String(v == null ? '' : v).trim().toLowerCase(); return s === 'y' || s === 'yes' || s === 'true' || s === 'x' || s === 'done'; }
  function no(v) { var s = String(v == null ? '' : v).trim().toLowerCase(); return s === '' || s === 'n' || s === 'no' || s === 'false'; }
  var DEFAULTS = { monthEnd: '2026-12-31', asOf: '2027-01-08', holidays: '2027-01-01 New Year\'s Day\n2027-01-12 Local holiday', tasks: [
    { name: 'Chase expense reports', offset: -2, done: 'Y' },
    { name: 'Cut off purchase invoices', offset: 0, done: 'Y' },
    { name: 'Post payroll accruals', offset: 1, done: 'Y' },
    { name: 'Reconcile bank accounts', offset: 2, done: 'N' },
    { name: 'Post depreciation', offset: 3, done: 'Y' },
    { name: 'Reconcile receivables', offset: 3, done: 'N' },
    { name: 'Review prepaid expenses', offset: 5, done: 'N' },
    { name: 'Count and value inventory', offset: 6, done: 'N' },
    { name: 'Run the trial balance', offset: 7, done: 'N' },
    { name: 'Management review and sign-off', offset: 10, done: 'N' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], me = parse(input.monthEnd), asOf = blank(input.asOf) ? null : parse(input.asOf), h = parseHolidays(input.holidays), list = (input.tasks || []).slice(0, MAX), tasks = [], i;
    if (me === null) errors.push('monthEnd');
    if (!blank(input.asOf) && asOf === null) errors.push('asOf');
    if (h.bad.length) errors.push('holidays');
    for (i = 0; i < list.length; i++) {
      var t = list[i] || {}, name = blank(t.name) ? '' : String(t.name).trim(), off = parseOffset(t.offset);
      if (name === '' && off === null && !yes(t.done)) continue; // empty row (done = N or blank)
      if (off === null || isNaN(off) || off < MIN_OFF || off > MAX_OFF || !(yes(t.done) || no(t.done))) { errors.push('task' + (i + 1)); continue; }
      tasks.push({ name: name || 'Task ' + (i + 1), offset: off, done: yes(t.done) });
    }
    if (!errors.length && !tasks.length) errors.push('tasks');
    if (errors.length) return { valid: false, errors: errors };
    var wd0 = addWorkdays(me + 1, -1, h.days), overdue = 0, dueToday = 0, doneN = 0, target = -Infinity, firstDue = Infinity;
    tasks.forEach(function (t) {
      var d = addWorkdays(wd0, t.offset, h.days); t.dueDay = d; t.due = fmt(d); t.dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow(d)];
      t.label = 'WD' + (t.offset < 0 ? '-' + (-t.offset) : t.offset === 0 ? '0' : '+' + t.offset);
      if (t.done) { t.status = 'Done'; t.daysOverdue = 0; doneN++; }
      else if (asOf === null) { t.status = 'Open'; t.daysOverdue = 0; }
      else if (d < asOf) { t.status = 'Overdue'; t.daysOverdue = asOf - d; overdue++; }
      else if (d === asOf) { t.status = 'Due today'; t.daysOverdue = 0; dueToday++; }
      else { t.status = 'Upcoming'; t.daysOverdue = 0; }
      if (d > target) target = d; if (d < firstDue) firstDue = d;
    });
    return { valid: true, errors: [], monthEnd: fmt(me), wd0: fmt(wd0), asOf: asOf === null ? null : fmt(asOf), count: tasks.length, tasks: tasks,
      holidayCount: Object.keys(h.days).length, done: doneN, open: tasks.length - doneN, pctDone: Math.round(doneN / tasks.length * 1000) / 10,
      overdue: overdue, dueToday: dueToday, firstDue: fmt(firstDue), target: fmt(target),
      targetOffset: Math.max.apply(null, tasks.map(function (t) { return t.offset; })),
      // working days left after the as-of date, up to and including the close target (0 once it has passed)
      wdLeft: asOf === null ? null : (target > asOf ? workdaysBetween(asOf + 1, target, h.days) : 0),
      targetPassed: asOf === null ? null : target < asOf };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, MIN_OFF: MIN_OFF, MAX_OFF: MAX_OFF, parse: parse, parseOffset: parseOffset, fmt: fmt, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MonthEndCalc = api;
})(this);
