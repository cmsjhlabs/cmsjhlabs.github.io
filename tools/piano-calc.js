(function (root) {
  // Piano tuner income and route (an estimate from the figures entered).
  //   day: revenue = tunings per day x price;  travel minutes = tunings x travel minutes per leg (one leg per tuning, counting the drive to the first client)
  //        hours = (tunings x minutes per tuning + travel minutes) / 60;  costs = km per day x cost per km + tunings x parts per job;  profit = revenue - costs
  //        revenue per hour (incl. travel) = day revenue / day hours;  profit per hour = day profit / day hours
  //   profit per tuning = price - parts per job - (km per day x cost per km) / tunings per day
  //   demand: visits due per month = client base / interval months;  booked per month = due x reminder response %
  //   capacity per month = tunings per day x working days / 12;  visits per month = the smaller of booked and capacity
  //   year: visits = visits per month x 12;  revenue = visits x price;  profit = visits x profit per tuning;  days needed per month = visits per month / tunings per day
  //   clients needed for a target income: visits needed per year = target / profit per tuning;
  //        clients needed = visits needed / ((12 / interval months) x response %), rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { tuningsPerDay: 5, pricePerTuning: 160, minutesPerTuning: 75, travelMinutes: 25, kmPerDay: 80, costPerKm: 0.6, partsPerJob: 8,
    workingDays: 220, clientBase: 600, intervalMonths: 12, responsePct: 60, targetIncome: 80000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, mins = function (x) { return x >= 0 && x <= 600; };
    get('tuningsPerDay', function (x) { return x > 0 && x <= 30; }, true); get('pricePerTuning', money);
    get('minutesPerTuning', function (x) { return x > 0 && x <= 600; }, true); get('travelMinutes', mins);
    get('kmPerDay', function (x) { return x >= 0 && x <= 5000; }); get('costPerKm', money); get('partsPerJob', money);
    get('workingDays', function (x) { return x > 0 && x <= 366; }, true);
    get('clientBase', function (x) { return x >= 0 && x <= 1e6 && Math.floor(x) === x; });
    get('intervalMonths', function (x) { return x > 0 && x <= 120; }, true); get('responsePct', function (x) { return x >= 0 && x <= 100; });
    get('targetIncome', money);
    if (errors.length) return { valid: false, errors: errors };
    var n = v.tuningsPerDay, dayRevenue = n * v.pricePerTuning, travelMin = n * v.travelMinutes, dayMinutes = n * v.minutesPerTuning + travelMin, dayHours = dayMinutes / 60;
    var kmCost = v.kmPerDay * v.costPerKm, parts = n * v.partsPerJob, dayCosts = kmCost + parts, dayProfit = dayRevenue - dayCosts;
    var perTuning = v.pricePerTuning - v.partsPerJob - kmCost / n;
    var due = v.clientBase / v.intervalMonths, booked = due * v.responsePct / 100, capacity = n * v.workingDays / 12, visits = Math.min(booked, capacity);
    var yearVisits = visits * 12, yearRevenue = yearVisits * v.pricePerTuning, yearProfit = yearVisits * perTuning;
    var visitsPerClient = 12 / v.intervalMonths * v.responsePct / 100, needVisits = perTuning > 0 ? v.targetIncome / perTuning : null;
    var clientsNeeded = needVisits === null || visitsPerClient <= 0 ? null : Math.ceil(needVisits / visitsPerClient - 1e-9);
    return { valid: true, errors: [], inputs: v,
      dayRevenue: c(dayRevenue), travelMinutesDay: c(travelMin), dayMinutes: c(dayMinutes), dayHours: c(dayHours), kmCost: c(kmCost), partsDay: c(parts), dayCosts: c(dayCosts), dayProfit: c(dayProfit),
      revenuePerHour: c(dayRevenue / dayHours), profitPerHour: c(dayProfit / dayHours), travelPct: c(travelMin / dayMinutes * 100), profitPerTuning: c(perTuning), isLoss: perTuning < -0.005,
      dueMonth: c(due), bookedMonth: c(booked), capacityMonth: c(capacity), visitsMonth: c(visits), overCapacity: booked > capacity + 1e-9,
      utilisationPct: c(visits / capacity * 100), spareMonth: c(capacity - visits), daysNeededMonth: c(visits / n),
      yearVisits: c(yearVisits), yearCapacity: c(capacity * 12), yearRevenue: c(yearRevenue), yearProfit: c(yearProfit), fullYearRevenue: c(dayRevenue * v.workingDays), fullYearProfit: c(dayProfit * v.workingDays),
      targetGap: c(v.targetIncome - yearProfit), visitsNeeded: needVisits === null ? null : c(needVisits), clientsNeeded: clientsNeeded,
      targetOverCapacity: needVisits !== null && needVisits > capacity * 12 + 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PianoCalc = api;
})(this);
