(function (root) {
  // Kayak and paddleboard hire: fleet utilisation, revenue and profit per craft, payback and season profit (an estimate).
  //   days run = days open x (1 - weather cancellation %);  utilisation = hours hired per craft per day / hours open per day
  //   hire revenue per craft = hours hired x hourly rate x days run (kayaks and boards each have their own rate)
  //   tours run = tours per week x days open / 7 x (1 - weather %);  tour profit = tours x (price x guests - guide pay)
  //   season profit = hire revenue + tour revenue - guide pay - repairs (per craft per year) - other season costs
  //   profit per craft = (hire revenue - repairs - other season costs) / craft count
  //   season months = days open / 30;  fleet payback months = purchase cost / (season profit / season months)
  //   payback by type = purchase cost per craft / ((hire revenue per craft - repairs per craft) / season months)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { kayaks: 10, kayakCost: 1200, kayakRate: 30, boards: 8, boardCost: 900, boardRate: 24, hoursOpen: 8, daysOpen: 140,
    hoursHired: 1.5, weatherPct: 15, repairsPerCraft: 60, seasonCosts: 35000, tourPrice: 70, tourGuests: 8, toursPerWeek: 3, guidePay: 120 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, count = function (x) { return x >= 0 && x <= 10000 && Math.floor(x) === x; };
    get('kayaks', count); get('kayakCost', money); get('kayakRate', money); get('boards', count); get('boardCost', money); get('boardRate', money);
    if (v.kayaks === 0 && v.boards === 0 && errors.indexOf('kayaks') < 0) errors.push('kayaks');
    get('hoursOpen', function (x) { return x > 0 && x <= 24; }, true); get('daysOpen', function (x) { return x >= 1 && x <= 366; }, true);
    get('hoursHired', function (x) { return x >= 0 && (!(v.hoursOpen > 0) || x <= v.hoursOpen + 1e-9); });
    get('weatherPct', function (x) { return x >= 0 && x < 100; }); get('repairsPerCraft', money); get('seasonCosts', money);
    get('tourPrice', money); get('tourGuests', function (x) { return x >= 0 && x <= 1000; }); get('toursPerWeek', function (x) { return x >= 0 && x <= 100; }); get('guidePay', money);
    if (errors.length) return { valid: false, errors: errors };
    var run = 1 - v.weatherPct / 100, daysRun = v.daysOpen * run, craft = v.kayaks + v.boards, months = v.daysOpen / 30;
    var kRev = v.hoursHired * v.kayakRate * daysRun, bRev = v.hoursHired * v.boardRate * daysRun, hire = v.kayaks * kRev + v.boards * bRev;
    var tours = v.toursPerWeek * v.daysOpen / 7 * run, tourRev = tours * v.tourPrice * v.tourGuests, guide = tours * v.guidePay, tourProfit = tourRev - guide;
    var repairs = craft * v.repairsPerCraft, profit = hire + tourProfit - repairs - v.seasonCosts, purchase = v.kayaks * v.kayakCost + v.boards * v.boardCost;
    var kNet = kRev - v.repairsPerCraft, bNet = bRev - v.repairsPerCraft;
    function pay(cost, net) { return net > 0 ? c(cost * months / net) : null; }
    return { valid: true, errors: [], inputs: v,
      craft: craft, daysRun: c(daysRun), weatherDaysLost: c(v.daysOpen - daysRun), seasonMonths: c(months),
      utilisationPct: c(v.hoursHired / v.hoursOpen * 100), seasonUtilisationPct: c(v.hoursHired * daysRun / (v.hoursOpen * v.daysOpen) * 100),
      kayakRevenue: c(kRev), boardRevenue: c(bRev), hireRevenue: c(hire), revenuePerCraft: c(hire / craft),
      tours: c(tours), tourRevenue: c(tourRev), guideCost: c(guide), tourProfit: c(tourProfit),
      repairs: c(repairs), totalRevenue: c(hire + tourRev), seasonProfit: c(profit), isLoss: profit < -0.005,
      profitPerCraft: c((hire - repairs - v.seasonCosts) / craft), purchaseCost: c(purchase),
      kayakPayback: v.kayaks > 0 ? pay(v.kayakCost, kNet) : null, boardPayback: v.boards > 0 ? pay(v.boardCost, bNet) : null,
      fleetPayback: profit > 0 ? c(purchase * months / profit) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KayakCalc = api;
})(this);
