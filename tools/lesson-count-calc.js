(function (root) {
  // School term and lesson count, matching Excel NETWORKDAYS.INTL:
  //   teaching days in a term = days from start to end (both counted) that fall on a selected teaching weekday and
  //                             are not a listed holiday or closure date (a closure on a non-teaching day, outside every
  //                             term or listed twice is only skipped once, or not at all)
  //   weeks in term           = Monday-to-Sunday weeks that contain at least one teaching day
  //   full-week equivalent    = teaching days / teaching days per week
  //   lessons (estimate)      = lessons per week x teaching days / teaching days per week
  //   school week (as-of)     = whole weeks from the Monday of the school year start to the Monday of the as-of date, + 1
  //   week of term            = the same, counted from the Monday of the term start
  //   teaching week of year   = weeks in earlier terms + week of the current term (breaks not counted)
  // Dates are ISO yyyy-mm-dd and handled as UTC day numbers (no time zones).
  var DAY = 86400000, MAXT = 4, MAXH = 15, NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function day(s) { // 'YYYY-MM-DD' -> whole days since 1970-01-01 (UTC), null when blank, NaN when invalid
    if (blank(s)) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(t / DAY) : NaN;
  }
  function iso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function dow(n) { return ((n % 7) + 7 + 4) % 7; } // 1970-01-01 was a Thursday; 0 = Sunday
  function monday(n) { return n - ((dow(n) + 6) % 7); }
  var DEFAULTS = { yearStart: '2027-02-01', asOf: '2027-05-19', lessonsPerWeek: 3, weekdays: [1, 2, 3, 4, 5],
    terms: [{ name: 'Term 1', start: '2027-02-01', end: '2027-04-09' }, { name: 'Term 2', start: '2027-04-26', end: '2027-07-02' },
      { name: 'Term 3', start: '2027-07-19', end: '2027-09-24' }, { name: 'Term 4', start: '2027-10-11', end: '2027-12-10' }],
    holidays: ['2027-03-26', '2027-03-29', '2027-04-12', '2027-06-14', '2027-08-20', '2027-10-16'] };
  function calculate(input) {
    input = input || {};
    var errors = [], terms = [], hol = {}, wd = {};
    (input.weekdays || []).forEach(function (d) { d = +d; if (d >= 1 && d <= 5) wd[d] = true; });
    var perWeek = Object.keys(wd).length;
    if (!perWeek) errors.push('weekdays');
    var lpw = num(input.lessonsPerWeek);
    if (lpw !== null && !(lpw > 0 && lpw <= 50)) errors.push('lessonsPerWeek');
    var ys = day(input.yearStart), asOf = day(input.asOf);
    if (ys !== null && isNaN(ys)) errors.push('yearStart');
    if (asOf !== null && isNaN(asOf)) errors.push('asOf');
    (input.terms || []).slice(0, MAXT).forEach(function (t, i) {
      t = t || {}; var s = day(t.start), e = day(t.end);
      if (s === null && e === null) return; // empty row (a name on its own is ignored)
      if (s === null || e === null || isNaN(s) || isNaN(e) || e < s || e - s > 400) { errors.push('term' + (i + 1)); return; }
      terms.push({ row: i + 1, name: String(t.name || '').trim() || 'Term ' + (i + 1), startDay: s, endDay: e });
    });
    (input.holidays || []).slice(0, MAXH).forEach(function (h, i) { var d = day(h); if (d === null) return; if (isNaN(d)) errors.push('holiday' + (i + 1)); else hol[d] = true; });
    terms.sort(function (a, b) { return a.startDay - b.startDay || a.row - b.row; });
    for (var k = 1; k < terms.length; k++) if (terms[k].startDay <= terms[k - 1].endDay) { errors.push('overlap'); break; }
    if (!errors.length && !terms.length) errors.push('terms');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    if (ys === null) ys = terms[0].startDay;
    var total = { days: 0, weeks: 0, closures: 0, weekdays: 0 }, before = 0, weeksBefore = 0, cur = null;
    terms.forEach(function (t) {
      var days = 0, closed = 0, wk = {}, all = 0;
      for (var d = t.startDay; d <= t.endDay; d++) {
        if (!wd[dow(d)]) continue;
        all++;
        if (hol[d]) { closed++; continue; }
        days++; wk[monday(d)] = true;
        if (asOf !== null && d < asOf) before++;
      }
      t.start = iso(t.startDay); t.end = iso(t.endDay); t.scheduledDays = all; t.closures = closed; t.teachingDays = days;
      t.weeks = Object.keys(wk).length; t.calendarWeeks = (monday(t.endDay) - monday(t.startDay)) / 7 + 1;
      t.fullWeeks = days / perWeek; t.lessons = lpw === null ? null : lpw * days / perWeek; t.wholeLessons = t.lessons === null ? null : Math.floor(t.lessons + 1e-9);
      if (asOf !== null && asOf >= t.startDay && asOf <= t.endDay) {
        var w = (monday(asOf) - monday(t.startDay)) / 7 + 1;
        cur = { term: t.name, weekOfTerm: w, weeksInTerm: t.calendarWeeks, teachingWeek: weeksBefore + w };
      }
      if (asOf !== null && t.endDay < asOf) weeksBefore += t.calendarWeeks;
      total.days += days; total.weeks += t.weeks; total.closures += closed; total.weekdays += all;
    });
    var now = null;
    if (asOf !== null) {
      var schoolWeek = asOf >= ys ? (monday(asOf) - monday(ys)) / 7 + 1 : null, state, prev = null, next = null;
      if (cur) state = 'term';
      else if (asOf < terms[0].startDay) { state = 'before'; next = terms[0]; }
      else if (asOf > terms[terms.length - 1].endDay) { state = 'after'; prev = terms[terms.length - 1]; }
      else { state = 'break'; terms.forEach(function (t) { if (t.endDay < asOf) prev = t; else if (!next && t.startDay > asOf) next = t; }); }
      var left = total.days - before;
      now = { asOf: iso(asOf), weekday: NAMES[dow(asOf)], state: state, schoolWeek: schoolWeek, term: cur ? cur.term : null, weekOfTerm: cur ? cur.weekOfTerm : null,
        weeksInTerm: cur ? cur.weeksInTerm : null, teachingWeek: cur ? cur.teachingWeek : null,
        previous: prev ? prev.name : null, next: next ? next.name : null, daysToNext: next ? next.startDay - asOf : null,
        daysTaught: before, daysLeft: left, lessonsLeft: lpw === null ? null : lpw * left / perWeek };
    }
    return { valid: true, errors: [], perWeek: perWeek, weekdays: Object.keys(wd).map(Number), lessonsPerWeek: lpw, yearStart: iso(ys), terms: terms, count: terms.length,
      teachingDays: total.days, weeks: total.weeks, fullWeeks: total.days / perWeek, closures: total.closures, scheduledDays: total.weekdays,
      lessons: lpw === null ? null : lpw * total.days / perWeek, wholeLessons: lpw === null ? null : terms.reduce(function (s, t) { return s + t.wholeLessons; }, 0), now: now };
  }
  var api = { DEFAULTS: DEFAULTS, MAXT: MAXT, MAXH: MAXH, NAMES: NAMES, num: num, day: day, iso: iso, dow: dow, monday: monday, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LessonCountCalc = api;
})(this);
