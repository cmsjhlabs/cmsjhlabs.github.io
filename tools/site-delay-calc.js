(function (root) {
  // Construction delay and labour hours (up to 10 delay entries and 12 trades):
  //   labour hours for a trade = crew headcount x hours per person per day x days on site
  //     (hours per day blank = the site day length; days on site blank = the days worked so far)
  //   delay hours by cause = the entries added up by cause (same wording, ignoring case and extra spaces); % = share of all delay hours
  //   working days lost = delay hours / site day length
  //   contract time used = (report date - start date) / (target finish - start date), in calendar days
  //   projected finish = target finish + working days lost (rounded UP to whole Monday to Friday days; no holidays)
  // Dates are ISO yyyy-mm-dd and handled as UTC day numbers.
  var DAY = 86400000, MAXD = 10, MAXT = 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r6(x) { return Math.round(x * 1e6) / 1e6; }
  function r1(x) { return Math.round(x * 10 + 1e-7) / 10; }
  function r2(x) { return Math.round(x * 100 + 1e-7) / 100; }
  function parse(s) {
    var m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(String(s == null ? '' : s)); if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return Math.round(t / DAY);
  }
  function fmt(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function addWorkdays(n, k) { while (k > 0) { n++; var d = new Date(n * DAY).getUTCDay(); if (d !== 0 && d !== 6) k--; } return n; }
  var DEFAULTS = { start: '2026-03-02', finish: '2026-07-31', report: '2026-05-15', daysWorked: 50, dayLength: 8, delays: [
    { cause: 'Rain / wet ground', hours: 16 },
    { cause: 'Late material delivery', hours: 24 },
    { cause: 'Rain / wet ground', hours: 8 },
    { cause: 'Inspection wait', hours: 8 },
    { cause: 'Equipment breakdown', hours: 12 },
    { cause: 'Design change', hours: 20 }], trades: [
    { name: 'Site labourers', crew: 4 },
    { name: 'Carpenters', crew: 3, days: 40 },
    { name: 'Electricians', crew: 2, days: 20 },
    { name: 'Plumbers', crew: 2, days: 18 },
    { name: 'Bricklayers', crew: 3, hours: 9, days: 30 }] };
  function calculate(input) {
    input = input || {}; var errors = [];
    var s = parse(input.start), f = parse(input.finish), rp = parse(input.report), dw = num(input.daysWorked), dl = num(input.dayLength);
    if (dw === null) dw = 0; if (dl === null) dl = 8;
    if (s === null) errors.push('start');
    if (f === null || (s !== null && f <= s)) errors.push('finish');
    if (rp === null || (s !== null && rp < s)) errors.push('report');
    if (!(dl > 0 && dl <= 24)) errors.push('dayLength');
    if (!(dw >= 0 && dw <= 3650) || (!errors.length && dw > rp - s + 1)) errors.push('daysWorked');
    if (errors.length) return { valid: false, errors: errors };
    var delays = [], trades = [];
    (input.delays || []).slice(0, MAXD).forEach(function (x, i) {
      x = x || {}; var cause = blank(x.cause) ? '' : String(x.cause).trim().replace(/\s+/g, ' '), h = num(x.hours);
      if (!cause && h === null) return; if (h === null) h = 0;
      if (!(h >= 0 && h <= 100000)) { errors.push('delay' + (i + 1)); return; }
      delays.push({ row: i + 1, cause: cause || 'Unspecified', hours: h });
    });
    (input.trades || []).slice(0, MAXT).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), cr = num(x.crew), h = num(x.hours), d = num(x.days);
      if (!name && cr === null && h === null && d === null) return;
      if (cr === null) cr = 0; if (h === null) h = dl; if (d === null) d = dw;
      if (!(cr >= 0 && cr <= 10000) || !(h >= 0 && h <= 24) || !(d >= 0 && d <= 3650)) { errors.push('trade' + (i + 1)); return; }
      trades.push({ row: i + 1, name: name || 'Trade ' + (i + 1), crew: cr, hoursPerDay: h, days: d, hours: r6(cr * h * d) });
    });
    if (errors.length) return { valid: false, errors: errors };
    var causes = [], idx = {}, totalDelay = 0, totalLabour = 0;
    delays.forEach(function (x) { var k = x.cause.toLowerCase(); if (!(k in idx)) { idx[k] = causes.length; causes.push({ cause: x.cause, hours: 0, entries: 0 }); } var cz = causes[idx[k]]; cz.hours = r6(cz.hours + x.hours); cz.entries++; totalDelay = r6(totalDelay + x.hours); });
    causes.forEach(function (x) { x.pct = totalDelay > 0 ? r1(x.hours / totalDelay * 100) : 0; });
    causes.sort(function (a, b) { return b.hours - a.hours; });
    trades.forEach(function (t) { totalLabour = r6(totalLabour + t.hours); });
    trades.forEach(function (t) { t.pct = totalLabour > 0 ? r1(t.hours / totalLabour * 100) : 0; });
    var lost = r6(totalDelay / dl), whole = Math.ceil(lost - 1e-9) + 0, proj = addWorkdays(f, whole);
    return { valid: true, errors: [], delays: delays, causes: causes, trades: trades, delayHours: totalDelay, labourHours: totalLabour, dayLength: dl, daysWorked: dw,
      daysLost: r2(lost), wholeDaysLost: whole, totalDays: f - s, elapsedDays: rp - s, usedPct: r1((rp - s) / (f - s) * 100), finish: fmt(f), projected: fmt(proj),
      shiftDays: proj - f, avgCrew: dw > 0 ? r1(totalLabour / (dl * dw)) : null, topCause: causes.length && causes[0].hours > 0 ? causes[0].cause : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAXD: MAXD, MAXT: MAXT, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SiteDelayCalc = api;
})(this);
