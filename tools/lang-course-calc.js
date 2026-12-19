(function (root) {
  // Language course price and teacher-hour profit (an estimate).
  //   average fee = course fee x (1 - discount % x share of students discounted %)
  //   revenue = students x average fee
  //   teacher paid hours = contact hours x (1 + prep hours paid per contact hour); teacher cost = paid hours x hourly pay
  //   room cost = contact hours x room cost per hour; materials = students x books/materials per student
  //   profit = revenue - teacher cost - room cost - materials; profit per teaching hour = profit / contact hours
  //   break-even group size = fewest students whose average fee less materials covers teacher and room cost
  //   fee for target = (teacher + room + materials + target per hour x contact hours) / (students x (1 - discount % x share %))
  //   completing students = students x completion %; profit per completing student = profit / completing students
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { students: 8, contactHours: 30, fee: 360, discountPct: 15, discountSharePct: 25, teacherRate: 35, prepRatio: 0.5,
    roomRate: 12, materials: 25, completionPct: 90, targetPerHour: 60 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, count = function (x) { return x > 0 && x <= 1e4; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('students', count, true); get('contactHours', count, true); get('fee', money); get('discountPct', pct); get('discountSharePct', pct);
    get('teacherRate', money); get('prepRatio', function (x) { return x >= 0 && x <= 10; }); get('roomRate', money); get('materials', money);
    get('completionPct', function (x) { return x > 0 && x <= 100; }, true); get('targetPerHour', money);
    if (errors.length) return { valid: false, errors: errors };
    var keep = 1 - v.discountPct / 100 * v.discountSharePct / 100, avgFee = v.fee * keep, list = v.students * v.fee, revenue = v.students * avgFee;
    var paidHours = v.contactHours * (1 + v.prepRatio), teacher = paidHours * v.teacherRate, room = v.contactHours * v.roomRate, mats = v.students * v.materials;
    var fixed = teacher + room, costs = fixed + mats, profit = revenue - costs, per = avgFee - v.materials, be = null;
    if (fixed <= 1e-9) be = 0; else if (per > 0) be = Math.ceil(fixed / per - 1e-9);
    var feeTarget = keep > 0 ? (costs + v.targetPerHour * v.contactHours) / (v.students * keep) : null, completers = v.students * v.completionPct / 100;
    return { valid: true, errors: [], inputs: v, avgFee: c(avgFee), listRevenue: c(list), discounts: c(list - revenue), revenue: c(revenue),
      paidHours: Math.round(paidHours * 100) / 100, teacher: c(teacher), room: c(room), mats: c(mats), costs: c(costs), profit: c(profit),
      marginPct: c(revenue > 0 ? profit / revenue * 100 : 0), perHour: c(profit / v.contactHours), perPaidHour: c(profit / paidHours),
      breakEven: be, feeTarget: c(feeTarget), feeGap: feeTarget == null ? null : c(feeTarget - v.fee), meetsTarget: feeTarget != null && v.fee >= feeTarget - 0.005,
      completers: Math.round(completers * 100) / 100, perCompleter: c(profit / completers), isLoss: profit < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LangCourseCalc = api;
})(this);
