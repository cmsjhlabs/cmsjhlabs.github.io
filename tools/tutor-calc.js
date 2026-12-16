(function (root) {
  // Tutoring income and package hours calculator (an estimate for planning):
  //   scheduled hours a week = sum over students of lessons a week x minutes a lesson / 60
  //   taught hours = scheduled x (1 - late-cancel/no-show %); billed hours = scheduled if late cancels are billed, else taught hours
  //   weekly income = billed hours x hourly rate; yearly = weekly x weeks taught; monthly = yearly / 12
  //   effective hourly rate = weekly income / scheduled hours (the time you set aside, including lessons that did not happen)
  //   package price = package hours x rate x (1 - discount %); lessons in the package = floor(package hours x 60 / lesson minutes)
  //   lessons used by the as-of date = lessons a week x weeks begun (week 1 starts on the start date), capped at the lessons in the package
  //   hours left = package hours - lessons used x minutes / 60
  //   top up by = start + 7 x floor(lessons in package / lessons a week) days: the first week the package cannot fully cover
  var MAX = 20, DAY = 86400000;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r6(x) { return Math.round(x * 1e6) / 1e6; }
  function date(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v == null ? '' : v).trim()); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  var DEFAULTS = { rate: 40, weeks: 40, cancel: 8, billCancels: false, pkgHours: 10, pkgDiscount: 10, pkgMinutes: 60, pkgPerWeek: 1, pkgStart: '2026-11-02', asOf: '2026-12-17',
    students: [{ name: 'Ava (maths)', lessons: 1, minutes: 60 }, { name: 'Ben (reading)', lessons: 2, minutes: 45 }, { name: 'Chloe (chemistry)', lessons: 1, minutes: 60 },
      { name: 'Dev (exam prep)', lessons: 1, minutes: 90 }, { name: 'Ella (French)', lessons: 2, minutes: 60 }, { name: 'Finn (spelling)', lessons: 1, minutes: 30 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], students = [];
    var rate = num(input.rate), weeks = num(input.weeks), cancel = num(input.cancel), ph = num(input.pkgHours), pd = num(input.pkgDiscount), pm = num(input.pkgMinutes), pw = num(input.pkgPerWeek);
    var bill = input.billCancels === true || ['true', 'yes', 'y', '1'].indexOf(String(input.billCancels).trim().toLowerCase()) >= 0;
    if (cancel === null) cancel = 0; if (pd === null) pd = 0;
    if (!(rate !== null && rate > 0 && rate <= 100000)) errors.push('rate');
    if (!(weeks !== null && weeks >= 1 && weeks <= 52)) errors.push('weeks');
    if (!(cancel >= 0 && cancel <= 100)) errors.push('cancel');
    (input.students || []).slice(0, MAX).forEach(function (s, i) {
      s = s || {}; var name = blank(s.name) ? '' : String(s.name).trim(), l = num(s.lessons), m = num(s.minutes);
      if (!name && l === null && m === null) return;
      if (!(l !== null && l >= 0 && l <= 14) || !(m !== null && m > 0 && m <= 480)) { errors.push('student' + (i + 1)); return; }
      students.push({ row: i + 1, name: name || 'Student ' + (i + 1), lessons: l, minutes: m });
    });
    // package (optional: leave the package hours blank to skip it)
    var pkg = null;
    if (ph !== null) {
      var st = date(input.pkgStart), as = date(input.asOf), bad = false;
      if (!(ph > 0 && ph <= 1000)) { errors.push('pkgHours'); bad = true; }
      if (!(pd >= 0 && pd < 100)) { errors.push('pkgDiscount'); bad = true; }
      if (!(pm !== null && pm > 0 && pm <= 480)) { errors.push('pkgMinutes'); bad = true; }
      if (!(pw !== null && pw > 0 && pw <= 14)) { errors.push('pkgPerWeek'); bad = true; }
      if (st === null) { errors.push('pkgStart'); bad = true; }
      if (as === null) { errors.push('asOf'); bad = true; }
      if (!bad && !errors.length) {
        var lessons = Math.floor(r6(ph * 60 / pm)), weeksBegun = as >= st ? Math.floor(Math.round((as - st) / DAY) / 7) + 1 : 0;
        var used = Math.min(lessons, Math.floor(r6(weeksBegun * pw))), left = r6(ph - used * pm / 60), weeksCovered = Math.floor(r6(lessons / pw));
        pkg = { hours: ph, discount: pd, minutes: pm, perWeek: pw, start: iso(st), asOf: iso(as), price: r2(ph * rate * (1 - pd / 100)), perHour: r2(rate * (1 - pd / 100)),
          fullPrice: r2(ph * rate), saving: r2(ph * rate * pd / 100), lessons: lessons, used: used, lessonsLeft: lessons - used, hoursLeft: left,
          weeksCovered: weeksCovered, weeksBegun: weeksBegun, topUp: iso(st + weeksCovered * 7 * DAY), runOut: used >= lessons, notStarted: as < st };
      }
    }
    if (!errors.length && !students.length) errors.push('students');
    if (errors.length) return { valid: false, errors: errors };
    var sched = 0, lessonsWk = 0;
    students.forEach(function (s) { s.hours = r6(s.lessons * s.minutes / 60); s.weekly = r2(s.hours * (bill ? 1 : 1 - cancel / 100) * rate); s.yearly = r2(s.weekly * weeks); sched += s.hours; lessonsWk += s.lessons; });
    sched = r6(sched);
    var taught = r6(sched * (1 - cancel / 100)), billed = bill ? sched : taught, weekly = r2(billed * rate), yearly = r2(billed * rate * weeks);
    return { valid: true, errors: [], students: students, count: students.length, rate: rate, weeks: weeks, cancel: cancel, billCancels: bill,
      lessonsPerWeek: r6(lessonsWk), scheduledHours: sched, taughtHours: taught, billedHours: billed, weekly: weekly, monthly: r2(billed * rate * weeks / 12), yearly: yearly,
      effectiveRate: sched > 0 ? r2(weekly / sched) : null, lostYearly: bill ? 0 : r2((sched - taught) * rate * weeks), hoursYear: r2(sched * weeks), pkg: pkg };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, date: date, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TutorCalc = api;
})(this);
