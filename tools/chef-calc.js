(function (root) {
  // Private chef event price and food cost (an estimate from the figures entered).
  //   food cost = guests x courses x food cost per guest per course;  groceries charged = food cost x (1 + grocery markup %)
  //   chef labour = (prep + cook + clean-up hours) x chef rate;  assistant charged = assistant hours x charge rate, paid = hours x pay rate
  //   travel charged = km x charge per km, travel cost = km x vehicle cost per km;  equipment hire passed on at cost
  //   service fee = per person x guests, or a flat fee
  //   total price = groceries charged + chef labour + assistant charged + travel charged + equipment hire + service fee;  price per guest = total / guests
  //   food cost % = food cost / total price;  costs = food cost + assistant pay + travel cost + equipment hire;  profit = total - costs
  //   your hours = prep + cook + clean-up + travel hours;  profit per hour = profit / your hours
  //   price for a target food cost % = food cost / target %
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { guests: 10, courses: 4, foodPerCourse: 9, groceryMarkupPct: 20, prepHours: 5, cookHours: 4, cleanHours: 1.5, travelHours: 1, chefRate: 60,
    assistantHours: 5, assistantRate: 40, assistantPay: 28, km: 50, kmRate: 0.9, kmCost: 0.6, equipmentHire: 120, feeModel: 'person', feePerPerson: 15, feeFlat: 200, targetFoodPct: 25 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 200; };
    get('guests', function (x) { return x >= 1 && x <= 10000 && Math.floor(x) === x; }, true); get('courses', function (x) { return x >= 1 && x <= 30 && Math.floor(x) === x; }, true);
    get('foodPerCourse', money); get('groceryMarkupPct', function (x) { return x >= 0 && x <= 1000; });
    get('prepHours', hrs); get('cookHours', hrs); get('cleanHours', hrs); get('travelHours', hrs); get('chefRate', money);
    get('assistantHours', hrs); get('assistantRate', money); get('assistantPay', money);
    get('km', function (x) { return x >= 0 && x <= 1e5; }); get('kmRate', money); get('kmCost', money); get('equipmentHire', money);
    get('feePerPerson', money); get('feeFlat', money); get('targetFoodPct', function (x) { return x > 0 && x <= 100; });
    var model = input.feeModel || 'person'; if (model !== 'person' && model !== 'flat') errors.push('feeModel');
    if (errors.length) return { valid: false, errors: errors };
    var food = v.guests * v.courses * v.foodPerCourse, groceries = food * (1 + v.groceryMarkupPct / 100), chefHours = v.prepHours + v.cookHours + v.cleanHours;
    var labour = chefHours * v.chefRate, asstCharge = v.assistantHours * v.assistantRate, asstPay = v.assistantHours * v.assistantPay;
    var travelCharge = v.km * v.kmRate, travelCost = v.km * v.kmCost, fee = model === 'person' ? v.feePerPerson * v.guests : v.feeFlat;
    var total = groceries + labour + asstCharge + travelCharge + v.equipmentHire + fee, costs = food + asstPay + travelCost + v.equipmentHire, profit = total - costs;
    var hours = chefHours + v.travelHours, target = food / (v.targetFoodPct / 100);
    return { valid: true, errors: [], inputs: v, feeModel: model, foodCost: c(food), foodPerGuest: c(food / v.guests), groceries: c(groceries), groceryMarkup: c(groceries - food),
      chefHours: c(chefHours), labour: c(labour), assistantCharge: c(asstCharge), assistantCost: c(asstPay), travelCharge: c(travelCharge), travelCost: c(travelCost), fee: c(fee),
      total: c(total), perGuest: c(total / v.guests), foodPct: total > 0 ? c(food / total * 100) : null, costs: c(costs), profit: c(profit), isLoss: profit < -0.005,
      marginPct: total > 0 ? c(profit / total * 100) : null, hours: c(hours), profitPerHour: hours > 0 ? c(profit / hours) : null,
      targetTotal: c(target), targetPerGuest: c(target / v.guests), targetGap: c(target - total), targetCoversCosts: target >= costs - 0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChefCalc = api;
})(this);
