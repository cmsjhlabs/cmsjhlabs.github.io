(function (root) {
  // Recording studio room rate and utilisation (an estimate).
  //   booked hours = bookable hours per month x utilisation %
  //   average rate = hourly rate x (1 - block share % x block discount %)   (day and block bookings sold at a discount)
  //   room revenue = booked hours x average rate; sessions = booked hours / average session length
  //   gear hire revenue = sessions x gear hire add-on per session; revenue = room revenue + gear hire revenue
  //   engineer cost = booked hours x engineer share % x engineer pay per hour
  //   fixed costs = rent + power + insurance + gear payments; profit = revenue - engineer cost - fixed costs
  //   contribution per booked hour = average rate + gear hire per session / session length - engineer share % x engineer pay
  //   break-even utilisation = fixed costs / contribution per booked hour / bookable hours
  //   hourly rate needed = (target profit + fixed costs + engineer cost - gear hire revenue) / (booked hours x (1 - block share % x block discount %))
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100) / 100; }
  var DEFAULTS = { bookableHours: 200, utilisationPct: 45, hourlyRate: 60, blockSharePct: 40, blockDiscountPct: 20, sessionHours: 5,
    engineerPay: 30, engineerSharePct: 50, gearHire: 25, rent: 2500, power: 300, insurance: 150, gearPayments: 400, targetProfit: 2000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('bookableHours', function (x) { return x > 0 && x <= 744; }, true); get('utilisationPct', pct, true); get('hourlyRate', money, true);
    get('blockSharePct', pct); get('blockDiscountPct', pct); get('sessionHours', function (x) { return x > 0 && x <= 24; }, true);
    get('engineerPay', money); get('engineerSharePct', pct); get('gearHire', money);
    get('rent', money); get('power', money); get('insurance', money); get('gearPayments', money); get('targetProfit', money);
    if (errors.length) return { valid: false, errors: errors };
    var factor = 1 - v.blockSharePct / 100 * v.blockDiscountPct / 100, booked = v.bookableHours * v.utilisationPct / 100, avg = v.hourlyRate * factor;
    var room = booked * avg, sessions = booked / v.sessionHours, gear = sessions * v.gearHire, revenue = room + gear;
    var engHr = v.engineerSharePct / 100 * v.engineerPay, eng = booked * engHr, fixed = v.rent + v.power + v.insurance + v.gearPayments;
    var profit = revenue - eng - fixed, contrib = avg + v.gearHire / v.sessionHours - engHr;
    var beHours = contrib > 0 ? fixed / contrib : null, bePct = beHours == null ? null : beHours / v.bookableHours * 100;
    var rateNeeded = booked > 0 && factor > 0 ? Math.max(0, (v.targetProfit + fixed + eng - gear) / (booked * factor)) : null;
    return { valid: true, errors: [], inputs: v, bookedHours: h(booked), averageRate: c(avg), roomRevenue: c(room), sessions: h(sessions), gearRevenue: c(gear),
      revenue: c(revenue), engineerCost: c(eng), fixedCosts: c(fixed), profit: c(profit), profitPerHour: booked > 0 ? c(profit / booked) : null,
      contributionPerHour: c(contrib), breakEvenHours: beHours == null ? null : h(beHours), breakEvenPct: bePct == null ? null : c(bePct),
      breakEvenReachable: bePct != null && bePct <= 100, rateNeeded: c(rateNeeded), isLoss: profit < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RecordingStudioCalc = api;
})(this);
