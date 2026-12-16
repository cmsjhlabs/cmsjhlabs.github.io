(function (root) {
  // Membership dues for one year, checked part-way through it:
  //   Annual plan       = the whole annual fee is due from month 1
  //   Monthly plan      = monthly fee per month, so due to date = monthly fee x months elapsed
  //   Concession plan   = concession monthly fee x months elapsed
  //   due for the year  = annual fee, or 12 x the monthly / concession fee
  //   outstanding       = due to date - paid, never below 0 (an overpayment shows as credit)
  //   status            = Paid (paid >= due to date), Part (some paid, less than due), Overdue (nothing paid, something due)
  //   collection rate   = sum of min(paid, due to date) / sum of due to date    (credit does not hide arrears)
  //   projected shortfall (estimate) = expected for the year x (1 - collection rate)
  // Money is handled in whole cents so totals add up exactly.
  var MAX = 40;
  var PLANS = { annual: 'Annual', monthly: 'Monthly', concession: 'Concession' };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  var DEFAULTS = { feeAnnual: 240, feeMonthly: 25, feeConcession: 12, months: 6, members: [
    { name: 'Ana', plan: 'annual', paid: 240 }, { name: 'Ben', plan: 'annual', paid: 0 }, { name: 'Chloe', plan: 'monthly', paid: 150 },
    { name: 'Dev', plan: 'monthly', paid: 100 }, { name: 'Eli', plan: 'monthly', paid: 0 }, { name: 'Fran', plan: 'concession', paid: 72 },
    { name: 'Gus', plan: 'concession', paid: 48 }, { name: 'Hana', plan: 'annual', paid: 240 }, { name: 'Ivan', plan: 'monthly', paid: 175 },
    { name: 'Jo', plan: 'concession', paid: 0 }] };
  function plan(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase();
    if (!s) return 'monthly';
    for (var k in PLANS) if (k === s || PLANS[k].toLowerCase() === s || k.charAt(0) === s) return k;
    return null;
  }
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var fee = { annual: num(input.feeAnnual), monthly: num(input.feeMonthly), concession: num(input.feeConcession) }, months = num(input.months);
    ['annual', 'monthly', 'concession'].forEach(function (k) { if (fee[k] === null) fee[k] = 0; if (!(fee[k] >= 0)) errors.push(k === 'annual' ? 'feeAnnual' : k === 'monthly' ? 'feeMonthly' : 'feeConcession'); });
    if (!(months >= 1 && months <= 12 && months === Math.floor(months))) errors.push('months');
    (input.members || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var p = num(x.paid), name = String(x.name || '').trim();
      if (!name && p === null) return; // empty row (a plan on its own is ignored)
      var pl = plan(x.plan);
      if (p === null) p = 0;
      if (!pl || !(p >= 0)) { errors.push('member' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Member ' + (i + 1), plan: pl, planLabel: PLANS[pl], paid: p });
    });
    if (!errors.length && !rows.length) errors.push('members');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var yearC = 0, dueC = 0, paidC = 0, outC = 0, creditC = 0, coveredC = 0, counts = { Paid: 0, Part: 0, Overdue: 0 }, byPlan = { annual: 0, monthly: 0, concession: 0 };
    rows.forEach(function (r) {
      var f = cents(fee[r.plan]), y = r.plan === 'annual' ? f : f * 12, d = r.plan === 'annual' ? f : f * months, p = cents(r.paid);
      var out = Math.max(0, d - p), cr = Math.max(0, p - d);
      r.year = y / 100; r.due = d / 100; r.paid = p / 100; r.outstanding = out / 100; r.credit = cr / 100;
      r.status = p >= d ? 'Paid' : p > 0 ? 'Part' : 'Overdue';
      counts[r.status]++; byPlan[r.plan]++;
      yearC += y; dueC += d; paidC += p; outC += out; creditC += cr; coveredC += Math.min(p, d);
    });
    var rate = dueC > 0 ? coveredC / dueC * 100 : null;
    var projC = dueC > 0 ? Math.round(yearC * coveredC / dueC) : yearC;
    return { valid: true, errors: [], months: months, fee: fee, members: rows, count: rows.length, counts: counts, byPlan: byPlan,
      expectedYear: yearC / 100, dueToDate: dueC / 100, collected: paidC / 100, outstanding: outC / 100, credit: creditC / 100,
      rate: rate, projectedCollected: projC / 100, shortfall: (yearC - projC) / 100 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, PLANS: PLANS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DuesCalc = api;
})(this);
