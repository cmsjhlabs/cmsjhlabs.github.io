(function (root) {
  // Dance studio class profit and term fee for one class over a term (an estimate from the figures entered).
  //   term fee per student = fee per class x term weeks (one class a week)
  //   fees before discount = students x term fee;  family discount = fees x share of students from families with 2+ kids x discount %
  //   recital tickets = students x ticket income per student;  term revenue = fees - discount + recital tickets
  //   teacher pay = pay per class x weeks;  room hire = hire per hour x class minutes / 60 x weeks;  costumes = students x costume and recital cost
  //   class profit = term revenue - teacher pay - room hire - costumes;  teaching hours = weeks x class minutes / 60
  //   per student = term fee x (1 - share x discount %) + ticket income - costume cost;  break-even students = (teacher + room) / per student, rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { students: 12, termWeeks: 10, feePerClass: 15, familyDiscountPct: 10, familySharePct: 30, teacherPay: 45,
    roomHirePerHour: 30, classMinutes: 45, costumePerStudent: 40, ticketIncomePerStudent: 35 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('students', function (x) { return x >= 0 && x <= 500 && Math.floor(x) === x; }); get('termWeeks', function (x) { return x > 0 && x <= 60; }, true);
    get('feePerClass', money); get('familyDiscountPct', pct); get('familySharePct', pct); get('teacherPay', money); get('roomHirePerHour', money);
    get('classMinutes', function (x) { return x > 0 && x <= 480; }, true); get('costumePerStudent', money); get('ticketIncomePerStudent', money);
    if (errors.length) return { valid: false, errors: errors };
    var termFee = v.feePerClass * v.termWeeks, gross = v.students * termFee, disc = gross * v.familySharePct / 100 * v.familyDiscountPct / 100;
    var tickets = v.students * v.ticketIncomePerStudent, rev = gross - disc + tickets;
    var teacher = v.teacherPay * v.termWeeks, room = v.roomHirePerHour * v.classMinutes / 60 * v.termWeeks, costumes = v.students * v.costumePerStudent;
    var costs = teacher + room + costumes, profit = rev - costs, hours = v.termWeeks * v.classMinutes / 60;
    var per = termFee * (1 - v.familySharePct / 100 * v.familyDiscountPct / 100) + v.ticketIncomePerStudent - v.costumePerStudent;
    var be = per > 0 ? Math.ceil((teacher + room) / per - 1e-9) : null;
    return { valid: true, errors: [], inputs: v,
      termFee: c(termFee), avgTermFee: c(termFee * (1 - v.familySharePct / 100 * v.familyDiscountPct / 100)), feesBeforeDiscount: c(gross), familyDiscount: c(disc),
      feeRevenue: c(gross - disc), ticketIncome: c(tickets), termRevenue: c(rev), teacherCost: c(teacher), roomCost: c(room), costumeCost: c(costumes),
      recitalNet: c(tickets - costumes), totalCosts: c(costs), classProfit: c(profit), marginPct: rev > 0 ? c(profit / rev * 100) : null, isLoss: profit < -0.005,
      teachingHours: c(hours), profitPerHour: c(profit / hours), profitPerClass: c(profit / v.termWeeks), perStudent: c(per), breakEvenStudents: be };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DanceCalc = api;
})(this);
