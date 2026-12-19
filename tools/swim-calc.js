(function (root) {
  // Swim school lesson group profit and pool lane cost (an estimate from the figures entered).
  //   fees charged per slot = students x lesson fee per student per week
  //   make-up places = fees x make-up share %  (missed lessons repaid with a free place in another group, so that place earns nothing)
  //   card fees = fees x card fee %;  revenue per slot = fees - make-up places - card fees
  //   pool cost = lane hire per half hour x (lesson minutes / 30) x lanes;  profit per slot = revenue - pool cost - instructor pay per lesson
  //   contribution per student = fee x (1 - make-up % - card fee %);  break-even students = (pool cost + instructor pay) / contribution, rounded up
  //   fill % needed = break-even students / capacity;  term profit = profit per slot x term weeks
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { students: 4, capacity: 5, termWeeks: 10, feePerWeek: 22, lessonMinutes: 30, lanes: 1, laneHirePerHalfHour: 20,
    instructorPay: 18, makeupPct: 10, cardFeePct: 1.5 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; }, whole = function (x) { return Math.floor(x) === x; };
    get('students', function (x) { return x >= 0 && x <= 100 && whole(x); }); get('capacity', function (x) { return x > 0 && x <= 100 && whole(x); }, true);
    get('termWeeks', function (x) { return x >= 0 && x <= 60; }); get('feePerWeek', money);
    get('lessonMinutes', function (x) { return x > 0 && x <= 240; }, true); get('lanes', function (x) { return x >= 0 && x <= 20; });
    get('laneHirePerHalfHour', money); get('instructorPay', money); get('makeupPct', pct); get('cardFeePct', pct);
    if (errors.length) return { valid: false, errors: errors };
    if (v.students > v.capacity) return { valid: false, errors: ['students'] };
    var fees = v.students * v.feePerWeek, makeup = fees * v.makeupPct / 100, card = fees * v.cardFeePct / 100, rev = fees - makeup - card;
    var pool = v.laneHirePerHalfHour * v.lessonMinutes / 30 * v.lanes, fixed = pool + v.instructorPay, profit = rev - fixed;
    var per = v.feePerWeek * (1 - v.makeupPct / 100 - v.cardFeePct / 100);
    var be = per > 0 ? Math.ceil(fixed / per - 1e-9) : null;
    return { valid: true, errors: [], inputs: v,
      feesCharged: c(fees), makeupCost: c(makeup), cardFees: c(card), revenuePerSlot: c(rev), poolCost: c(pool), slotCosts: c(fixed),
      profitPerSlot: c(profit), marginPct: fees > 0 ? c(profit / fees * 100) : null, isLoss: profit < -0.005,
      profitPerHour: c(profit * 60 / v.lessonMinutes), termRevenue: c(rev * v.termWeeks), termProfit: c(profit * v.termWeeks),
      fillPct: c(v.students / v.capacity * 100), contributionPerStudent: c(per), breakEvenStudents: be,
      fillNeededPct: be === null ? null : c(be / v.capacity * 100), breakEvenOverCapacity: be !== null && be > v.capacity,
      fullProfit: c(v.capacity * per - fixed), fullTermProfit: c((v.capacity * per - fixed) * v.termWeeks) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SwimCalc = api;
})(this);
