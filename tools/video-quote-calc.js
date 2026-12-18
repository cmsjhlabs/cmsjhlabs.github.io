(function (root) {
  // Videography quote and effective hourly rate (an estimate from the figures entered).
  //   shoot = shoot days x day rate;  crew charged = crew days x crew day rate;  crew cost = crew days x crew day cost
  //   edit = edit hours x edit rate;  colour and audio = hours x rate
  //   extra revision rounds = max(0, rounds expected - rounds included);  revision charge = extra rounds x rate per extra round
  //   quote ex tax = shoot + crew charged + edit + colour and audio + travel charged + extras charged + revision charge
  //   costs = crew cost + gear depreciation per shoot day x shoot days + travel cost + extras cost
  //   profit = quote ex tax - costs (what your own time earns);  margin = profit / quote ex tax
  //   your hours = shoot days x hours per shoot day + edit + colour and audio + rounds expected x hours per round + other hours
  //   effective hourly rate = profit / your hours
  //   quote for a target hourly rate = costs + target x your hours;  day rate needed = (that quote - the rest of the quote) / shoot days
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { shootDays: 2, dayRate: 1400, shootDayHours: 10, crewDays: 2, crewRate: 650, crewCost: 450, editHours: 28, editRate: 95,
    colourHours: 6, colourRate: 110, gearPerDay: 120, travelCharge: 180, travelCost: 140, extrasCharge: 250, extrasCost: 150,
    revisionsIncluded: 2, revisionsExpected: 3, revisionHours: 3, revisionRate: 250, otherHours: 8, taxPct: 10, targetHourly: 110 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, days = function (x) { return x >= 0 && x <= 365; }, hrs = function (x) { return x >= 0 && x <= 10000; },
      whole = function (x) { return x >= 0 && x <= 100 && Math.floor(x) === x; };
    get('shootDays', days); get('dayRate', money); get('shootDayHours', function (x) { return x >= 0 && x <= 24; });
    get('crewDays', days); get('crewRate', money); get('crewCost', money); get('editHours', hrs); get('editRate', money);
    get('colourHours', hrs); get('colourRate', money); get('gearPerDay', money); get('travelCharge', money); get('travelCost', money);
    get('extrasCharge', money); get('extrasCost', money); get('revisionsIncluded', whole); get('revisionsExpected', whole);
    get('revisionHours', function (x) { return x >= 0 && x <= 1000; }); get('revisionRate', money); get('otherHours', hrs);
    get('taxPct', function (x) { return x >= 0 && x <= 100; }); get('targetHourly', money);
    if (!errors.length && v.shootDays * v.shootDayHours + v.editHours + v.colourHours + v.revisionsExpected * v.revisionHours + v.otherHours <= 0) errors.push('hours');
    if (errors.length) return { valid: false, errors: errors };
    var shoot = v.shootDays * v.dayRate, crew = v.crewDays * v.crewRate, crewCost = v.crewDays * v.crewCost, edit = v.editHours * v.editRate, colour = v.colourHours * v.colourRate;
    var extraRounds = Math.max(0, v.revisionsExpected - v.revisionsIncluded), revisions = extraRounds * v.revisionRate;
    var ex = shoot + crew + edit + colour + v.travelCharge + v.extrasCharge + revisions, tax = ex * v.taxPct / 100;
    var gear = v.gearPerDay * v.shootDays, costs = crewCost + gear + v.travelCost + v.extrasCost, profit = ex - costs;
    var shootHours = v.shootDays * v.shootDayHours, revHours = v.revisionsExpected * v.revisionHours;
    var hours = shootHours + v.editHours + v.colourHours + revHours + v.otherHours, need = costs + v.targetHourly * hours;
    return { valid: true, errors: [], inputs: v, shoot: c(shoot), crewCharge: c(crew), crewCostTotal: c(crewCost), crewMargin: c(crew - crewCost), edit: c(edit), colour: c(colour),
      extraRounds: extraRounds, revisionCharge: c(revisions), quoteEx: c(ex), tax: c(tax), quoteInc: c(ex + tax),
      gear: c(gear), costs: c(costs), profit: c(profit), isLoss: profit < -0.005, marginPct: ex > 0 ? c(profit / ex * 100) : null,
      shootHours: c(shootHours), revisionHoursTotal: c(revHours), hours: c(hours), effectiveHourly: c(profit / hours),
      targetQuote: c(need), targetGap: c(need - ex), meetsTarget: ex >= need - 0.005,
      dayRateNeeded: v.shootDays > 0 ? c(Math.max(0, (need - (ex - shoot)) / v.shootDays)) : null,
      editShare: c(edit / ex * 100 || 0) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VideoQuoteCalc = api;
})(this);
