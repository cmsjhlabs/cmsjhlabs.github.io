(function (root) {
  // Climbing gym membership vs day pass revenue (an estimate). A month is 52 / 12 weeks.
  //   membership revenue = members x monthly fee
  //   day passes per month = day passes per week x 52 / 12; day pass revenue = passes x price
  //   hire revenue = passes x hire attach rate % x hire price   (members are assumed to own their gear)
  //   course revenue = intro course seats x seat price
  //   route setting = setting hours x setter rate; costs = instructor pay + route setting + fixed monthly costs
  //   profit = revenue - costs
  //   visits = members x visits per member per month + day passes; revenue per visit = revenue / visits
  //   members needed to break even = (costs - non-member revenue) / monthly fee, rounded up (day passes, hire and courses held as entered)
  //   members next month = members x (1 - churn %) + new joins; repeated 12 times. Steady state = new joins / churn %.
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var WPM = 52 / 12;
  var DEFAULTS = { members: 400, monthlyFee: 75, churnPct: 4, newJoins: 20, visitsPerMember: 8, dayPassesPerWeek: 300, dayPassPrice: 22,
    hireAttachPct: 30, hirePrice: 6, courseSeats: 24, coursePrice: 60, instructorPay: 600, settingHours: 60, setterRate: 35, fixedCosts: 48000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, dflt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = dflt || 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, cnt = function (x) { return x >= 0 && x <= 1e5; };
    get('members', cnt, true); get('monthlyFee', money, true); get('churnPct', pct); get('newJoins', cnt);
    get('visitsPerMember', function (x) { return x >= 0 && x <= 62; }); get('dayPassesPerWeek', cnt); get('dayPassPrice', money);
    get('hireAttachPct', pct); get('hirePrice', money); get('courseSeats', cnt); get('coursePrice', money); get('instructorPay', money);
    get('settingHours', function (x) { return x >= 0 && x <= 2000; }); get('setterRate', money); get('fixedCosts', money);
    if (errors.length) return { valid: false, errors: errors };
    var membership = v.members * v.monthlyFee, passes = v.dayPassesPerWeek * WPM, dayPass = passes * v.dayPassPrice;
    var hire = passes * v.hireAttachPct / 100 * v.hirePrice, courses = v.courseSeats * v.coursePrice;
    var revenue = membership + dayPass + hire + courses, setting = v.settingHours * v.setterRate, costs = v.instructorPay + setting + v.fixedCosts;
    var profit = revenue - costs, visits = v.members * v.visitsPerMember + passes, other = revenue - membership;
    var need = v.monthlyFee > 0 ? Math.max(0, Math.ceil((costs - other) / v.monthlyFee - 1e-9)) : (other >= costs ? 0 : null);
    var m = v.members, ch = v.churnPct / 100; for (var i = 0; i < 12; i++) m = m * (1 - ch) + v.newJoins;
    return { valid: true, errors: [], inputs: v, passesPerMonth: h(passes), membership: c(membership), dayPass: c(dayPass), hire: c(hire), courses: c(courses),
      revenue: c(revenue), setting: c(setting), costs: c(costs), profit: c(profit), visits: Math.round(visits), revenuePerVisit: visits > 0 ? c(revenue / visits) : null,
      memberShare: revenue > 0 ? h(membership / revenue * 100) : 0, membersNeeded: need, lostPerMonth: h(v.members * ch),
      membersAfter12: Math.round(m), steadyMembers: ch > 0 ? Math.round(v.newJoins / ch) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ClimbingGymCalc = api;
})(this);
