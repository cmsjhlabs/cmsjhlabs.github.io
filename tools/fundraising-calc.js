(function (root) {
  // Fundraising goal and donor retention, in three independent parts (a mistake in one does not blank the others):
  //   goal: remaining = goal - raised (0 once reached); % of goal = raised / goal x 100;
  //         needed per day = remaining / days left; per week = per day x 7 (capped at the remaining amount)
  //   gifts: donors needed = remaining / average gift, rounded up
  //   retention: retention rate = donors from last year who gave again / donors last year x 100; lapsed = last year - retained;
  //         donors this year = retained + new donors; lapsed giving = lapsed x average gift; each 10 points of retention = 10% of last year's donors x average gift
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function isInt(x) { return x >= 0 && Math.abs(x - Math.round(x)) < 1e-9; }
  var DEFAULTS = { goal: 50000, raised: 32500, daysLeft: 30, avgGift: 125, donorsLastYear: 400, retained: 172, newDonors: 150 };
  function calculate(input) {
    input = input || {};
    var errors = [], g = {};
    ['goal', 'raised', 'daysLeft', 'avgGift', 'donorsLastYear', 'retained', 'newDonors'].forEach(function (k) { g[k] = num(input[k]); });
    var goal = null, gift = null, retention = null;
    // goal and pace
    var gOk = true;
    if (g.goal === null || !(g.goal > 0)) { errors.push('goal'); gOk = false; }
    if (g.raised === null) g.raised = 0;
    if (!(g.raised >= 0)) { errors.push('raised'); gOk = false; }
    if (g.daysLeft !== null && !(g.daysLeft > 0)) { errors.push('daysLeft'); gOk = false; }
    if (g.avgGift !== null && !(g.avgGift > 0)) errors.push('avgGift');
    var avg = g.avgGift !== null && g.avgGift > 0 ? g.avgGift : null;
    if (gOk) {
      var rem = Math.max(g.goal - g.raised, 0), perDay = g.daysLeft === null ? null : rem / g.daysLeft;
      goal = { goal: g.goal, raised: g.raised, remaining: rem, over: Math.max(g.raised - g.goal, 0), pct: g.raised / g.goal * 100, reached: rem === 0,
        daysLeft: g.daysLeft, perDay: perDay, perWeek: perDay === null ? null : Math.min(perDay * 7, rem), weeksLeft: g.daysLeft === null ? null : g.daysLeft / 7 };
      if (avg !== null) { var need = Math.max(Math.ceil(rem / avg - 1e-9), 0); gift = { avgGift: avg, donorsNeeded: need, donorsPerWeek: g.daysLeft === null ? null : need / Math.max(g.daysLeft / 7, 1) }; }
    }
    // donor retention (optional: skipped when both counts are blank)
    if (!(g.donorsLastYear === null && g.retained === null)) {
      var rOk = true;
      if (g.donorsLastYear === null || !(g.donorsLastYear > 0) || !isInt(g.donorsLastYear)) { errors.push('donorsLastYear'); rOk = false; }
      if (g.retained === null || !isInt(g.retained) || (rOk && g.retained > g.donorsLastYear)) { errors.push('retained'); rOk = false; }
      if (g.newDonors !== null && !isInt(g.newDonors)) { errors.push('newDonors'); rOk = false; }
      if (rOk) {
        var last = g.donorsLastYear, kept = g.retained, lapsed = last - kept, nw = g.newDonors;
        var thisYear = nw === null ? null : kept + nw;
        retention = { donorsLastYear: last, retained: kept, lapsed: lapsed, rate: kept / last * 100, attrition: lapsed / last * 100,
          newDonors: nw, donorsThisYear: thisYear, donorChange: thisYear === null ? null : thisYear - last, donorChangePct: thisYear === null ? null : (thisYear - last) / last * 100,
          newNeededToHold: lapsed, lapsedGiving: avg === null ? null : lapsed * avg, per10Points: avg === null ? null : last * 0.1 * avg };
      }
    }
    return { valid: !errors.length, errors: errors, goal: goal, gift: gift, retention: retention };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FundraisingCalc = api;
})(this);
