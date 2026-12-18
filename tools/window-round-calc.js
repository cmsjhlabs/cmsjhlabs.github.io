(function (root) {
  // Window cleaning round value and profit (an estimate from the figures entered).
  //   cleans due per week = customers / frequency (weeks);  cleans done = due x (1 - skipped/not-home %)
  //   billed per week = cleans done x average price;  collected = billed x (1 - payment default %)
  //   working days per week = cleans done / cleans per day
  //   revenue per day = cleans per day x price x (1 - default %);  revenue per hour = revenue per day / hours per day
  //   cost per day = travel km x cost per km + cleans per day x consumables per clean + helper pay per day
  //   weekly profit = collected - working days x cost per day;  monthly = weekly x 52 / 12 - other fixed costs per month
  //   round value per year = collected per week x 52;  monthly revenue = round value per year / 12
  //   round sale value = sale multiple x monthly revenue (collected)
  //   customers for a target monthly profit = (target + fixed) / profit per customer per month, where
  //       profit per customer per month = (1 - skipped %) x (price x (1 - default %) - cost per day / cleans per day) x 52 / 12 / frequency
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { customers: 400, price: 20, frequencyWeeks: 4, cleansPerDay: 25, hoursPerDay: 7, kmPerDay: 40, costPerKm: 0.3, consumablesPerClean: 0.4,
    helperPerDay: 0, skippedPct: 5, defaultPct: 2, fixedMonthly: 400, saleMultiple: 10, targetProfit: 10000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('customers', function (x) { return x > 0 && x <= 1e6 && Math.floor(x) === x; }, true); get('price', function (x) { return x > 0 && x <= 1e6; }, true);
    get('frequencyWeeks', function (x) { return x > 0 && x <= 52; }, true); get('cleansPerDay', function (x) { return x > 0 && x <= 1000; }, true);
    get('hoursPerDay', function (x) { return x > 0 && x <= 24; }, true); get('kmPerDay', function (x) { return x >= 0 && x <= 5000; });
    get('costPerKm', money); get('consumablesPerClean', money); get('helperPerDay', money);
    get('skippedPct', function (x) { return x >= 0 && x < 100; }); get('defaultPct', function (x) { return x >= 0 && x < 100; });
    get('fixedMonthly', money); get('saleMultiple', function (x) { return x >= 0 && x <= 120; }); get('targetProfit', function (x) { return x >= 0 && x <= 1e9; });
    if (errors.length) return { valid: false, errors: errors };
    var sk = v.skippedPct / 100, df = v.defaultPct / 100, due = v.customers / v.frequencyWeeks, done = due * (1 - sk);
    var billed = done * v.price, collected = billed * (1 - df), days = done / v.cleansPerDay;
    var dayCost = v.kmPerDay * v.costPerKm + v.cleansPerDay * v.consumablesPerClean + v.helperPerDay, perClean = dayCost / v.cleansPerDay;
    var weekly = collected - days * dayCost, year = collected * 52, wm = 52 / 12, monthly = weekly * wm - v.fixedMonthly;
    var revDay = v.cleansPerDay * v.price * (1 - df), perCust = (1 - sk) * (v.price * (1 - df) - perClean) * wm / v.frequencyWeeks;
    var need = perCust > 0 ? Math.ceil((v.targetProfit + v.fixedMonthly) / perCust - 1e-9) : null;
    return { valid: true, errors: [], inputs: v, cleansDue: c(due), cleansDone: c(done), skippedPerWeek: c(due - done), billedWeekly: c(billed), collectedWeekly: c(collected),
      defaultLossWeekly: c(billed - collected), skippedLossYear: c((due - done) * v.price * 52), workDays: c(days), overFullWeek: days > 6 + 1e-9,
      revenuePerDay: c(revDay), revenuePerHour: c(revDay / v.hoursPerDay), costPerDay: c(dayCost), costPerClean: c(perClean), profitPerDay: c(revDay - dayCost),
      weeklyCosts: c(days * dayCost), weeklyProfit: c(weekly), roundValueYear: c(year), monthlyRevenue: c(year / 12), monthlyCosts: c(days * dayCost * wm + v.fixedMonthly),
      monthlyProfit: c(monthly), isLoss: monthly < -0.005, marginPct: year > 0 ? c(monthly / (year / 12) * 100) : null,
      saleValue: c(v.saleMultiple * year / 12), profitPerCustomerMonth: c(perCust), customersForTarget: need, targetMet: monthly >= v.targetProfit - 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WindowRoundCalc = api;
})(this);
