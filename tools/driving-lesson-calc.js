(function (root) {
  // Driving instructor income and lesson price (an estimate from the figures entered).
  //   average price = price per lesson x (1 - share sold as packages x package discount %)
  //   lessons given = lessons booked x (1 - cancellation/no-show %);  cancelled = booked - given
  //   weekly revenue = lessons given x average price + cancelled x average price x late-cancel fee recovered %
  //   utilisation = lessons given x lesson length / instructor hours available
  //   km cost per week = lessons given x km per lesson x vehicle cost per km
  //   fixed cost per working week = (insurance + lease + dual-control costs per month) x 12 / weeks worked a year
  //   weekly profit = weekly revenue - km cost - fixed cost;  monthly = weekly x weeks worked / 12
  //   vehicle cost per lesson = km per lesson x cost per km + fixed cost per week / lessons given
  //   profit per lesson = weekly profit / lessons given;  profit per hour = weekly profit / hours taught
  //   break-even lessons booked per week = fixed per week / ((1 - cancel %) x (average price - km cost) + cancel % x average price x recovered %)
  //   price for a target hourly profit P: booked x ((1 - cancel %) + cancel % x recovered %) x P x (1 - share x discount) = target x hours taught + km cost + fixed
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { lessonsPerWeek: 30, lessonHours: 1, price: 70, packageDiscountPct: 10, packageSharePct: 40, cancelPct: 10, recoveredPct: 50,
    hoursAvailable: 35, weeksPerYear: 48, costPerKm: 0.2, kmPerLesson: 25, insuranceMonthly: 180, leaseMonthly: 650, dualControlMonthly: 70, targetHourly: 65 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('lessonsPerWeek', function (x) { return x > 0 && x <= 1000; }, true); get('lessonHours', function (x) { return x > 0 && x <= 12; }, true);
    get('price', function (x) { return x > 0 && x <= 1e6; }, true); get('packageDiscountPct', function (x) { return x >= 0 && x < 100; }); get('packageSharePct', pct);
    get('cancelPct', function (x) { return x >= 0 && x < 100; }); get('recoveredPct', pct);
    get('hoursAvailable', function (x) { return x > 0 && x <= 168; }, true); get('weeksPerYear', function (x) { return x >= 1 && x <= 52; }, true);
    get('costPerKm', money); get('kmPerLesson', function (x) { return x >= 0 && x <= 10000; });
    get('insuranceMonthly', money); get('leaseMonthly', money); get('dualControlMonthly', money); get('targetHourly', money);
    if (errors.length) return { valid: false, errors: errors };
    var f = 1 - v.packageSharePct / 100 * v.packageDiscountPct / 100, avg = v.price * f, cp = v.cancelPct / 100, rec = v.recoveredPct / 100;
    var given = v.lessonsPerWeek * (1 - cp), cancelled = v.lessonsPerWeek * cp, hoursTaught = given * v.lessonHours;
    var lessonRev = given * avg, feeRev = cancelled * avg * rec, rev = lessonRev + feeRev, kmPer = v.kmPerLesson * v.costPerKm, kmCost = given * kmPer;
    var fixedMonthly = v.insuranceMonthly + v.leaseMonthly + v.dualControlMonthly, fixedWeekly = fixedMonthly * 12 / v.weeksPerYear;
    var profit = rev - kmCost - fixedWeekly, wm = v.weeksPerYear / 12;
    var contrib = (1 - cp) * (avg - kmPer) + cp * avg * rec, be = contrib > 0 ? fixedWeekly / contrib : null;
    var denom = v.lessonsPerWeek * ((1 - cp) + cp * rec) * f, needP = denom > 0 ? (v.targetHourly * hoursTaught + kmCost + fixedWeekly) / denom : null;
    return { valid: true, errors: [], inputs: v, avgPrice: c(avg), lessonsGiven: c(given), lessonsCancelled: c(cancelled), hoursTaught: c(hoursTaught),
      lessonRevenue: c(lessonRev), feeRevenue: c(feeRev), lostRevenue: c(cancelled * avg * (1 - rec)), discountCost: c(given * (v.price - avg)),
      weeklyRevenue: c(rev), monthlyRevenue: c(rev * wm), annualRevenue: c(rev * v.weeksPerYear),
      utilisationPct: c(hoursTaught / v.hoursAvailable * 100), bookedHours: c(v.lessonsPerWeek * v.lessonHours), overbooked: v.lessonsPerWeek * v.lessonHours > v.hoursAvailable + 1e-9,
      kmPerWeek: c(given * v.kmPerLesson), kmCostWeekly: c(kmCost), kmCostPerLesson: c(kmPer), fixedMonthly: c(fixedMonthly), fixedWeekly: c(fixedWeekly),
      vehicleCostPerLesson: c(kmPer + (given > 0 ? fixedWeekly / given : 0)),
      weeklyProfit: c(profit), monthlyProfit: c(profit * wm), annualProfit: c(profit * v.weeksPerYear), isLoss: profit < -0.005,
      profitPerLesson: given > 0 ? c(profit / given) : null, profitPerHour: hoursTaught > 0 ? c(profit / hoursTaught) : null,
      breakEvenLessons: be === null ? null : c(be), breakEvenWhole: be === null ? null : Math.ceil(be - 1e-9),
      priceForTarget: needP === null ? null : c(needP), targetMet: hoursTaught > 0 && profit / hoursTaught >= v.targetHourly - 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DrivingLessonCalc = api;
})(this);
