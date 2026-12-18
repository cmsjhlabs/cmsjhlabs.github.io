(function (root) {
  // Music teacher lesson rate and studio income for a year (an estimate from the figures entered).
  //   scheduled lessons a year = students x lessons per week x weeks per term x terms per year
  //   cancelled = scheduled x cancellation %;  made up = cancelled x make-up %;  taught = scheduled - cancelled + made up
  //   income: per lesson = price x (lessons taught);  per term = students x lessons per week x term price x terms
  //     (term fees are paid up front, so cancellations do not reduce income; make-ups add teaching time)
  //   hours = taught x lesson minutes / 60 + admin hours a week x teaching weeks
  //   income after costs = income - studio costs a month x 12;  tax set-aside = after costs x tax % (when positive)
  //   effective hourly rate = income after costs / (teaching + admin hours)
  //   timetable fill = students x lessons per week x lesson minutes / 60 / teaching hours available a week
  //   students for a target monthly take-home = (target x 12 / (1 - tax %) + costs) / income per student
  //   price per lesson for a target hourly rate = (target x hours + costs) / paid lessons (taught, or scheduled for term fees)
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { students: 25, lessonMins: 30, lessonsPerWeek: 1, pricing: 'term', pricePerLesson: 35, termPrice: 350, weeksPerTerm: 10, termsPerYear: 4,
    cancelPct: 5, makeupPct: 50, adminHours: 3, availableHours: 20, rent: 400, books: 50, software: 30, otherCosts: '', taxPct: 25,
    targetMonthly: 2500, targetHourly: 60 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('students', function (x) { return x > 0 && x <= 10000 && Math.floor(x) === x; }, true);
    get('lessonMins', function (x) { return x > 0 && x <= 480; }, true);
    get('lessonsPerWeek', function (x) { return x > 0 && x <= 14; }, true);
    var term = String(input.pricing || 'lesson').toLowerCase() === 'term';
    if (term) get('termPrice', money, true); else get('pricePerLesson', money, true);
    get('weeksPerTerm', function (x) { return x > 0 && x <= 52; }, true);
    get('termsPerYear', function (x) { return x > 0 && x <= 52; }, true);
    if (!errors.length && v.weeksPerTerm * v.termsPerYear > 52) errors.push('termsPerYear');
    get('cancelPct', pct); get('makeupPct', pct);
    get('adminHours', function (x) { return x >= 0 && x <= 100; });
    get('availableHours', function (x) { return x >= 0 && x <= 100; });
    ['rent', 'books', 'software', 'otherCosts'].forEach(function (k) { get(k, money); });
    get('taxPct', function (x) { return x >= 0 && x < 100; });
    var tm = num(input.targetMonthly); if (tm !== null && !(tm >= 0 && tm <= 1e7)) errors.push('targetMonthly');
    var th = num(input.targetHourly); if (th !== null && !(th >= 0 && th <= 1e5)) errors.push('targetHourly');
    if (errors.length) return { valid: false, errors: errors };
    var weeks = v.weeksPerTerm * v.termsPerYear, scheduled = v.students * v.lessonsPerWeek * weeks;
    var cancelled = scheduled * v.cancelPct / 100, madeUp = cancelled * v.makeupPct / 100, taught = scheduled - cancelled + madeUp;
    var lessonPrice = term ? v.termPrice / v.weeksPerTerm : v.pricePerLesson;
    var income = term ? v.students * v.lessonsPerWeek * v.termPrice * v.termsPerYear : taught * v.pricePerLesson;
    var paidLessons = term ? scheduled : taught;
    var teachHours = taught * v.lessonMins / 60, adminYear = v.adminHours * weeks, hours = teachHours + adminYear;
    var costsMonth = v.rent + v.books + v.software + v.otherCosts, costs = costsMonth * 12, afterCosts = income - costs;
    var tax = afterCosts > 0 ? afterCosts * v.taxPct / 100 : 0, takeHome = afterCosts - tax;
    var weeklyTeach = v.students * v.lessonsPerWeek * v.lessonMins / 60, perStudent = income / v.students;
    var out = { valid: true, errors: [], inputs: v, term: term, teachingWeeks: weeks, scheduled: c(scheduled), cancelled: c(cancelled), madeUp: c(madeUp), taught: c(taught),
      lessonPrice: c(lessonPrice), termIncome: c(income / v.termsPerYear), income: c(income), incomeMonth: c(income / 12), incomePerStudent: c(perStudent),
      lostIncome: term ? 0 : c((cancelled - madeUp) * v.pricePerLesson),
      teachHours: c(teachHours), adminHoursYear: c(adminYear), hours: c(hours),
      costsMonth: c(costsMonth), costs: c(costs), afterCosts: c(afterCosts), tax: c(tax), takeHome: c(takeHome), takeHomeMonth: c(takeHome / 12), isLoss: afterCosts < 0,
      grossHourly: hours > 0 ? c(income / hours) : null, effectiveHourly: hours > 0 ? c(afterCosts / hours) : null, teachingHourly: teachHours > 0 ? c(income / teachHours) : null,
      weeklyTeachHours: c(weeklyTeach), fillPct: v.availableHours > 0 ? c(weeklyTeach / v.availableHours * 100) : null,
      slots: v.availableHours > 0 ? Math.floor(v.availableHours * 60 / v.lessonMins + 1e-9) : null,
      studentsNeeded: null, priceNeeded: null };
    if (tm !== null) {
      var need = tm * 12 / (1 - v.taxPct / 100) + costs, sn = perStudent > 0 ? need / perStudent : null;
      out.studentsNeeded = { target: tm, exact: sn === null ? null : c(sn), students: sn === null ? null : Math.ceil(sn - 1e-9),
        hoursWeek: sn === null ? null : c(Math.ceil(sn - 1e-9) * v.lessonsPerWeek * v.lessonMins / 60) };
      out.studentsNeeded.fits = sn !== null && (v.availableHours === 0 || out.studentsNeeded.hoursWeek <= v.availableHours);
    }
    if (th !== null) { var inc = th * hours + costs, pl = paidLessons > 0 ? inc / paidLessons : null;
      out.priceNeeded = { target: th, income: c(inc), perLesson: pl === null ? null : c(pl), perTerm: pl === null ? null : c(pl * v.weeksPerTerm), change: pl === null ? null : c(pl - lessonPrice) }; }
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MusicCalc = api;
})(this);
