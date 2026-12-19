(function (root) {
  // Drama school term fee and production budget (an estimate). Figures are per term unless noted.
  //   students = students per class x classes; paying students = students - bursary (free) places
  //   fee income = paying students x term fee x (1 - sibling share % x sibling discount %)
  //   tutor pay = classes x sessions per term x tutor pay per session; hall hire = classes x sessions x hire per session
  //   term profit = fee income - tutor pay - hall hire - other term costs; profit per class = term profit / classes
  //   production costs = cast x costume per cast member + set and props + script licence + venue
  //   production income = tickets sold x ticket price + programme ads; production profit = income - costs
  //   ticket price to break even = (production costs - programme ads) / tickets sold
  //   tickets to break even = (production costs - programme ads) / ticket price, rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { studentsPerClass: 12, classes: 6, termFee: 180, siblingPct: 20, siblingDiscountPct: 10, bursaryPlaces: 4, tutorPay: 45,
    sessionsPerTerm: 10, hallHire: 30, otherTermCosts: 500, castSize: 40, costumePerCast: 25, setProps: 800, scriptLicence: 450, venue: 1200,
    ticketsSold: 300, ticketPrice: 15, programmeAds: 250 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, count = function (x) { return x >= 0 && x <= 1e5; };
    get('studentsPerClass', function (x) { return x > 0 && x <= 1000; }, true); get('classes', function (x) { return x > 0 && x <= 1000; }, true);
    get('termFee', money, true); get('siblingPct', pct); get('siblingDiscountPct', pct); get('bursaryPlaces', count);
    get('tutorPay', money); get('sessionsPerTerm', function (x) { return x >= 0 && x <= 200; }); get('hallHire', money); get('otherTermCosts', money);
    get('castSize', count); get('costumePerCast', money); get('setProps', money); get('scriptLicence', money); get('venue', money);
    get('ticketsSold', count); get('ticketPrice', money); get('programmeAds', money);
    if (errors.length === 0 && v.bursaryPlaces > v.studentsPerClass * v.classes) errors.push('bursaryPlaces');
    if (errors.length) return { valid: false, errors: errors };
    var students = v.studentsPerClass * v.classes, paying = students - v.bursaryPlaces;
    var gross = paying * v.termFee, sibling = gross * v.siblingPct / 100 * v.siblingDiscountPct / 100, fees = gross - sibling;
    var sessions = v.classes * v.sessionsPerTerm, tutor = sessions * v.tutorPay, hall = sessions * v.hallHire;
    var termCosts = tutor + hall + v.otherTermCosts, termProfit = fees - termCosts;
    var costumes = v.castSize * v.costumePerCast, prodCosts = costumes + v.setProps + v.scriptLicence + v.venue;
    var tickets = v.ticketsSold * v.ticketPrice, prodIncome = tickets + v.programmeAds, prodProfit = prodIncome - prodCosts;
    var gap = Math.max(0, prodCosts - v.programmeAds);
    return { valid: true, errors: [], inputs: v, students: students, paying: paying, grossFees: c(gross), siblingDiscount: c(sibling),
      bursaryValue: c(v.bursaryPlaces * v.termFee), fees: c(fees), sessions: sessions, tutor: c(tutor), hall: c(hall), termCosts: c(termCosts),
      termProfit: c(termProfit), profitPerClass: c(termProfit / v.classes), feePerStudent: c(fees / students),
      costumes: c(costumes), prodCosts: c(prodCosts), ticketIncome: c(tickets), prodIncome: c(prodIncome), prodProfit: c(prodProfit),
      breakEvenPrice: v.ticketsSold > 0 ? c(gap / v.ticketsSold) : null,
      breakEvenTickets: v.ticketPrice > 0 ? Math.max(0, Math.ceil(gap / v.ticketPrice - 1e-9)) : null,
      combined: c(termProfit + prodProfit) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DramaSchoolCalc = api;
})(this);
