(function (root) {
  // Monthly bills: every bill is turned into a yearly cost (amount x payments per year), then monthly = yearly / 12,
  // weekly set-aside = yearly / 52 and fortnightly = yearly / 26. Weekly bills use 52 payments a year, fortnightly 26.
  // Optional due dates: the next due date rolls the first due date forward by the bill's frequency; month-based
  // frequencies keep the original day and use the last day of shorter months (31 Jan -> 28 Feb -> 31 Mar).
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var FREQ = {
    weekly: { label: 'Weekly', perYear: 52, days: 7 },
    fortnightly: { label: 'Fortnightly (every 2 weeks)', perYear: 26, days: 14 },
    fourweekly: { label: 'Every 4 weeks', perYear: 13, days: 28 },
    monthly: { label: 'Monthly', perYear: 12, months: 1 },
    bimonthly: { label: 'Every 2 months', perYear: 6, months: 2 },
    quarterly: { label: 'Quarterly', perYear: 4, months: 3 },
    halfyearly: { label: 'Every 6 months', perYear: 2, months: 6 },
    yearly: { label: 'Yearly', perYear: 1, months: 12 }
  };
  var DEFAULTS = [
    { name: 'Rent', amount: 450, freq: 'weekly', due: '2026-12-18' },
    { name: 'Electricity', amount: 330, freq: 'quarterly', due: '2027-01-20' },
    { name: 'Water', amount: 260, freq: 'quarterly', due: '2027-02-10' },
    { name: 'Internet', amount: 75, freq: 'monthly', due: '2026-12-28' },
    { name: 'Phone', amount: 45, freq: 'monthly', due: '2027-01-05' },
    { name: 'Car insurance', amount: 690, freq: 'halfyearly', due: '2027-03-01' },
    { name: 'Gym', amount: 28, freq: 'fortnightly', due: '2026-12-22' },
    { name: 'Car registration', amount: 800, freq: 'yearly', due: '2027-06-30' }
  ];
  var DAY = 864e5;
  function parseDate(s) { // 'YYYY-MM-DD' -> UTC ms, blank -> null, invalid -> NaN
    if (blank(s)) return null; var m = String(s).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addMonths(t, k) { var d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() + k, day = d.getUTCDate();
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return Date.UTC(y, m, Math.min(day, last)); }
  // k-th due date (k = 0 is the first due date)
  function nth(t, f, k) { return f.days ? t + k * f.days * DAY : addMonths(t, k * f.months); }
  // Index of the first due date on or after `from`.
  function firstIndex(t, f, from) {
    if (t >= from) return 0;
    var k = f.days ? Math.ceil((from - t) / (f.days * DAY)) : Math.max(0, Math.floor(((new Date(from).getUTCFullYear() - new Date(t).getUTCFullYear()) * 12 + new Date(from).getUTCMonth() - new Date(t).getUTCMonth()) / f.months) - 1);
    while (nth(t, f, k) < from) k++;
    return k;
  }
  function nextDue(due, freq, today) { var t = parseDate(due), f = FREQ[freq], from = parseDate(today);
    if (t === null || isNaN(t) || !f || !(from >= 0 || from < 0)) return null; return iso(nth(t, f, firstIndex(t, f, from))); }
  // input: { bills: [{ name, amount, freq, due (optional YYYY-MM-DD) }], today: 'YYYY-MM-DD', windowDays (default 30) }
  function calculate(input) {
    input = input || {};
    var rows = [], errors = [], yearly = 0, today = parseDate(input.today), win = num(input.windowDays), upcoming = [];
    if (win === null) win = 30;
    if (!(win >= 1 && win <= 366)) { errors.push('windowDays'); win = 30; }
    (input.bills || []).forEach(function (b, i) {
      var a = num(b.amount), f = FREQ[b.freq], due = parseDate(b.due), name = blank(b.name) ? 'Bill ' + (i + 1) : String(b.name).trim();
      if (a === null && due === null && blank(b.name)) return;
      var row = { index: i, name: name, amount: a, freq: b.freq, ok: true, error: null, yearly: null, monthly: null, next: null };
      if (a === null || !(a >= 0)) row.error = 'amount'; else if (!f) row.error = 'freq'; else if (isNaN(due)) row.error = 'due';
      if (row.error) { row.ok = false; errors.push({ index: i, field: row.error }); rows.push(row); return; }
      row.yearly = a * f.perYear; row.monthly = row.yearly / 12; yearly += row.yearly;
      if (due !== null && today !== null && !isNaN(today)) {
        var k = firstIndex(due, f, today), end = today + win * DAY, d = nth(due, f, k); row.next = iso(d); row.daysUntil = Math.round((d - today) / DAY);
        while (d < end) { upcoming.push({ date: iso(d), name: name, amount: a, index: i }); k++; d = nth(due, f, k); }
      }
      rows.push(row);
    });
    if (input.today !== undefined && !blank(input.today) && isNaN(today)) errors.push({ index: null, field: 'today' });
    upcoming.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : x.index - y.index; });
    var ok = rows.filter(function (r) { return r.ok; });
    ok.forEach(function (r) { r.share = yearly > 0 ? r.yearly / yearly * 100 : 0; });
    var biggest = ok.reduce(function (m, r) { return !m || r.yearly > m.yearly ? r : m; }, null);
    return { valid: errors.length === 0, errors: errors, rows: rows, count: ok.length, yearly: yearly, monthly: yearly / 12,
      weekly: yearly / 52, fortnightly: yearly / 26, daily: yearly / 365, biggest: biggest, windowDays: win,
      upcoming: upcoming, upcomingTotal: upcoming.reduce(function (s, u) { return s + u.amount; }, 0) };
  }
  var api = { FREQ: FREQ, DEFAULTS: DEFAULTS, num: num, r2: r2, parseDate: parseDate, iso: iso, addMonths: addMonths, nextDue: nextDue, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BillsCalc = api;
})(this);
