(function (root) {
  // Kids' allowance (pocket money) for up to 4 children over a number of weeks:
  //   earned per week = base allowance + chores done per week x extra per chore
  //   saved = earned x save %, given = earned x give % (each rounded to the cent), spent = earned - saved - given
  //   interest (optional, simple, paid by the parent on the savings): week w earns
  //             (money saved before week w) x yearly rate / 52, so
  //             total interest = (sum of the savings balances before each week, deposits only) x rate / 5200, rounded to the cent
  //   savings balance after week w = saved so far + interest so far
  // Money is handled in whole cents so totals add up exactly.
  var MAX = 4, MAXWEEKS = 104;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  var DEFAULTS = { weeks: 12, extra: 0.5, savePct: 50, spendPct: 40, givePct: 10, interest: 5, kids: [
    { name: 'Mia', base: 10, chores: 4 }, { name: 'Noah', base: 6, chores: 2 }, { name: 'Zoe', base: 5, chores: 1 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var weeks = num(input.weeks), extra = num(input.extra), sv = num(input.savePct), sp = num(input.spendPct), gv = num(input.givePct), rate = num(input.interest);
    if (extra === null) extra = 0; if (rate === null) rate = 0;
    if (!(weeks >= 1 && weeks <= MAXWEEKS && weeks === Math.floor(weeks))) errors.push('weeks');
    if (!(extra >= 0)) errors.push('extra');
    if (!(rate >= 0 && rate <= 50)) errors.push('interest');
    if (!(sv >= 0 && sp >= 0 && gv >= 0 && Math.abs(sv + sp + gv - 100) < 1e-6)) errors.push('split');
    (input.kids || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var b = num(x.base), c = num(x.chores), name = String(x.name || '').trim();
      if (!name && b === null && c === null) return;
      if (b === null) b = 0; if (c === null) c = 0;
      if (!(b >= 0) || !(c >= 0) || c > 100) { errors.push('child' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Child ' + (i + 1), base: b, chores: c });
    });
    if (!errors.length && !rows.length) errors.push('kids');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var tot = { earned: 0, saved: 0, spent: 0, given: 0, interest: 0, balance: 0 };
    rows.forEach(function (r) {
      var E = cents(r.base) + cents(r.chores * extra), S = Math.round(E * sv / 100 + 1e-7), G = Math.round(E * gv / 100 + 1e-7), P = E - S - G, sumPrior = 0, wk = [];
      for (var w = 1; w <= weeks; w++) {
        var intC = Math.round(sumPrior * rate / 5200 + 1e-7), saved = S * w;
        wk.push({ week: w, earned: E * w / 100, saved: saved / 100, spent: P * w / 100, given: G * w / 100, interest: intC / 100, balance: (saved + intC) / 100 });
        sumPrior += saved; // savings (deposits only) before the next week
      }
      var last = wk[weeks - 1];
      r.weekly = E / 100; r.weeklySaved = S / 100; r.weeklySpent = P / 100; r.weeklyGiven = G / 100;
      r.earned = last.earned; r.saved = last.saved; r.spent = last.spent; r.given = last.given; r.interest = last.interest; r.balance = last.balance; r.weeks = wk;
      ['earned', 'saved', 'spent', 'given', 'interest', 'balance'].forEach(function (k) { tot[k] += cents(r[k]); });
    });
    ['earned', 'saved', 'spent', 'given', 'interest', 'balance'].forEach(function (k) { tot[k] /= 100; });
    return { valid: true, errors: [], weeks: weeks, extra: extra, savePct: sv, spendPct: sp, givePct: gv, interestPct: rate, kids: rows, count: rows.length, totals: tot };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, MAXWEEKS: MAXWEEKS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AllowanceCalc = api;
})(this);
