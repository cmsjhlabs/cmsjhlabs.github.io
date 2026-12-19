(function (root) {
  // Boxing gym class and PT revenue (an estimate). Figures are per month; a month is 52 / 12 weeks.
  //   membership income = sum of members x monthly fee for each membership type
  //   class packs = packs sold x pack price; PT income = PT packs sold x sessions per pack x price per session
  //   classes per month = classes per week x 52 / 12; class coach pay = classes per month x coach pay per class
  //   PT commission = PT income x coach commission %; retail cost = retail sales x (1 - retail margin %)
  //   profit = revenue - class coach pay - PT commission - retail cost - fixed monthly costs
  //   class fill % = average attendance / capacity; revenue per class = (memberships + class packs) / classes per month
  //   coach hours = classes per month x class length + PT sessions; revenue per coach hour = revenue / coach hours
  //   members needed = (fixed costs - every other contribution) / average membership fee, rounded up
  //   members leaving per month = members x monthly churn %
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var WPM = 52 / 12;
  var DEFAULTS = { unlimitedMembers: 120, unlimitedFee: 90, offPeakMembers: 40, offPeakFee: 55, youthMembers: 30, youthFee: 45, churnPct: 5,
    packsSold: 25, packPrice: 120, classesPerWeek: 30, attendance: 12, capacity: 16, classHours: 1, coachPayPerClass: 40,
    ptPacksSold: 10, ptSessionsPerPack: 10, ptSessionPrice: 60, ptCommissionPct: 50, retailSales: 1500, retailMarginPct: 40, fixedCosts: 13000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, dflt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = dflt || 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, count = function (x) { return x >= 0 && x <= 1e5; };
    get('unlimitedMembers', count, true); get('unlimitedFee', money, true); get('offPeakMembers', count); get('offPeakFee', money);
    get('youthMembers', count); get('youthFee', money); get('churnPct', pct); get('packsSold', count); get('packPrice', money);
    get('classesPerWeek', function (x) { return x > 0 && x <= 500; }, true); get('attendance', count); get('capacity', function (x) { return x > 0 && x <= 1000; }, true);
    get('classHours', function (x) { return x > 0 && x <= 8; }, false, 1); get('coachPayPerClass', money);
    get('ptPacksSold', count); get('ptSessionsPerPack', function (x) { return x >= 0 && x <= 200; }); get('ptSessionPrice', money); get('ptCommissionPct', pct);
    get('retailSales', money); get('retailMarginPct', pct); get('fixedCosts', money);
    if (errors.length === 0 && v.attendance > v.capacity) errors.push('attendance');
    if (errors.length) return { valid: false, errors: errors };
    var members = v.unlimitedMembers + v.offPeakMembers + v.youthMembers;
    var membership = v.unlimitedMembers * v.unlimitedFee + v.offPeakMembers * v.offPeakFee + v.youthMembers * v.youthFee;
    var packs = v.packsSold * v.packPrice, ptSessions = v.ptPacksSold * v.ptSessionsPerPack, pt = ptSessions * v.ptSessionPrice;
    var revenue = membership + packs + pt + v.retailSales;
    var classes = v.classesPerWeek * WPM, coach = classes * v.coachPayPerClass, commission = pt * v.ptCommissionPct / 100;
    var retailCost = v.retailSales * (1 - v.retailMarginPct / 100), profit = revenue - coach - commission - retailCost - v.fixedCosts;
    var coachHours = classes * v.classHours + ptSessions, avgFee = members > 0 ? membership / members : null;
    var other = packs + pt - commission + v.retailSales - retailCost - coach;
    var need = avgFee ? Math.max(0, Math.ceil((v.fixedCosts - other) / avgFee - 1e-9)) : null;
    return { valid: true, errors: [], inputs: v, members: members, membership: c(membership), packs: c(packs), ptSessions: ptSessions, pt: c(pt),
      revenue: c(revenue), classes: h(classes), coach: c(coach), commission: c(commission), retailCost: c(retailCost), profit: c(profit),
      fillPct: h(v.attendance / v.capacity * 100), visits: h(classes * v.attendance), revenuePerClass: c((membership + packs) / classes),
      coachHours: h(coachHours), revenuePerCoachHour: coachHours > 0 ? c(revenue / coachHours) : null,
      avgFee: c(avgFee), otherContribution: c(other), membersNeeded: need, leavingPerMonth: h(members * v.churnPct / 100),
      churnRevenue: c(members * v.churnPct / 100 * (avgFee || 0)) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BoxingGymCalc = api;
})(this);
