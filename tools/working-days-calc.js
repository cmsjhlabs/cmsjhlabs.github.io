(function (root) {
  // Working days between two dates, matching Excel NETWORKDAYS / NETWORKDAYS.INTL: the start and end dates are both
  // counted if they are working days, weekend days and listed holidays are skipped, and a holiday that falls on a
  // weekend (or is listed twice) is only skipped once. If the start is after the end the result is negative.
  // addWorkdays matches WORKDAY / WORKDAY.INTL: the start date itself is not counted, so 1 working day after a Friday
  // is the Monday, and 0 returns the start date unchanged. Dates are ISO yyyy-mm-dd and handled as UTC day numbers.
  var DAY = 86400000, NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function parse(s) {
    var m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(String(s == null ? '' : s)); if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return Math.round(t / DAY);
  }
  function fmt(n) { var d = new Date(n * DAY); return d.toISOString().slice(0, 10); }
  function dow(n) { return new Date(n * DAY).getUTCDay(); } // 0 = Sunday
  // weekend: array of weekday numbers (0 = Sun ... 6 = Sat), default Saturday and Sunday
  function weekendSet(w) { var s = {}; (w || [0, 6]).forEach(function (d) { s[+d] = true; }); return s; }
  // Excel NETWORKDAYS.INTL weekend string: 7 digits Monday to Sunday, 1 = weekend day. Sat + Sun = "0000011".
  function weekendString(w) { var s = weekendSet(w), o = ''; for (var i = 1; i <= 7; i++) o += s[i % 7] ? '1' : '0'; return o; }
  // holidays: array of strings or one text block (one per line, or separated by commas/semicolons). Returns days + bad entries.
  function parseHolidays(h) {
    var list = Array.isArray(h) ? h : String(h == null ? '' : h).split(/[\n,;]+/), days = {}, bad = [];
    list.forEach(function (x) { var t = String(x).replace(/#.*$/, '').trim(); if (!t) return; var n = parse(t.split(/\s+/)[0]); if (n === null) bad.push(t); else days[n] = true; });
    return { days: Object.keys(days).map(Number).sort(function (a, b) { return a - b; }), bad: bad };
  }
  function isWorking(n, wk, hol) { return !wk[dow(n)] && !hol[n]; }
  function holSet(days) { var o = {}; (days || []).forEach(function (d) { o[d] = true; }); return o; }
  // day numbers in, count out
  function networkDays(s, e, weekend, holidayDays) {
    var sign = 1; if (s > e) { var t = s; s = e; e = t; sign = -1; }
    var wk = weekendSet(weekend), hol = holSet(holidayDays), c = 0;
    for (var n = s; n <= e; n++) if (isWorking(n, wk, hol)) c++;
    return sign * c;
  }
  function addWorkdays(s, days, weekend, holidayDays) {
    var wk = weekendSet(weekend), hol = holSet(holidayDays), step = days < 0 ? -1 : 1, left = Math.abs(days), n = s;
    while (left > 0) { n += step; if (isWorking(n, wk, hol)) left--; }
    return n;
  }
  var DEFAULTS = { start: '2026-12-01', end: '2026-12-31', weekend: [0, 6], holidays: '2026-12-25\n2026-12-26\n2026-12-28', addDays: 20 };
  // input: { start, end, weekend: [0..6], holidays: text or array, addDays (blank = skip) }
  function calculate(input) {
    input = input || {};
    var s = parse(input.start), e = parse(input.end), weekend = input.weekend || [0, 6], h = parseHolidays(input.holidays), errors = [];
    var add = blank(input.addDays) ? null : Number(String(input.addDays).trim());
    if (s === null) errors.push('start');
    if (e === null && !blank(input.end)) errors.push('end');
    if (weekendString(weekend) === '1111111') errors.push('weekend');
    if (h.bad.length) errors.push('holidays');
    if (add !== null && !(isFinite(add) && Math.floor(add) === add && Math.abs(add) <= 100000)) errors.push('addDays');
    if (s !== null && e !== null && Math.abs(e - s) > 366 * 200) errors.push('end');
    if (errors.length) return { valid: false, errors: errors, badHolidays: h.bad };
    var r = { valid: true, errors: [], weekendString: weekendString(weekend), holidaysListed: h.days.length };
    if (e !== null) {
      var lo = Math.min(s, e), hi = Math.max(s, e), wk = weekendSet(weekend), weekendCount = 0, hols = [];
      for (var n = lo; n <= hi; n++) { if (wk[dow(n)]) weekendCount++; }
      h.days.forEach(function (d) { if (d >= lo && d <= hi && !wk[dow(d)]) hols.push(fmt(d)); });
      r.workingDays = networkDays(s, e, weekend, h.days); r.calendarDays = hi - lo + 1; r.weekendDays = weekendCount;
      r.holidaysExcluded = hols.length; r.holidaysUsed = hols; r.weeks = Math.abs(r.workingDays) / (7 - r.weekendString.replace(/0/g, '').length);
    } else { r.workingDays = null; }
    if (add !== null) { var a = addWorkdays(s, add, weekend, h.days); r.addDays = add; r.workdayResult = fmt(a); r.workdayDow = NAMES[dow(a)]; }
    else { r.addDays = null; r.workdayResult = null; }
    r.startDow = NAMES[dow(s)]; r.endDow = e === null ? null : NAMES[dow(e)];
    return r;
  }
  // convenience wrappers on ISO strings
  function NETWORKDAYS(a, b, holidays, weekend) { return networkDays(parse(a), parse(b), weekend, parseHolidays(holidays || []).days); }
  function WORKDAY(a, d, holidays, weekend) { return fmt(addWorkdays(parse(a), d, weekend, parseHolidays(holidays || []).days)); }
  var api = { DEFAULTS: DEFAULTS, NAMES: NAMES, parse: parse, fmt: fmt, dow: dow, weekendString: weekendString, parseHolidays: parseHolidays,
    networkDays: networkDays, addWorkdays: addWorkdays, NETWORKDAYS: NETWORKDAYS, WORKDAY: WORKDAY, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WorkingDaysCalc = api;
})(this);
