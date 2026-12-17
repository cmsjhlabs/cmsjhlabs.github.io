(function (root) {
  // Sports club membership fees for one season:
  //   season costs = ground hire + insurance + (league and affiliation fee per team x teams) + equipment + uniforms + coaching + admin
  //   fees needed = season costs - fundraising - sponsorship  (0 if other income already covers the costs)
  //   weighted members = seniors + juniors x junior % + concessions x concession %  (each fee as a % of the senior fee)
  //   fees to bill = fees needed / (1 - bad-debt allowance %)  (some fees are never collected)
  //   break-even senior fee = fees to bill / weighted members, rounded UP to the cent; junior and concession fees = senior fee x their %
  //   at a chosen senior fee: billed = sum of members x fee;  bad debt = billed x allowance %;  collected = billed - bad debt
  //   surplus = collected + fundraising + sponsorship - season costs;  fee per week = fee / weeks in the season
  // Money is rounded to the cent at each step.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function up(x) { return x > 0 ? Math.ceil(x * 100 - 1e-7) / 100 : 0; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { ground: 7200, insurance: 2100, leaguePerTeam: 450, teams: 6, equipment: 1800, uniforms: 1500, coaching: 3000, admin: 600,
    fundraising: 2500, sponsorship: 2000, seniors: 80, juniors: 100, juniorPct: 60, concessions: 20, concessionPct: 50, badDebt: 4, weeks: 30, fee: 120 };
  // [min, max, value used when blank]
  var RULES = { ground: [0, 1e7, 0], insurance: [0, 1e7, 0], leaguePerTeam: [0, 1e6, 0], equipment: [0, 1e7, 0], uniforms: [0, 1e7, 0], coaching: [0, 1e7, 0],
    admin: [0, 1e7, 0], fundraising: [0, 1e7, 0], sponsorship: [0, 1e7, 0], juniorPct: [0, 200, 100], concessionPct: [0, 200, 100], badDebt: [0, 50, 0] };
  var COUNTS = ['teams', 'seniors', 'juniors', 'concessions'];
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    COUNTS.forEach(function (k) { var x = num(input[k]); if (x === null) x = 0; if (!(x >= 0 && x <= 1e5 && x === Math.floor(x))) errors.push(k); else v[k] = x; });
    var weeks = num(input.weeks); if (weeks !== null && !(weeks >= 1 && weeks <= 60 && weeks === Math.floor(weeks))) errors.push('weeks');
    var fee = num(input.fee); if (fee !== null && !(fee >= 0 && fee <= 1e6)) errors.push('fee');
    if (errors.length) return { valid: false, errors: errors };
    var cats = [{ key: 'senior', name: 'Senior', members: v.seniors, pct: 100 }, { key: 'junior', name: 'Junior', members: v.juniors, pct: v.juniorPct },
      { key: 'concession', name: 'Concession', members: v.concessions, pct: v.concessionPct }];
    var members = v.seniors + v.juniors + v.concessions, weighted = cats.reduce(function (t, k) { return t + k.members * k.pct / 100; }, 0);
    if (!(weighted > 0)) return { valid: false, errors: ['members'] };
    var lines = [{ key: 'ground', name: 'Ground and facility hire', total: c(v.ground) }, { key: 'insurance', name: 'Insurance', total: c(v.insurance) },
      { key: 'league', name: 'League and affiliation fees (' + v.teams + (v.teams === 1 ? ' team)' : ' teams)'), total: c(v.leaguePerTeam * v.teams) },
      { key: 'equipment', name: 'Equipment', total: c(v.equipment) }, { key: 'uniforms', name: 'Uniforms', total: c(v.uniforms) },
      { key: 'coaching', name: 'Coaching', total: c(v.coaching) }, { key: 'admin', name: 'Admin', total: c(v.admin) }];
    var costs = c(lines.reduce(function (t, l) { return t + l.total; }, 0)), otherIncome = c(v.fundraising + v.sponsorship);
    var needed = c(Math.max(0, costs - otherIncome)), toBill = c(needed / (1 - v.badDebt / 100)), unit = up(toBill / weighted);
    var w = weeks === null ? null : weeks;
    cats.forEach(function (k) {
      k.breakEven = up(unit * k.pct / 100); k.beWeek = w ? c(k.breakEven / w) : null; k.beBilled = c(k.members * k.breakEven);
      if (fee !== null) { k.fee = c(fee * k.pct / 100); k.feeWeek = w ? c(k.fee / w) : null; k.billed = c(k.members * k.fee); } else { k.fee = k.feeWeek = k.billed = null; }
    });
    var res = { valid: true, errors: [], lines: lines, costs: costs, fundraising: c(v.fundraising), sponsorship: c(v.sponsorship), otherIncome: otherIncome,
      covered: costs <= otherIncome, needed: needed, badDebt: v.badDebt, toBill: toBill, members: members, weighted: Math.round(weighted * 100) / 100, cats: cats,
      breakEven: cats[0].breakEven, beBilled: c(cats.reduce(function (t, k) { return t + k.beBilled; }, 0)), weeks: w,
      costPerMember: members > 0 ? c(costs / members) : null, fee: fee === null ? null : c(fee) };
    if (fee !== null) {
      var billed = c(cats.reduce(function (t, k) { return t + k.billed; }, 0)), bad = c(billed * v.badDebt / 100), collected = c(billed - bad);
      var surplus = c(collected + otherIncome - costs);
      Object.assign(res, { billed: billed, badDebtAmount: bad, collected: collected, surplus: surplus, isDeficit: surplus < 0,
        surplusPct: costs > 0 ? r1(surplus / costs * 100) : null, feeWeek: cats[0].feeWeek });
    } else Object.assign(res, { billed: null, badDebtAmount: null, collected: null, surplus: null, isDeficit: false, surplusPct: null, feeWeek: null });
    return res;
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ClubCalc = api;
})(this);
