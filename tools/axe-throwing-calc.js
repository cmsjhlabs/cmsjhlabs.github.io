(function (root) {
  // Axe throwing lane utilisation and profit (an estimate). A month is 52 / 12 weeks.
  //   open lane hours = lanes x open hours per week x 52 / 12; booked lane hours = open lane hours x utilisation %
  //   price mix = 1 + party % x party uplift % + corporate % x corporate uplift %   (the rest are standard bookings)
  //   booking value per lane hour = guests per booking x price per guest per hour x price mix
  //   played hours = booked x (1 - no-show %); no-show hours = booked x no-show %
  //   ticket revenue = played x booking value; no-show fees = no-show hours x booking value x fee kept %
  //   add-on sales = played x guests x add-on spend; add-on cost = add-on sales x (1 - add-on margin %)
  //   coach pay = booked hours / lanes per coach x coach pay per hour (coaches are rostered for no-shows too)
  //   consumables = played hours x consumables per lane hour
  //   profit = revenue - add-on cost - coach pay - consumables - fixed monthly costs
  //   break-even utilisation = fixed costs / (open lane hours x contribution per booked lane hour)
  //   price per guest needed = solves profit = target with every other input held
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var WPM = 52 / 12;
  var DEFAULTS = { lanes: 6, hoursPerWeek: 48, utilPct: 25, groupSize: 4, pricePerGuest: 25, partyPct: 25, partyUpliftPct: 20, corporatePct: 15,
    corporateUpliftPct: 35, addOnSpend: 8, addOnMarginPct: 60, coachPay: 28, lanesPerCoach: 2, consumables: 3, noShowPct: 5, noShowKeptPct: 50,
    fixedCosts: 22000, targetProfit: 15000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, dflt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = dflt || 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('lanes', function (x) { return x > 0 && x <= 200; }, true); get('hoursPerWeek', function (x) { return x > 0 && x <= 168; }, true);
    get('utilPct', pct, true); get('groupSize', function (x) { return x > 0 && x <= 100; }, true); get('pricePerGuest', money, true);
    get('partyPct', pct); get('partyUpliftPct', function (x) { return x >= 0 && x <= 500; }); get('corporatePct', pct); get('corporateUpliftPct', function (x) { return x >= 0 && x <= 500; });
    get('addOnSpend', money); get('addOnMarginPct', pct); get('coachPay', money); get('lanesPerCoach', function (x) { return x > 0 && x <= 200; }, false, 1);
    get('consumables', money); get('noShowPct', pct); get('noShowKeptPct', pct); get('fixedCosts', money); get('targetProfit', function (x) { return x >= -1e7 && x <= 1e7; });
    if (errors.length === 0 && v.partyPct + v.corporatePct > 100) errors.push('corporatePct');
    if (errors.length) return { valid: false, errors: errors };
    var open = v.lanes * v.hoursPerWeek * WPM, booked = open * v.utilPct / 100, ns = v.noShowPct / 100, kept = v.noShowKeptPct / 100;
    var mix = 1 + v.partyPct / 100 * v.partyUpliftPct / 100 + v.corporatePct / 100 * v.corporateUpliftPct / 100;
    var perLane = v.groupSize * v.pricePerGuest * mix, played = booked * (1 - ns), noShowH = booked * ns;
    var tickets = played * perLane, noShowFees = noShowH * perLane * kept, addOnSales = played * v.groupSize * v.addOnSpend;
    var addOnCost = addOnSales * (1 - v.addOnMarginPct / 100), coach = booked / v.lanesPerCoach * v.coachPay, cons = played * v.consumables;
    var revenue = tickets + noShowFees + addOnSales, profit = revenue - addOnCost - coach - cons - v.fixedCosts;
    // contribution per booked lane hour, split into the part that scales with price per guest and the rest
    var priceK = v.groupSize * mix * ((1 - ns) + ns * kept);
    var other = (1 - ns) * (v.groupSize * v.addOnSpend * v.addOnMarginPct / 100 - v.consumables) - v.coachPay / v.lanesPerCoach;
    var contrib = v.pricePerGuest * priceK + other;
    var beUtil = contrib > 0 ? v.fixedCosts / (open * contrib) * 100 : null;
    var priceNeed = booked > 0 && priceK > 0 ? Math.max(0, ((v.targetProfit + v.fixedCosts) / booked - other) / priceK) : null;
    return { valid: true, errors: [], inputs: v, openHours: h(open), bookedHours: h(booked), playedHours: h(played), noShowHours: h(noShowH),
      mix: Math.round(mix * 1e4) / 1e4, perLaneHour: c(perLane), tickets: c(tickets), noShowFees: c(noShowFees), addOnSales: c(addOnSales), addOnCost: c(addOnCost),
      coach: c(coach), consumables: c(cons), revenue: c(revenue), profit: c(profit),
      revenuePerBooked: booked > 0 ? c(revenue / booked) : null, revenuePerOpen: c(revenue / open), contribution: c(contrib),
      breakEvenUtil: beUtil == null ? null : h(beUtil), breakEvenReachable: beUtil != null && beUtil <= 100,
      priceNeeded: priceNeed == null ? null : c(priceNeed),
      partyPrice: c(v.pricePerGuest * (1 + v.partyUpliftPct / 100)), corporatePrice: c(v.pricePerGuest * (1 + v.corporateUpliftPct / 100)) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AxeThrowingCalc = api;
})(this);
