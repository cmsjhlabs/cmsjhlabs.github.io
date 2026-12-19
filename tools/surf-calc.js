(function (root) {
  // Surf school: instructors needed, profit per group lesson and per instructor hour, break-even students and season profit (an estimate).
  //   instructors = roundup(students / max students per instructor)
  //   group lesson profit = students x price - instructors x hours x pay - students x gear wear - permit per lesson
  //   profit per instructor hour = group lesson profit / (instructors x hours)
  //   lessons run = scheduled lessons x (1 - surf cancellation %), for group and private lessons alike (cancelled lessons are assumed refunded and unpaid)
  //   yearly permit share = yearly permit fee / group lessons run
  //   break-even students = smallest group whose fees cover instructors, gear, the per-lesson permit and the yearly permit share
  //   private lesson profit = private price - hours x pay - gear wear - permit per lesson (one student, one instructor)
  //   season profit = group lessons run x group profit + private lessons run x private profit - yearly permit fee
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { students: 10, ratio: 4, price: 60, hours: 2, pay: 30, gearWear: 3, permitPerLesson: 20, permitPerYear: 1500, cancelPct: 15,
    lessonsPerSeason: 200, privatePrice: 150, privatesPerSeason: 60 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, whole = function (lo) { return function (x) { return x >= lo && x <= 10000 && Math.floor(x) === x; }; };
    get('students', whole(1), true); get('ratio', whole(1), true); get('price', money); get('hours', function (x) { return x > 0 && x <= 12; }, true);
    get('pay', money); get('gearWear', money); get('permitPerLesson', money); get('permitPerYear', money); get('cancelPct', function (x) { return x >= 0 && x < 100; });
    get('lessonsPerSeason', whole(0)); get('privatePrice', money); get('privatesPerSeason', whole(0));
    if (errors.length) return { valid: false, errors: errors };
    var run = 1 - v.cancelPct / 100, inst = Math.ceil(v.students / v.ratio), instCost = inst * v.hours * v.pay;
    function profitFor(s) { return s * v.price - Math.ceil(s / v.ratio) * v.hours * v.pay - s * v.gearWear - v.permitPerLesson; }
    var lesson = profitFor(v.students), lessonsRun = v.lessonsPerSeason * run, privatesRun = v.privatesPerSeason * run;
    var share = lessonsRun > 0 ? v.permitPerYear / lessonsRun : 0, be = null;
    for (var s = 1; s <= 10000; s++) { if (profitFor(s) - share >= -1e-9) { be = s; break; } if (v.price - v.gearWear <= 0 && s > v.ratio) break; }
    var priv = v.privatePrice - v.hours * v.pay - v.gearWear - v.permitPerLesson;
    var groupFees = lessonsRun * v.students * v.price, privFees = privatesRun * v.privatePrice, pay = lessonsRun * instCost + privatesRun * v.hours * v.pay;
    var gear = (lessonsRun * v.students + privatesRun) * v.gearWear, permits = (lessonsRun + privatesRun) * v.permitPerLesson;
    var season = lessonsRun * lesson + privatesRun * priv - v.permitPerYear;
    return { valid: true, errors: [], inputs: v,
      instructors: inst, instructorCost: c(instCost), lessonRevenue: c(v.students * v.price), gearPerLesson: c(v.students * v.gearWear),
      lessonProfit: c(lesson), profitPerInstructorHour: c(lesson / (inst * v.hours)), spareSpots: inst * v.ratio - v.students,
      lessonsRun: c(lessonsRun), privatesRun: c(privatesRun), lessonsCancelled: c(v.lessonsPerSeason + v.privatesPerSeason - lessonsRun - privatesRun),
      yearlyPermitShare: c(share), breakEvenStudents: be, privateProfit: c(priv),
      groupFees: c(groupFees), privateFees: c(privFees), revenue: c(groupFees + privFees), instructorPay: c(pay), gearWear: c(gear), permitsPerLesson: c(permits),
      seasonProfit: c(season), isLoss: season < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SurfCalc = api;
})(this);
