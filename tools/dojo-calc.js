(function (root) {
  // Martial arts school membership revenue, profit and churn per month (an estimate from the figures entered).
  //   fee revenue = members x monthly fee x (1 - failed payment %)  (failed payments not recovered)
  //   grading revenue = members x grading fee x gradings per year / 12;  uniform margin = new members x margin per uniform kit
  //   instructor pay = pay per class x classes per week x 52 / 12;  profit = revenue - instructor pay - rent
  //   revenue per member = fee x (1 - failed %) + grading fee x gradings / 12;  average months = 1 / churn %
  //   lifetime value = revenue per member x average months + uniform margin
  //   break-even members = (instructor pay + rent - uniform margin) / revenue per member, rounded up
  //   members lost = members x churn %;  steady-state members = new members per month / churn %
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { members: 120, monthlyFee: 90, newPerMonth: 8, churnPct: 5, failedPaymentPct: 3, gradingFee: 40, gradingsPerYear: 3,
    uniformMargin: 25, instructorPayPerClass: 35, classesPerWeek: 20, rent: 3000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('members', function (x) { return x >= 0 && x <= 100000 && Math.floor(x) === x; }); get('monthlyFee', money);
    get('newPerMonth', function (x) { return x >= 0 && x <= 10000; }); get('churnPct', pct); get('failedPaymentPct', pct);
    get('gradingFee', money); get('gradingsPerYear', function (x) { return x >= 0 && x <= 12; }); get('uniformMargin', function (x) { return x >= -1e6 && x <= 1e6; });
    get('instructorPayPerClass', money); get('classesPerWeek', function (x) { return x >= 0 && x <= 200; }); get('rent', money);
    if (errors.length) return { valid: false, errors: errors };
    var ok = 1 - v.failedPaymentPct / 100, fees = v.members * v.monthlyFee * ok, gradings = v.members * v.gradingFee * v.gradingsPerYear / 12;
    var uni = v.newPerMonth * v.uniformMargin, rev = fees + gradings + uni, instr = v.instructorPayPerClass * v.classesPerWeek * 52 / 12;
    var fixed = instr + v.rent, profit = rev - fixed, per = v.monthlyFee * ok + v.gradingFee * v.gradingsPerYear / 12, ch = v.churnPct / 100;
    var months = ch > 0 ? 1 / ch : null, be = per > 0 ? Math.max(0, Math.ceil((fixed - uni) / per - 1e-9)) : null;
    var steady = ch > 0 ? v.newPerMonth / ch : null, lost = v.members * ch;
    return { valid: true, errors: [], inputs: v,
      feeRevenue: c(fees), failedPayments: c(v.members * v.monthlyFee - fees), gradingRevenue: c(gradings), uniformIncome: c(uni), monthRevenue: c(rev),
      instructorCost: c(instr), fixedCosts: c(fixed), monthProfit: c(profit), isLoss: profit < -0.005, marginPct: rev > 0 ? c(profit / rev * 100) : null,
      revenuePerMember: c(per), averageMonths: months === null ? null : c(months), lifetimeValue: months === null ? null : c(per * months + v.uniformMargin),
      breakEvenMembers: be, membersLost: c(lost), netChange: c(v.newPerMonth - lost), steadyMembers: steady === null ? null : c(steady),
      steadyProfit: steady === null ? null : c(steady * per + uni - fixed), yearProfit: c(profit * 12) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DojoCalc = api;
})(this);
