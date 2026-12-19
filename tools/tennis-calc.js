(function (root) {
  // Tennis coaching lesson price and court hire, per week and per term (an estimate from the figures entered). Each lesson is one hour on one court.
  //   pack factor = 1 - share of lessons sold in packs x pack discount %
  //   private revenue per lesson = private rate x pack factor;  group revenue per lesson = group rate per player x players x pack factor
  //   lessons run = booked lessons x (1 - rain-out %)  (rained-out lessons earn nothing and cost nothing)
  //   weekly revenue = (private hours x private revenue + group hours x group revenue) x (1 - rain-out %)
  //   cost per lesson hour = court hire + coach pay + balls and equipment;  weekly costs = lessons run x cost per hour
  //   profit per coaching hour = weekly profit / lessons run;  term profit = weekly profit x term weeks;  court hire % = court hire / revenue
  //   private rate needed = (target hourly profit + cost per hour) / pack factor;  group rate needed per player = the same / players
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { privateRate: 70, privateHours: 10, groupRate: 20, groupPlayers: 4, groupHours: 6, courtHirePerHour: 15, coachPayPerHour: 0,
    ballsPerLesson: 2, packDiscountPct: 10, packSharePct: 50, rainOutPct: 8, termWeeks: 10, targetHourlyProfit: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; }, hrs = function (x) { return x >= 0 && x <= 168; };
    get('privateRate', money); get('privateHours', hrs); get('groupRate', money);
    get('groupPlayers', function (x) { return x >= 0 && x <= 50 && Math.floor(x) === x; }); get('groupHours', hrs);
    get('courtHirePerHour', money); get('coachPayPerHour', money); get('ballsPerLesson', money); get('packDiscountPct', pct); get('packSharePct', pct);
    get('rainOutPct', function (x) { return x >= 0 && x < 100; }); get('termWeeks', function (x) { return x >= 0 && x <= 60; }); get('targetHourlyProfit', money);
    if (errors.length) return { valid: false, errors: errors };
    if (v.privateHours + v.groupHours <= 0) return { valid: false, errors: ['privateHours'] };
    var pack = 1 - v.packSharePct / 100 * v.packDiscountPct / 100, run = 1 - v.rainOutPct / 100;
    var priv = v.privateRate * pack, grp = v.groupRate * v.groupPlayers * pack, cost = v.courtHirePerHour + v.coachPayPerHour + v.ballsPerLesson;
    var hours = (v.privateHours + v.groupHours) * run, rev = (v.privateHours * priv + v.groupHours * grp) * run, costs = hours * cost, profit = rev - costs;
    var court = hours * v.courtHirePerHour, need = (v.targetHourlyProfit + cost) / pack;
    return { valid: true, errors: [], inputs: v,
      packFactor: pack, privateRevenue: c(priv), groupRevenue: c(grp), costPerHour: c(cost), privateProfit: c(priv - cost), groupProfit: c(grp - cost),
      hoursRun: c(hours), rainedOut: c(v.privateHours + v.groupHours - hours), weeklyRevenue: c(rev), weeklyCosts: c(costs), courtHire: c(court),
      weeklyProfit: c(profit), isLoss: profit < -0.005, profitPerHour: c(profit / hours), termProfit: c(profit * v.termWeeks), termRevenue: c(rev * v.termWeeks),
      courtPct: rev > 0 ? c(court / rev * 100) : null, marginPct: rev > 0 ? c(profit / rev * 100) : null,
      privateRateNeeded: c(need), groupRateNeeded: v.groupPlayers > 0 ? c(need / v.groupPlayers) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TennisCalc = api;
})(this);
