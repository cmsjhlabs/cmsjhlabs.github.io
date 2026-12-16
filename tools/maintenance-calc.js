(function (root) {
  // Preventive maintenance schedule: next service due for up to 15 assets, whichever comes first
  //   by date:  next due date = last service date + interval in days; days left = next due date - as-of date
  //   by hours: next due hours = hours at last service + interval in hours; hours left = next due hours - current hours
  //   usage rate = hours run since the last service / days since the last service (needs the last service date)
  //   estimated date the hours fall due = as-of date + INT(hours left / usage rate)
  //   next due (whichever first) = the earlier of the due date and the estimated hours date
  //   status: Overdue if days left < 0 or hours left < 0;
  //           Due soon if days left (or the estimated days to the hours limit) <= the days threshold, or hours left <= the hours threshold;
  //           otherwise OK
  var MAX = 15, DAY = 86400000, STATUS = ['Overdue', 'Due soon', 'OK'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function day(s) { // 'YYYY-MM-DD' -> whole days since 1970-01-01 (UTC), or NaN
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(t / DAY) : NaN;
  }
  function iso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  var DEFAULTS = { asOf: '2027-01-04', soonDays: 14, soonHours: 25, assets: [
    { name: 'Forklift', lastDate: '2026-10-12', intervalDays: 90, lastHours: 1250, intervalHours: 250, currentHours: 1480 },
    { name: 'Air compressor', lastDate: '2026-11-02', intervalDays: 180, lastHours: 3100, intervalHours: 500, currentHours: 3520 },
    { name: 'Backup generator', lastDate: '2026-06-15', intervalDays: 180, lastHours: 410, intervalHours: 100, currentHours: 432 },
    { name: 'Fire extinguishers', lastDate: '2026-01-20', intervalDays: 365, lastHours: '', intervalHours: '', currentHours: '' },
    { name: 'HVAC filters', lastDate: '2026-12-01', intervalDays: 90, lastHours: '', intervalHours: '', currentHours: '' },
    { name: 'Ride-on mower', lastDate: '2026-09-01', intervalDays: '', lastHours: 220, intervalHours: 50, currentHours: 274 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], asOf = day(input.asOf), sd = num(input.soonDays), sh = num(input.soonHours);
    if (isNaN(asOf)) errors.push('asOf');
    if (sd === null) sd = 0; if (sh === null) sh = 0;
    if (!(sd >= 0 && sd <= 3660)) errors.push('soonDays');
    if (!(sh >= 0)) errors.push('soonHours');
    (input.assets || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var ld = day(x.lastDate), id = num(x.intervalDays), lh = num(x.lastHours), ih = num(x.intervalHours), ch = num(x.currentHours);
      if (blank(x.name) && blank(x.lastDate) && id === null && lh === null && ih === null && ch === null) return; // empty row
      var ok = !(!blank(x.lastDate) && isNaN(ld));
      var byDate = id !== null, byHours = ih !== null;
      if (byDate && !(id >= 1 && id <= 36600 && Math.floor(id) === id && !isNaN(ld))) ok = false;
      if (byHours && !(ih > 0 && lh !== null && lh >= 0 && ch !== null && ch >= lh)) ok = false;
      if (!byHours && (lh !== null && !(lh >= 0) || ch !== null && !(ch >= 0))) ok = false;
      if (!byDate && !byHours) ok = false;
      if (!ok) { errors.push('asset' + (i + 1)); return; }
      rows.push({ row: i + 1, name: String(x.name || '').trim() || 'Asset ' + (i + 1), lastDay: ld, intervalDays: byDate ? id : null,
        lastHours: lh, intervalHours: byHours ? ih : null, currentHours: ch, byDate: byDate, byHours: byHours });
    });
    if (!errors.length && !rows.length) errors.push('assets');
    if (errors.length) return { valid: false, errors: errors };
    rows.forEach(function (r) {
      r.lastDate = isNaN(r.lastDay) ? '' : iso(r.lastDay);
      r.nextDay = r.byDate ? r.lastDay + r.intervalDays : null; r.nextDate = r.byDate ? iso(r.nextDay) : null; r.daysLeft = r.byDate ? r.nextDay - asOf : null;
      r.nextHours = r.byHours ? r.lastHours + r.intervalHours : null; r.hoursLeft = r.byHours ? r.nextHours - r.currentHours : null;
      var el = isNaN(r.lastDay) ? 0 : asOf - r.lastDay, used = r.byHours ? r.currentHours - r.lastHours : 0;
      r.rate = r.byHours && el > 0 && used > 0 ? used / el : null; // hours per day
      r.hoursDaysLeft = r.rate === null ? null : Math.floor(r.hoursLeft * el / used + 1e-9);
      r.hoursDate = r.hoursDaysLeft === null ? null : iso(asOf + r.hoursDaysLeft);
      var cands = [];
      if (r.daysLeft !== null) cands.push({ by: 'date', d: r.daysLeft });
      if (r.hoursDaysLeft !== null) cands.push({ by: 'hours', d: r.hoursDaysLeft });
      cands.sort(function (a, b) { return a.d - b.d; });
      r.dueBy = cands.length ? cands[0].by : 'hours'; r.effDaysLeft = cands.length ? cands[0].d : null; r.nextDue = cands.length ? iso(asOf + cands[0].d) : null;
      var overdue = (r.daysLeft !== null && r.daysLeft < 0) || (r.hoursLeft !== null && r.hoursLeft < 0);
      var soon = (r.effDaysLeft !== null && r.effDaysLeft <= sd) || (r.hoursLeft !== null && r.hoursLeft <= sh);
      if (r.byHours && r.hoursLeft < 0 && (r.daysLeft === null || r.daysLeft >= 0)) r.dueBy = 'hours';
      r.rank = overdue ? 0 : soon ? 1 : 2; r.status = STATUS[r.rank];
    });
    var sorted = rows.slice().sort(function (a, b) {
      var ea = a.effDaysLeft === null ? Infinity : a.effDaysLeft, eb = b.effDaysLeft === null ? Infinity : b.effDaysLeft;
      return a.rank - b.rank || ea - eb || a.row - b.row; });
    var counts = [0, 0, 0]; rows.forEach(function (r) { counts[r.rank]++; });
    return { valid: true, errors: [], asOf: iso(asOf), soonDays: sd, soonHours: sh, assets: rows, schedule: sorted, count: rows.length,
      overdue: counts[0], dueSoon: counts[1], ok: counts[2], next: sorted[0] };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, STATUS: STATUS, num: num, day: day, iso: iso, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MaintenanceCalc = api;
})(this);
