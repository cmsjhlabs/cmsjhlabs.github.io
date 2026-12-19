(function (root) {
  // Pizzeria: cost per pizza, food cost % and profit per pizza for dine-in, pickup, own delivery and delivery-app orders (an estimate).
  //   food cost = dough ball + sauce + cheese grams / 1000 x cheese price per kg + up to 4 toppings
  //   food cost % = food cost / menu price
  //   dine-in profit = menu price - food cost - card fee (no box)
  //   pickup profit = menu price - food cost - box - card fee
  //   own delivery: driver cost per order = driver cost per order + cost per km x km; it and the delivery fee are shared by the pizzas in the order
  //     profit = menu price + fee share - food cost - box - card fee on (price + fee share) - driver cost share
  //   app delivery profit = app price x (1 - commission %) - food cost - box (the app collects payment, so no card fee)
  //   app price to match dine-in = (dine-in profit + food cost + box) / (1 - commission %)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { doughCost: 0.6, sauceCost: 0.3, cheeseGrams: 150, cheesePerKg: 12, top1: 0.8, top2: 0.5, top3: 0.3, top4: '', boxCost: 0.5,
    menuPrice: 20, cardFeePct: 1.5, appPrice: 22, appCommissionPct: 30, deliveryFee: 4, pizzasPerOrder: 2, driverPerOrder: 3, driverPerKm: 0.5, deliveryKm: 6 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, fee = function (x) { return x >= 0 && x < 100; };
    get('doughCost', money); get('sauceCost', money); get('cheeseGrams', function (x) { return x >= 0 && x <= 5000; }); get('cheesePerKg', money);
    get('top1', money); get('top2', money); get('top3', money); get('top4', money); get('boxCost', money);
    get('menuPrice', function (x) { return x > 0 && x <= 1e5; }, true); get('cardFeePct', fee); get('appPrice', money); get('appCommissionPct', fee);
    get('deliveryFee', money); get('pizzasPerOrder', function (x) { return x >= 1 && x <= 1000 && Math.floor(x) === x; }, true);
    get('driverPerOrder', money); get('driverPerKm', money); get('deliveryKm', function (x) { return x >= 0 && x <= 1000; });
    if (errors.length) return { valid: false, errors: errors };
    var cheese = v.cheeseGrams / 1000 * v.cheesePerKg, tops = v.top1 + v.top2 + v.top3 + v.top4, food = v.doughCost + v.sauceCost + cheese + tops;
    var card = v.cardFeePct / 100, comm = v.appCommissionPct / 100, appPrice = v.appPrice > 0 ? v.appPrice : v.menuPrice;
    var dine = v.menuPrice * (1 - card) - food, pickup = dine - v.boxCost;
    var driverOrder = v.driverPerOrder + v.driverPerKm * v.deliveryKm, driverShare = driverOrder / v.pizzasPerOrder, feeShare = v.deliveryFee / v.pizzasPerOrder;
    var own = (v.menuPrice + feeShare) * (1 - card) - food - v.boxCost - driverShare;
    var app = appPrice * (1 - comm) - food - v.boxCost, need = (dine + food + v.boxCost) / (1 - comm);
    return { valid: true, errors: [], inputs: v,
      cheeseCost: c(cheese), toppingsCost: c(tops), foodCost: c(food), costWithBox: c(food + v.boxCost), foodCostPct: c(food / v.menuPrice * 100),
      appFoodCostPct: appPrice > 0 ? c(food / appPrice * 100) : null, appPriceUsed: c(appPrice),
      cardFee: c(v.menuPrice * card), dineInProfit: c(dine), pickupProfit: c(pickup),
      driverPerOrderCost: c(driverOrder), driverPerPizza: c(driverShare), feePerPizza: c(feeShare), ownCardFee: c((v.menuPrice + feeShare) * card), ownDeliveryProfit: c(own),
      appCommission: c(appPrice * comm), appProfit: c(app), appPriceToMatch: c(need), appUpliftPct: c((need / v.menuPrice - 1) * 100),
      appGap: c(dine - app), isAppLoss: app < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PizzaCalc = api;
})(this);
