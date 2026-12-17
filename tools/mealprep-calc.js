(function (root) {
  // Meal prep pricing and food cost (weekly subscription plans, up to 12 menu items):
  //   price per meal = plan price per week / meals per plan
  //   per item: cost per meal = ingredients + packaging per portion; food cost % = ingredients / price per meal;
  //             profit per meal before overheads = price per meal - cost per meal; lowest meal price for the target = ingredients / target %
  //   portions a week = sum of portions;  plans a week = portions / meals per plan;  weekly revenue = plans x plan price
  //   variable costs = ingredients + packaging + delivery (plans x delivery cost per plan)
  //   gross profit = revenue - variable costs;  fixed costs = labour hours x rate + kitchen rent;  net profit = gross profit - fixed costs
  //   cost per meal (all in) = all weekly costs / portions;  overall food cost % = ingredients / revenue
  //   break-even subscribers = fixed costs / (plan price - variable cost per plan), rounded up to a whole subscriber
  //   minimum plan price for the target food cost % = average ingredients per meal x meals per plan / target %, rounded up to the cent
  // Money is rounded to the cent and percentages to 1 decimal place.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function up(x) { return Math.ceil(x * 100 - 1e-7) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var MAX = 12;
  var DEFAULTS = { planPrice: 75, meals: 5, delivery: 3, hours: 30, rate: 25, rent: 300, targetPct: 30, items: [
    { name: 'Chicken rice bowl', ingredients: 3.8, packaging: 0.45, portions: 60 },
    { name: 'Beef chilli', ingredients: 4.2, packaging: 0.45, portions: 50 },
    { name: 'Salmon and greens', ingredients: 5.6, packaging: 0.45, portions: 40 },
    { name: 'Vegetable curry', ingredients: 2.4, packaging: 0.45, portions: 50 }] };
  function isBlankRow(it) { return ['name', 'ingredients', 'packaging', 'portions'].every(function (k) { return blank(it[k]); }); }
  function calculate(input) {
    input = input || {}; var errors = [];
    function field(k, lo, hi, req, whole) {
      var v = num(input[k]); if (v === null) { if (req) errors.push({ index: null, field: k }); return req ? NaN : 0; }
      if (!(v >= lo && v <= hi) || (whole && v !== Math.floor(v))) { errors.push({ index: null, field: k }); return NaN; } return v;
    }
    var planPrice = field('planPrice', 0.01, 1e6, true), meals = field('meals', 1, 100, true, true), delivery = field('delivery', 0, 1e5),
      hours = field('hours', 0, 1000), rate = field('rate', 0, 1e5), rent = field('rent', 0, 1e7), target = field('targetPct', 1, 100, true);
    var list = (input.items || []).slice(0, MAX), rows = [];
    list.forEach(function (it, i) {
      it = it || {}; if (isBlankRow(it)) return;
      var bad = [], ing = num(it.ingredients), pack = num(it.packaging), portions = num(it.portions);
      if (ing === null || !(ing >= 0 && ing <= 1e5)) bad.push('ingredients');
      if (pack !== null && !(pack >= 0 && pack <= 1e5)) bad.push('packaging');
      if (portions === null || !(portions >= 0 && portions <= 1e5 && portions === Math.floor(portions))) bad.push('portions');
      if (bad.length) { bad.forEach(function (f) { errors.push({ index: i, field: f }); }); return; }
      rows.push({ index: i, name: blank(it.name) ? 'Item ' + (i + 1) : String(it.name).trim(), ingredients: c(ing), packaging: c(pack || 0), portions: portions });
    });
    if (errors.length) return { valid: false, errors: errors, rows: rows };
    if (!rows.length) return { valid: false, errors: [{ index: null, field: 'items' }], rows: rows };
    var portions = rows.reduce(function (s, r) { return s + r.portions; }, 0);
    if (!portions) return { valid: false, errors: [{ index: null, field: 'portions' }], rows: rows };
    var perMeal = planPrice / meals, t = target / 100, ingW = 0, packW = 0;
    rows.forEach(function (r) {
      r.costPerMeal = c(r.ingredients + r.packaging); r.foodPct = r1(r.ingredients / perMeal * 100); r.overTarget = r.ingredients / perMeal > t + 1e-9;
      r.profitPerMeal = c(perMeal - r.ingredients - r.packaging); r.minMealPrice = up(r.ingredients / t);
      r.weeklyIngredients = c(r.ingredients * r.portions); r.weeklyPackaging = c(r.packaging * r.portions); r.revenue = c(perMeal * r.portions);
      ingW += r.ingredients * r.portions; packW += r.packaging * r.portions;
    });
    var plans = portions / meals, revenue = c(plans * planPrice), ingredients = c(ingW), packaging = c(packW), deliveryW = c(plans * delivery);
    var variable = c(ingredients + packaging + deliveryW), gross = c(revenue - variable), labour = c(hours * rate), fixed = c(labour + rent), net = c(gross - fixed);
    var varPerPlan = (ingW + packW) / portions * meals + delivery, contribution = planPrice - varPerPlan;
    var avgIng = ingW / portions;
    return { valid: true, errors: [], rows: rows, count: rows.length, planPrice: planPrice, meals: meals, perMeal: c(perMeal), targetPct: target,
      portions: portions, plans: Math.round(plans * 100) / 100, revenue: revenue, ingredients: ingredients, packaging: packaging, delivery: deliveryW,
      variable: variable, gross: gross, grossPct: revenue > 0 ? r1(gross / revenue * 100) : null, labour: labour, rent: c(rent), fixed: fixed, net: net, isLoss: net < 0,
      totalCost: c(variable + fixed), costPerMeal: c((variable + fixed) / portions), variablePerMeal: c((ingW + packW) / portions), avgIngredients: c(avgIng),
      foodPct: r1(ingW / revenue * 100), overTarget: ingW / revenue > t + 1e-9, overCount: rows.filter(function (r) { return r.overTarget && r.portions > 0; }).length,
      varPerPlan: c(varPerPlan), contribution: c(contribution), breakEven: contribution > 0 ? Math.max(0, Math.ceil(fixed / contribution - 1e-9)) : null,
      minPlanPrice: up(avgIng * meals / t) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MealPrepCalc = api;
})(this);
