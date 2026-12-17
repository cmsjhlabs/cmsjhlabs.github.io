(function (root) {
  // Band gig payout calculator (an estimate for planning):
  //   door share = door takings x band's door share %
  //   agent / booking fee = (gig fee + door share) x agent fee %  (merch and tips are not commissioned)
  //   travel cost = km x cost per km;  merch profit = merch sales - merch cost
  //   gross takings = gig fee + door share + merch sales + tips
  //   net to split = gross takings - merch cost - expenses on the night - travel cost - agent fee
  //   equal split: each member gets net / members;  custom split: net x member % (the percentages must add up to 100)
  //   net per member per hour = member payout / (gig hours + travel hours)
  var MAX = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  var DEFAULTS = { fee: 300, door: 500, doorPct: 70, merch: 240, merchCost: 96, tips: 40, expenses: 45, km: 160, perKm: 0.35, agentPct: 10,
    gigHours: 5, travelHours: 3, mode: 'equal',
    members: [{ name: 'Jess', pct: 30 }, { name: 'Marco', pct: 25 }, { name: 'Priya', pct: 25 }, { name: 'Tom', pct: 20 }] };
  var RULES = { fee: [0, 1e7, 0], door: [0, 1e7, 0], doorPct: [0, 100, 0], merch: [0, 1e7, 0], merchCost: [0, 1e7, 0], tips: [0, 1e7, 0], expenses: [0, 1e7, 0],
    km: [0, 1e5, 0], perKm: [0, 100, 0], agentPct: [0, 100, 0], gigHours: [0, 100, 0], travelHours: [0, 100, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, members = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    var mode = blank(input.mode) ? 'equal' : String(input.mode).trim().toLowerCase();
    if (mode !== 'equal' && mode !== 'percent') errors.push('mode');
    (input.members || []).slice(0, MAX).forEach(function (m, i) {
      m = m || {};
      var name = blank(m.name) ? '' : String(m.name).trim(), p = num(m.pct);
      if (!name && p === null) return;
      if (mode === 'percent' && !(p !== null && p >= 0 && p <= 100)) { errors.push('member' + (i + 1)); return; }
      if (mode !== 'percent' && p !== null && !(p >= 0 && p <= 100)) { errors.push('member' + (i + 1)); return; }
      members.push({ row: i + 1, name: name || 'Member ' + (i + 1), pct: p });
    });
    if (!errors.length && !members.length) errors.push('members');
    if (errors.length) return { valid: false, errors: errors };
    var doorShare = r2(v.door * v.doorPct / 100), agentFee = r2((v.fee + doorShare) * v.agentPct / 100), travel = r2(v.km * v.perKm);
    var gross = r2(v.fee + doorShare + v.merch + v.tips), costs = r2(v.merchCost + v.expenses + travel + agentFee), net = r2(gross - costs);
    var hours = v.gigHours + v.travelHours, n = members.length;
    var pctTotal = mode === 'percent' ? Math.round(members.reduce(function (s, m) { return s + m.pct; }, 0) * 1000) / 1000 : 100;
    var splitOk = Math.abs(pctTotal - 100) < 1e-6;
    members.forEach(function (m) {
      m.share = mode === 'equal' ? Math.round(100 / n * 100) / 100 : m.pct;
      m.payout = splitOk ? r2(mode === 'equal' ? net / n : net * m.pct / 100) : null;
      m.perHour = m.payout !== null && hours > 0 ? r2(m.payout / hours) : null;
    });
    var paid = splitOk ? r2(members.reduce(function (s, m) { return s + m.payout; }, 0)) : null;
    return { valid: true, errors: [], mode: mode, members: members, count: n, splitOk: splitOk, pctTotal: pctTotal,
      fee: r2(v.fee), door: r2(v.door), doorShare: doorShare, merch: r2(v.merch), merchCost: r2(v.merchCost), merchProfit: r2(v.merch - v.merchCost), tips: r2(v.tips),
      expenses: r2(v.expenses), km: v.km, travel: travel, agentFee: agentFee, gross: gross, costs: costs, net: net, loss: net < 0,
      perMember: r2(net / n), hours: hours, perMemberHour: hours > 0 ? r2(net / n / hours) : null, paidOut: paid, rounding: paid === null ? null : r2(net - paid) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GigCalc = api;
})(this);
