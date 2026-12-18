(function (root) {
  // Gym membership churn, lifetime value and projection (an estimate from the figures entered).
  //   each month: members left = members at the start x churn %;  members at the end = start - left + new members
  //   MRR (monthly recurring revenue) = members x monthly fee;  collected = MRR x (1 - failed-payment %)
  //   monthly revenue = collected + new members x joining fee;  monthly profit = revenue - staff costs - rent
  //   average member lifetime = 1 / churn (months);  lifetime value = monthly fee x (1 - failed %) x lifetime + joining fee
  //   net growth per month = new members - members x churn;  members the gym levels off at = new members / churn
  //   break-even members = (staff + rent - joining fees) / (fee x (1 - failed %));  members for a target profit = (target + staff + rent - joining fees) / same
  // Money is rounded to the cent; member counts in the projection are kept as averages (not rounded).
  var MAX_MONTHS = 60;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { members: 400, newPerMonth: 30, churnPct: 5, fee: 60, joiningFee: 50, failedPct: 3, staffMonthly: 9000, rentMonthly: 6000, months: 12, targetProfit: 12000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, count = function (x) { return x >= 0 && x <= 1e7; };
    get('members', count, true); get('newPerMonth', count); get('churnPct', function (x) { return x >= 0 && x <= 100; }, true);
    get('fee', function (x) { return x > 0 && x <= 1e6; }, true); get('joiningFee', money); get('failedPct', function (x) { return x >= 0 && x < 100; });
    get('staffMonthly', money); get('rentMonthly', money); get('months', function (x) { return x >= 1 && x <= MAX_MONTHS && Math.floor(x) === x; }, true);
    get('targetProfit', function (x) { return x >= 0 && x <= 1e9; });
    if (errors.length) return { valid: false, errors: errors };
    var ch = v.churnPct / 100, net = v.fee * (1 - v.failedPct / 100), join = v.newPerMonth * v.joiningFee, costs = v.staffMonthly + v.rentMonthly;
    function profitAt(m) { return m * net + join - costs; }
    var rows = [], m = v.members;
    for (var i = 1; i <= v.months; i++) {
      var left = m * ch, end = m - left + v.newPerMonth;
      rows.push({ month: i, start: c(m), joined: v.newPerMonth, left: c(left), members: c(end), mrr: c(end * v.fee), profit: c(profitAt(end)) });
      m = end;
    }
    var mrr = v.members * v.fee, revenue = v.members * net + join, profit = revenue - costs;
    var life = ch > 0 ? 1 / ch : null, be = net > 0 ? (costs - join) / net : null, tgt = net > 0 ? (v.targetProfit + costs - join) / net : null;
    return { valid: true, errors: [], inputs: v, rows: rows,
      mrr: c(mrr), arr: c(mrr * 12), collected: c(v.members * net), failedLoss: c(mrr - v.members * net), joiningRevenue: c(join), revenue: c(revenue), costs: c(costs),
      monthlyProfit: c(profit), isLoss: profit < -0.005, marginPct: revenue > 0 ? c(profit / revenue * 100) : null,
      leftPerMonth: c(v.members * ch), netGrowth: c(v.newPerMonth - v.members * ch),
      lifetimeMonths: life === null ? null : c(life), lifetimeValue: life === null ? null : c(net * life + v.joiningFee),
      steadyMembers: ch > 0 ? c(v.newPerMonth / ch) : null,
      endMembers: c(m), endMrr: c(m * v.fee), endProfit: c(profitAt(m)), memberChange: c(m - v.members),
      breakEvenMembers: be === null ? null : c(Math.max(0, be)), breakEvenWhole: be === null ? null : Math.max(0, Math.ceil(be - 1e-9)),
      membersForTarget: tgt === null ? null : Math.max(0, Math.ceil(tgt - 1e-9)), targetMet: profit >= v.targetProfit - 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_MONTHS: MAX_MONTHS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GymChurnCalc = api;
})(this);
