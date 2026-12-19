(function (root) {
  // Web design project fee and care plan income (an estimate).
  // Project:
  //   estimated hours = discovery + design + build + launch; actual hours = estimated hours x (1 + overrun %)
  //   revenue = fixed project fee + scope change fees; profit = revenue - contractor costs
  //   effective hourly rate = profit / actual hours (quoted rate = profit / estimated hours)
  //   milestones: deposit % and mid-project % of the fixed fee, the final payment is the rest
  // Care plans:
  //   MRR = subscribers x monthly price; plan hours = subscribers x hours per plan
  //   care profit per month = MRR - subscribers x running cost per plan; care profit per hour = care profit / plan hours
  //   annual care revenue = MRR x (1 + k + k^2 + ... + k^11) where k = 1 - monthly churn % (no new sign-ups)
  //   subscribers needed = target monthly income / (monthly price - running cost per plan), rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100) / 100; }
  var DEFAULTS = { projectFee: 6000, discoveryHours: 6, designHours: 20, buildHours: 30, launchHours: 4, overrunPct: 20, contractorCosts: 900,
    scopeFees: 600, depositPct: 40, midPct: 30, subscribers: 12, planPrice: 90, churnPct: 4, planHours: 1.5, planCost: 15, targetIncome: 3000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, hrs = function (x) { return x >= 0 && x <= 1e4; },
      count0 = function (x) { return x >= 0 && x <= 1e5; };
    get('projectFee', money); get('discoveryHours', hrs); get('designHours', hrs); get('buildHours', hrs); get('launchHours', hrs);
    get('overrunPct', function (x) { return x >= -90 && x <= 500; }); get('contractorCosts', money); get('scopeFees', money); get('depositPct', pct); get('midPct', pct);
    get('subscribers', count0, true); get('planPrice', money); get('churnPct', pct); get('planHours', function (x) { return x >= 0 && x <= 744; }); get('planCost', money); get('targetIncome', money);
    if (errors.indexOf('discoveryHours') < 0 && errors.indexOf('designHours') < 0 && errors.indexOf('buildHours') < 0 && errors.indexOf('launchHours') < 0 &&
      v.discoveryHours + v.designHours + v.buildHours + v.launchHours <= 0) errors.push('buildHours');
    if (errors.indexOf('depositPct') < 0 && errors.indexOf('midPct') < 0 && v.depositPct + v.midPct > 100) errors.push('midPct');
    if (errors.length) return { valid: false, errors: errors };
    var est = v.discoveryHours + v.designHours + v.buildHours + v.launchHours, actual = est * (1 + v.overrunPct / 100);
    var revenue = v.projectFee + v.scopeFees, profit = revenue - v.contractorCosts;
    var deposit = v.projectFee * v.depositPct / 100, mid = v.projectFee * v.midPct / 100, fin = v.projectFee - deposit - mid;
    var mrr = v.subscribers * v.planPrice, planHrs = v.subscribers * v.planHours, careProfit = mrr - v.subscribers * v.planCost, k = 1 - v.churnPct / 100, sum = 0, left = v.subscribers;
    for (var i = 0; i < 12; i++) sum += Math.pow(k, i);
    var perPlan = v.planPrice - v.planCost, need = perPlan > 0 ? Math.ceil(v.targetIncome / perPlan - 1e-9) : null;
    return { valid: true, errors: [], inputs: v, estHours: h(est), actualHours: h(actual), overrunHours: h(actual - est), revenue: c(revenue), profit: c(profit),
      effectiveRate: actual > 0 ? c(profit / actual) : null, quotedRate: c(profit / est), deposit: c(deposit), mid: c(mid), final: c(fin),
      mrr: c(mrr), planHoursMonth: h(planHrs), careProfit: c(careProfit), careProfitPerHour: planHrs > 0 ? c(careProfit / planHrs) : null,
      annualCare: c(mrr * sum), annualNoChurn: c(mrr * 12), subscribersAfter12: h(left * Math.pow(k, 12)), lifetimeMonths: v.churnPct > 0 ? c(100 / v.churnPct) : null,
      profitPerPlan: c(perPlan), subscribersNeeded: need, subscribersGap: need == null ? null : Math.max(0, need - v.subscribers),
      projectLoss: profit < 0, careLoss: careProfit < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WebDesignCareCalc = api;
})(this);
