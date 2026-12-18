(function (root) {
  // Vet clinic consult price and vet utilisation (an estimate from the figures entered).
  //   cost per consult = consult minutes / 60 x (vet hourly cost + overhead per vet hour) + nurse minutes / 60 x nurse hourly cost + consumables
  //   consult price for a target margin = cost / (1 - target margin %);  margin per consult = price - cost
  //   utilisation % = booked vet hours / available vet hours;  booked consults per month = booked hours x 60 / consult minutes
  //   no-shows per month = booked consults x no-show %;  revenue lost to no-shows = no-shows x consult price
  //   consult revenue per month = (booked consults - no-shows) x consult price;  revenue per available vet hour = consult revenue / available hours
  //   cost of empty hours = (available - booked hours) x (vet hourly cost + overhead per hour)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { consultMinutes: 15, vetHourlyCost: 90, nurseMinutes: 12, nurseHourlyCost: 40, consumables: 6, overheadPerHour: 120, targetMarginPct: 30,
    availableHours: 140, bookedHours: 112, noShowPct: 6 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, hours = function (x) { return x >= 0 && x <= 10000; };
    get('consultMinutes', function (x) { return x > 0 && x <= 480; }, true); get('vetHourlyCost', money);
    get('nurseMinutes', function (x) { return x >= 0 && x <= 480; }); get('nurseHourlyCost', money); get('consumables', money); get('overheadPerHour', money);
    get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    get('availableHours', function (x) { return x > 0 && x <= 10000; }, true); get('bookedHours', hours); get('noShowPct', function (x) { return x >= 0 && x <= 100; });
    if (errors.length) return { valid: false, errors: errors };
    if (v.bookedHours > v.availableHours) return { valid: false, errors: ['bookedHours'] };
    var vet = v.consultMinutes / 60 * v.vetHourlyCost, over = v.consultMinutes / 60 * v.overheadPerHour, nurse = v.nurseMinutes / 60 * v.nurseHourlyCost;
    var cost = vet + over + nurse + v.consumables, price = cost / (1 - v.targetMarginPct / 100);
    var booked = v.bookedHours * 60 / v.consultMinutes, ns = booked * v.noShowPct / 100, seen = booked - ns, rev = seen * price;
    return { valid: true, errors: [], inputs: v,
      vetCost: c(vet), overheadCost: c(over), nurseCost: c(nurse), costPerConsult: c(cost), consultPrice: c(price), marginPerConsult: c(price - cost),
      pricePerHour: c(price * 60 / v.consultMinutes), utilisationPct: c(v.bookedHours / v.availableHours * 100), emptyHours: c(v.availableHours - v.bookedHours),
      emptyHoursCost: c((v.availableHours - v.bookedHours) * (v.vetHourlyCost + v.overheadPerHour)),
      bookedConsults: c(booked), noShows: c(ns), seenConsults: c(seen), lostToNoShows: c(ns * price), monthRevenue: c(rev), monthMargin: c(seen * (price - cost) - ns * (vet + over + nurse)),
      revenuePerAvailableHour: c(rev / v.availableHours), fullRevenue: c(v.availableHours * 60 / v.consultMinutes * (1 - v.noShowPct / 100) * price) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VetCalc = api;
})(this);
