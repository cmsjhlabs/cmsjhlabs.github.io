(function (root) {
  // Cleaning schedule / chore rotation over 4 weeks (28 days) from a start date.
  //   when tasks happen (k = the task's position among tasks of the same frequency, counting from 0):
  //     daily: every day; weekly: day k mod 7 of every week;
  //     fortnightly: week (k mod 2) + 1 and week (k mod 2) + 3, on day floor(k / 2) mod 7 of that week;
  //     monthly (once in the 4 weeks): week (k mod 4) + 1, on day floor(k / 4) mod 7 of that week.
  //   who does it (round-robin): occurrence j of task i (i = position in the task list) goes to person (i + j) mod people,
  //     so each task rotates through everyone and the tasks start with different people.
  //   minutes per person per week = sum of the minutes of their tasks in that week.
  var DAY = 86400000, DAYS = 28, MAX_PEOPLE = 6, MAX_TASKS = 20, FREQ = { daily: 1, weekly: 7, fortnightly: 14, monthly: 28 };
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function parseDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(s, n) { return iso(parseDate(s) + n * DAY); }
  var DEFAULTS = { start: '2027-01-04', people: ['Alex', 'Sam', 'Jo'], tasks: [
    { name: 'Wash the dishes', freq: 'daily', minutes: 15 }, { name: 'Wipe kitchen benches', freq: 'daily', minutes: 10 },
    { name: 'Vacuum floors', freq: 'weekly', minutes: 30 }, { name: 'Clean the bathroom', freq: 'weekly', minutes: 40 },
    { name: 'Take out the bins', freq: 'weekly', minutes: 10 }, { name: 'Mop floors', freq: 'weekly', minutes: 25 },
    { name: 'Change bed sheets', freq: 'fortnightly', minutes: 20 }, { name: 'Clean the fridge', freq: 'monthly', minutes: 30 },
    { name: 'Wash windows', freq: 'monthly', minutes: 60 }] };
  // Days (0-27) on which the k-th task of a frequency falls.
  function daysFor(freq, k) {
    var d = [], w, day, x;
    if (freq === 'daily') { for (x = 0; x < DAYS; x++) d.push(x); }
    else if (freq === 'weekly') { for (x = 0; x < 4; x++) d.push(x * 7 + k % 7); }
    else if (freq === 'fortnightly') { w = k % 2; day = Math.floor(k / 2) % 7; d.push(w * 7 + day, (w + 2) * 7 + day); }
    else { w = k % 4; day = Math.floor(k / 4) % 7; d.push(w * 7 + day); }
    return d;
  }
  function calculate(input) {
    input = input || {};
    var errors = [], people = [], tasks = [], start = parseDate(input.start);
    if (start === null) errors.push('start');
    (input.people || []).slice(0, MAX_PEOPLE).forEach(function (p) { var s = String(p == null ? '' : p).trim(); if (s) people.push(s); });
    if (!people.length) errors.push('people');
    var seen = {};
    people.forEach(function (p) { var k = p.toLowerCase(); if (seen[k] && errors.indexOf('duplicate') < 0) errors.push('duplicate'); seen[k] = 1; });
    (input.tasks || []).slice(0, MAX_TASKS).forEach(function (t, i) {
      t = t || {}; var name = String(t.name || '').trim(), m = num(t.minutes);
      if (!name && m === null) return; // empty row
      if (!name || !FREQ[t.freq] || m === null || !(m > 0 && m <= 600)) { errors.push('task' + (i + 1)); return; }
      tasks.push({ row: i + 1, name: name, freq: t.freq, minutes: m });
    });
    if (!errors.length && !tasks.length) errors.push('tasks');
    if (errors.length) return { valid: false, errors: errors };
    var n = people.length, k = { daily: 0, weekly: 0, fortnightly: 0, monthly: 0 }, days = [], x;
    for (x = 0; x < DAYS; x++) { var t0 = start + x * DAY; days.push({ index: x, date: iso(t0), weekday: WEEKDAYS[new Date(t0).getUTCDay()], week: Math.floor(x / 7) + 1, jobs: [], minutes: 0 }); }
    var perWeek = people.map(function () { return [0, 0, 0, 0]; }), counts = people.map(function () { return 0; });
    var taskRows = tasks.map(function (t, i) {
      var ds = daysFor(t.freq, k[t.freq]++), who = [];
      ds.forEach(function (d, j) {
        var p = (i + j) % n; who.push(p);
        days[d].jobs.push({ task: t.name, person: p, name: people[p], minutes: t.minutes }); days[d].minutes += t.minutes;
        perWeek[p][Math.floor(d / 7)] += t.minutes; counts[p]++;
      });
      return { row: t.row, name: t.name, freq: t.freq, minutes: t.minutes, times: ds.length, total: ds.length * t.minutes,
        days: ds, first: people[(i) % n], people: who.map(function (p) { return people[p]; }) };
    });
    var total = 0; perWeek.forEach(function (w) { w.forEach(function (m) { total += m; }); });
    var persons = people.map(function (p, i) {
      var sum = perWeek[i].reduce(function (a, b) { return a + b; }, 0);
      return { name: p, weeks: perWeek[i], total: sum, perWeek: sum / 4, share: total ? sum / total * 100 : 0, jobs: counts[i] };
    });
    var hi = persons.reduce(function (a, b) { return b.total > a.total ? b : a; }), lo = persons.reduce(function (a, b) { return b.total < a.total ? b : a; });
    return { valid: true, errors: [], people: people, tasks: taskRows, days: days, persons: persons, total: total, perWeekAll: total / 4,
      fairShare: total / n, spread: hi.total - lo.total, most: hi.name, least: lo.name, end: iso(start + (DAYS - 1) * DAY) };
  }
  var api = { DEFAULTS: DEFAULTS, DAYS: DAYS, MAX_PEOPLE: MAX_PEOPLE, MAX_TASKS: MAX_TASKS, FREQ: FREQ, num: num, parseDate: parseDate, addDays: addDays, daysFor: daysFor, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChoreRotationCalc = api;
})(this);
