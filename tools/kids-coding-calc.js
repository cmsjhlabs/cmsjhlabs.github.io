(function (root) {
  // Kids coding class and holiday camp profit (an estimate).
  // Term class (one session a week):
  //   revenue = students x fee per term x (1 - sibling discount % x share of siblings %)
  //   kit wear per hour = kit cost / kit life in hours; kits in use = students / children per kit
  //   kit wear = kits in use x kit wear per hour x session hours x weeks
  //   costs = (instructor pay + venue hire) x weeks + kit wear + consumables per student x students
  // Camp day (no sibling discount):
  //   instructors = campers / children per instructor, rounded up
  //   costs = instructors x instructor day pay + venue per day + kit wear over the camp hours + consumables per camper x campers
  // Break-even = fewest students (or campers) with profit of zero or more.
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { students: 10, weeks: 10, sessionHours: 1.5, termFee: 250, siblingPct: 10, siblingSharePct: 20, instructorPay: 60, venueSession: 35,
    kitCost: 120, kitLifeHours: 150, kidsPerKit: 2, consumables: 8, campers: 24, dayFee: 65, ratio: 8, instructorDay: 180, venueDay: 150, campHours: 6, campConsumables: 3 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, count = function (x) { return x > 0 && x <= 1e4; }, pct = function (x) { return x >= 0 && x <= 100; },
      count0 = function (x) { return x >= 0 && x <= 1e4; }, hrs = function (x) { return x > 0 && x <= 24; };
    get('students', count0, true); get('weeks', count, true); get('sessionHours', hrs, true); get('termFee', money); get('siblingPct', pct); get('siblingSharePct', pct);
    get('instructorPay', money); get('venueSession', money); get('kitCost', money); get('kitLifeHours', count, true); get('kidsPerKit', count, true); get('consumables', money);
    get('campers', count0, true); get('dayFee', money); get('ratio', count, true); get('instructorDay', money); get('venueDay', money); get('campHours', hrs, true); get('campConsumables', money);
    if (errors.length) return { valid: false, errors: errors };
    var keep = 1 - v.siblingPct / 100 * v.siblingSharePct / 100, wearHour = v.kitCost / v.kitLifeHours;
    function term(n) { var rev = n * v.termFee * keep, kit = n / v.kidsPerKit * wearHour * v.sessionHours * v.weeks, fixed = (v.instructorPay + v.venueSession) * v.weeks,
      cons = n * v.consumables; return { rev: rev, kit: kit, fixed: fixed, cons: cons, costs: fixed + kit + cons, profit: rev - fixed - kit - cons }; }
    function camp(n) { var inst = Math.ceil(n / v.ratio - 1e-9), rev = n * v.dayFee, kit = n / v.kidsPerKit * wearHour * v.campHours, cons = n * v.campConsumables,
      staff = inst * v.instructorDay, costs = staff + v.venueDay + kit + cons; return { inst: inst, rev: rev, kit: kit, staff: staff, cons: cons, costs: costs, profit: rev - costs }; }
    function breakEven(f) { for (var n = 0; n <= 10000; n++) if (f(n).profit >= -1e-9) return n; return null; }
    var T = term(v.students), K = camp(v.campers);
    return { valid: true, errors: [], inputs: v, avgFee: c(v.termFee * keep), wearHour: c(wearHour),
      termRevenue: c(T.rev), termDiscount: c(v.students * v.termFee - T.rev), termStaffVenue: c(T.fixed), termKit: c(T.kit), termConsumables: c(T.cons), termCosts: c(T.costs),
      termProfit: c(T.profit), termPerStudent: v.students > 0 ? c(T.profit / v.students) : null, termPerSession: c(T.profit / v.weeks), termBreakEven: breakEven(term),
      campInstructors: K.inst, campRevenue: c(K.rev), campStaff: c(K.staff), campKit: c(K.kit), campConsumables: c(K.cons), campCosts: c(K.costs), campProfit: c(K.profit),
      campPerCamper: v.campers > 0 ? c(K.profit / v.campers) : null, campBreakEven: breakEven(camp), spareSpots: K.inst * v.ratio - v.campers,
      termLoss: T.profit < 0, campLoss: K.profit < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KidsCodeCalc = api;
})(this);
