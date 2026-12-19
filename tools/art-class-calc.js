(function (root) {
  // Art class profit per term (an estimate).
  //   enrolled fee income per term = students x fee per term (or students x fee per session x sessions)
  //   drop-ins per session = (capacity - students) x drop-in share %; drop-in income = drop-ins x drop-in price x sessions
  //   materials = (students + drop-ins) x kit cost per student per session x sessions
  //   costs = materials + (tutor pay + room hire) x sessions; profit = revenue - costs
  //   break-even students = fewest enrolled students (no drop-ins) whose fees cover tutor, room and their own kits
  //   fill % needed = break-even students / capacity
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var BASES = { term: 'per student per term', session: 'per student per session' };
  var DEFAULTS = { students: 8, capacity: 12, sessions: 10, feeBasis: 'term', fee: 220, dropInPct: 50, dropInPrice: 28,
    kitCost: 4.5, tutorPay: 75, roomHire: 40 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, count = function (x) { return x > 0 && x <= 1e4; }, pct = function (x) { return x >= 0 && x <= 100; };
    v.feeBasis = BASES[input.feeBasis] ? input.feeBasis : 'term';
    get('students', count, true); get('capacity', count, true); get('sessions', count, true); get('fee', money); get('dropInPct', pct);
    get('dropInPrice', money); get('kitCost', money); get('tutorPay', money); get('roomHire', money);
    if (errors.indexOf('students') < 0 && errors.indexOf('capacity') < 0 && v.students > v.capacity) errors.push('students');
    if (errors.length) return { valid: false, errors: errors };
    var feePerSession = v.feeBasis === 'term' ? v.fee / v.sessions : v.fee, feeTerm = feePerSession * v.sessions;
    var dropIns = (v.capacity - v.students) * v.dropInPct / 100, attend = v.students + dropIns;
    var enrolledRev = v.students * feeTerm, dropRev = dropIns * v.dropInPrice * v.sessions, revenue = enrolledRev + dropRev;
    var materials = attend * v.kitCost * v.sessions, fixed = (v.tutorPay + v.roomHire) * v.sessions, costs = materials + fixed, profit = revenue - costs;
    var perStudent = feePerSession - v.kitCost, be = null;
    if (fixed <= 1e-9) be = 0; else if (perStudent > 0) { be = Math.ceil(fixed / v.sessions / perStudent - 1e-9); }
    return { valid: true, errors: [], inputs: v, basisName: BASES[v.feeBasis], feePerSession: c(feePerSession), feeTerm: c(feeTerm),
      dropIns: Math.round(dropIns * 100) / 100, attend: Math.round(attend * 100) / 100, enrolledRev: c(enrolledRev), dropRev: c(dropRev), revenue: c(revenue),
      materials: c(materials), tutor: c(v.tutorPay * v.sessions), room: c(v.roomHire * v.sessions), costs: c(costs), profit: c(profit),
      profitSession: c(profit / v.sessions), marginPct: c(revenue > 0 ? profit / revenue * 100 : 0), perStudentSession: c(perStudent),
      breakEven: be, fillNeeded: be == null ? null : c(be / v.capacity * 100), fillNow: c(attend / v.capacity * 100),
      breakEvenFits: be != null && be <= v.capacity, isLoss: profit < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, BASES: BASES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ArtClassCalc = api;
})(this);
