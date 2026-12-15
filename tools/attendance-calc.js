(function (root) {
  // Attendance percentage for up to 20 people:
  //   attendance % = days present / days scheduled x 100; days absent = scheduled - present
  //   optional late rule: every N late arrivals count as one absence, so counted present = present - floor(lates / N)
  //   below threshold when counted % < threshold %
  //   days needed to get back to the threshold, if every following day is attended: smallest x with (p + x) / (s + x) >= T,
  //   x = ceil((T x s - p) / (1 - T)); impossible at a 100% threshold once a day is missed
  //   team average = mean of the individual %; overall rate = total counted present / total scheduled x 100
  var MAX = 20;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function whole(n) { return n >= 0 && Math.floor(n) === n; }
  var DEFAULTS = { threshold: 90, lateRule: '', people: [{ name: 'Ava', scheduled: 20, present: 19, late: 1 }, { name: 'Ben', scheduled: 20, present: 17, late: 3 },
    { name: 'Chloe', scheduled: 20, present: 20, late: 0 }, { name: 'Dev', scheduled: 18, present: 16, late: 2 }, { name: 'Ella', scheduled: 20, present: 18, late: 0 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], people = [], th = num(input.threshold), rule = num(input.lateRule);
    if (th === null) th = 0;
    if (!(th >= 0 && th <= 100)) errors.push('threshold');
    if (rule !== null && !(rule >= 1 && whole(rule))) errors.push('lateRule');
    (input.people || []).slice(0, MAX).forEach(function (p, i) {
      p = p || {}; var s = num(p.scheduled), pr = num(p.present), l = num(p.late);
      if (s === null && pr === null) return; // empty row
      if (l === null) l = 0;
      if (s === null || !(s > 0) || !whole(s) || pr === null || !whole(pr) || pr > s || !whole(l) || l > pr) { errors.push('person' + (i + 1)); return; }
      people.push({ row: i + 1, name: String(p.name || '').trim() || 'Person ' + (i + 1), scheduled: s, present: pr, late: l });
    });
    if (!errors.length && !people.length) errors.push('people');
    if (errors.length) return { valid: false, errors: errors };
    var T = th / 100;
    var rows = people.map(function (p) {
      var lateAbs = rule ? Math.floor(p.late / rule) : 0, counted = p.present - lateAbs, pct = counted / p.scheduled * 100, below = pct < th - 1e-9, need = 0;
      if (below) need = T >= 1 ? null : Math.max(0, Math.ceil((T * p.scheduled - counted) / (1 - T) - 1e-9));
      return { row: p.row, name: p.name, scheduled: p.scheduled, present: p.present, late: p.late, absent: p.scheduled - p.present, lateAbsences: lateAbs,
        counted: counted, rawPct: p.present / p.scheduled * 100, pct: pct, below: below, daysNeeded: need };
    });
    var sumS = 0, sumC = 0, sumPct = 0;
    rows.forEach(function (r) { sumS += r.scheduled; sumC += r.counted; sumPct += r.pct; });
    var below = rows.filter(function (r) { return r.below; });
    return { valid: true, errors: [], threshold: th, lateRule: rule, rows: rows, count: rows.length, average: sumPct / rows.length, overall: sumC / sumS * 100,
      totalScheduled: sumS, totalCounted: sumC, belowCount: below.length, below: below.map(function (r) { return r.name; }),
      lowest: rows.reduce(function (a, b) { return b.pct < a.pct ? b : a; }), highest: rows.reduce(function (a, b) { return b.pct > a.pct ? b : a; }) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AttendanceCalc = api;
})(this);
