(function (root) {
  // House flip profit, ROI and maximum offer (estimates):
  //   repairs        = rehab + rehab x contingency %
  //   buying costs   = purchase price x buying cost %
  //   selling costs  = ARV x (selling cost % + agent %)
  //   holding costs  = months x monthly holding costs
  //   loan           = purchase price x LTV %;  points = loan x points %;  interest = loan x rate % / 12 x months (interest only)
  //   total cost     = price + repairs + buying + holding + selling + points + interest
  //   profit         = ARV - total cost
  //   cash needed    = price - loan + repairs + buying + holding + points + interest   (selling costs come out of the sale)
  //   ROI            = profit / cash needed;  annualised ROI = (1 + ROI) ^ (12 / months) - 1
  //   max offer (rule %)  = ARV x rule % - repairs                       (the "70% rule")
  //   max offer (target)  = (ARV - selling - repairs - holding - target profit) / (1 + buying % + LTV % x (points % + rate % x months / 12))
  //                         i.e. the price at which profit equals the target, rounded down to the cent.
  // Money is handled in whole cents so totals add up exactly.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { price: 180000, rehab: 40000, contingencyPct: 10, arv: 300000, buyPct: 2, sellPct: 1, agentPct: 5, months: 6, holdingMonthly: 1200,
    ltvPct: 80, ratePct: 10, pointsPct: 2, rulePct: 70, targetProfit: 30000 };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    // [key, required, min, max]
    [['price', 1, 0, 1e12], ['rehab', 0, 0, 1e12], ['contingencyPct', 0, 0, 100], ['arv', 1, 0, 1e12], ['buyPct', 0, 0, 50], ['sellPct', 0, 0, 50],
     ['agentPct', 0, 0, 50], ['months', 1, 0, 120], ['holdingMonthly', 0, 0, 1e10], ['ltvPct', 0, 0, 100], ['ratePct', 0, 0, 100], ['pointsPct', 0, 0, 20],
     ['rulePct', 0, 1, 100], ['targetProfit', 0, -1e12, 1e12]].forEach(function (k) {
      var n = num(input[k[0]]);
      if (n === null) { if (k[1]) { errors.push(k[0]); return; } n = k[0] === 'rulePct' ? 70 : k[0] === 'targetProfit' ? null : 0; }
      if (n !== null && !(n >= k[2] && n <= k[3])) { errors.push(k[0]); return; }
      v[k[0]] = n;
    });
    if (!errors.length) { if (!(v.price > 0)) errors.push('price'); if (!(v.arv > 0)) errors.push('arv'); if (!(v.months > 0)) errors.push('months'); }
    if (errors.length) return { valid: false, errors: errors };
    var P = cents(v.price), A = cents(v.arv), rehab = cents(v.rehab);
    var cont = cents(v.rehab * v.contingencyPct / 100), repairs = rehab + cont;
    var buying = cents(v.price * v.buyPct / 100), selling = cents(v.arv * (v.sellPct + v.agentPct) / 100);
    var holding = cents(v.months * v.holdingMonthly);
    var loan = cents(v.price * v.ltvPct / 100), points = cents(loan / 100 * v.pointsPct / 100), interest = cents(loan / 100 * v.ratePct / 100 / 12 * v.months);
    var total = P + repairs + buying + holding + selling + points + interest, profit = A - total;
    var cash = P - loan + repairs + buying + holding + points + interest;
    var roi = cash > 0 ? profit / cash : null;
    var annual = roi !== null && roi > -1 ? Math.pow(1 + roi, 12 / v.months) - 1 : null;
    var ruleMax = Math.round(A * v.rulePct / 100) - repairs;
    var denom = 1 + v.buyPct / 100 + v.ltvPct / 100 * (v.pointsPct / 100 + v.ratePct / 100 * v.months / 12);
    var targetMax = v.targetProfit === null ? null : Math.floor((A - selling - repairs - holding - cents(v.targetProfit)) / denom + 1e-7);
    var c = function (x) { return x / 100; };
    return { valid: true, errors: [], inputs: v, price: c(P), arv: c(A), rehab: c(rehab), contingency: c(cont), repairs: c(repairs), buying: c(buying), selling: c(selling),
      holding: c(holding), loan: c(loan), points: c(points), interest: c(interest), financing: c(points + interest), total: c(total), profit: c(profit),
      margin: profit / A * 100, cash: c(cash), roi: roi === null ? null : roi * 100, annualRoi: annual === null ? null : annual * 100,
      ruleMax: c(ruleMax), ruleGap: c(ruleMax - P), passesRule: P <= ruleMax, targetProfit: v.targetProfit,
      targetMax: targetMax === null ? null : c(targetMax), targetGap: targetMax === null ? null : c(targetMax - P),
      maxOffer: targetMax === null ? c(ruleMax) : c(Math.min(ruleMax, targetMax)) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HouseFlipCalc = api;
})(this);
