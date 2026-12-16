(function (root) {
  // Gift budget for any occasion (birthdays, holidays, weddings, a gift exchange) for up to 20 recipients:
  //   per-person budget = total budget x weight / SUM(weights)   (priority weights), or total / number of people (equal split)
  //   budgets are worked in cents and the leftover cents go to the largest remainders, so they always add up to the total
  //   left = budget - already spent (negative = over budget)
  //   still to set aside = total budget - total spent - already saved (never below 0)
  //   save per week = still to set aside / whole weeks to the occasion (INT(days / 7), at least 1);
  //   per pay period uses whole fortnights (INT(days / 14)) or whole calendar months (DATEDIF "m"), at least 1
  var MAX = 20, DAY = 86400000;
  var PERIODS = { week: { label: 'week', days: 7 }, fortnight: { label: 'fortnight', days: 14 }, month: { label: 'month', days: 0 } };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100); }
  function day(s) { // 'YYYY-MM-DD' -> whole days since 1970-01-01 (UTC), or NaN
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(t / DAY) : NaN;
  }
  function iso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function wholeMonths(a, b) { // full calendar months from day a to day b, like Excel DATEDIF(a,b,"m")
    var x = new Date(a * DAY), y = new Date(b * DAY);
    var m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth();
    if (y.getUTCDate() < x.getUTCDate()) m--;
    return Math.max(0, m);
  }
  function split(totalC, weights) { // largest-remainder allocation in cents
    var W = weights.reduce(function (a, w) { return a + w; }, 0), out = [], used = 0;
    var parts = weights.map(function (w, i) { var raw = totalC * w / W, f = Math.floor(raw + 1e-9); used += f; return { i: i, f: f, rem: raw - f }; });
    parts.slice().sort(function (a, b) { return b.rem - a.rem || a.i - b.i; }).slice(0, totalC - used).forEach(function (p) { p.f++; });
    parts.forEach(function (p) { out[p.i] = p.f; });
    return out;
  }
  var DEFAULTS = { total: 1000, mode: 'weight', saved: 200, asOf: '2027-01-04', occasion: '2027-03-01', period: 'fortnight', people: [
    { name: 'Partner', weight: 3, spent: 120 }, { name: 'Mum', weight: 2, spent: 0 }, { name: 'Dad', weight: 2, spent: 175 },
    { name: 'Sister', weight: 1.5, spent: 120 }, { name: 'Brother', weight: 1.5, spent: 45 }, { name: 'Best friend', weight: 1, spent: 0 },
    { name: 'Niece', weight: 1, spent: 30 }, { name: 'Office gift exchange', weight: 0.5, spent: 25 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], total = num(input.total), mode = input.mode === 'equal' ? 'equal' : 'weight';
    if (!(total > 0)) errors.push('total');
    (input.people || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var w = num(x.weight), s = num(x.spent);
      if (w === null && s === null && blank(x.name)) return; // empty row
      if (w === null) w = 1;
      if (!(w >= 0 && w <= 1000) || (s !== null && !(s >= 0))) { errors.push('person' + (i + 1)); return; }
      rows.push({ row: i + 1, name: String(x.name || '').trim() || 'Person ' + (i + 1), weight: mode === 'equal' ? 1 : w, spent: s === null ? 0 : s });
    });
    var saved = num(input.saved), asOf = day(input.asOf), occ = day(input.occasion), period = PERIODS[input.period] ? input.period : 'week';
    if (saved !== null && !(saved >= 0)) errors.push('saved');
    var wantSave = !blank(input.occasion);
    if (wantSave && isNaN(occ)) errors.push('occasion');
    if (wantSave && isNaN(asOf)) errors.push('asOf');
    if (wantSave && !isNaN(occ) && !isNaN(asOf) && occ < asOf) errors.push('occasionPast');
    if (!errors.length && !rows.length) errors.push('people');
    else if (!errors.length && !(rows.reduce(function (a, r) { return a + r.weight; }, 0) > 0)) errors.push('weights');
    if (errors.length) return { valid: false, errors: errors };
    var totalC = cents(total), alloc = split(totalC, rows.map(function (r) { return r.weight; })), spentC = 0, overC = 0, leftC = 0, over = [];
    var W = rows.reduce(function (a, r) { return a + r.weight; }, 0);
    rows.forEach(function (r, i) {
      var b = alloc[i], s = cents(r.spent), l = b - s;
      r.share = r.weight / W * 100; r.budget = b / 100; r.left = l / 100; r.pctUsed = b > 0 ? s / b * 100 : (s > 0 ? Infinity : 0);
      r.status = s === 0 ? (b === 0 ? 'No budget' : 'Not started') : s > b ? 'Over budget' : s === b ? 'Fully spent' : 'In progress';
      r.over = s > b; spentC += s; if (l < 0) { overC -= l; over.push(r.name); } else leftC += l;
    });
    var res = { valid: true, errors: [], mode: mode, total: totalC / 100, people: rows, count: rows.length, weightTotal: W,
      spent: spentC / 100, left: (totalC - spentC) / 100, leftToBuy: leftC / 100, overAmount: overC / 100, overCount: over.length, overNames: over,
      overTotal: spentC > totalC, pctSpent: spentC / totalC * 100, savings: null };
    if (wantSave) {
      var days = occ - asOf, needC = Math.max(0, totalC - spentC - cents(saved || 0)), weeks = Math.max(1, Math.floor(days / 7));
      var pp = period === 'month' ? Math.max(1, wholeMonths(asOf, occ)) : Math.max(1, Math.floor(days / PERIODS[period].days));
      res.savings = { asOf: iso(asOf), occasion: iso(occ), days: days, saved: saved || 0, needed: needC / 100, weeks: weeks, perWeek: needC / 100 / weeks,
        period: period, periodLabel: PERIODS[period].label, periods: pp, perPeriod: needC / 100 / pp };
    }
    return res;
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, PERIODS: PERIODS, num: num, day: day, iso: iso, wholeMonths: wholeMonths, split: split, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GiftBudgetCalc = api;
})(this);
