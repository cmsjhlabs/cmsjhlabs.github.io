(function (root) {
  // Coffee cup cost and price (an estimate from the figures entered).
  //   beans = grams per shot x shots x bean price per kg / 1000;  milk = ml x milk price per litre / 1000;  ingredients = beans + milk + syrup
  //   wastage = ingredients x wastage %;  packaging = cup + lid + sleeve
  //   fixed cost per cup = ingredients + wastage + packaging;  card fee = price x card fee %;  cost per cup = fixed cost + card fee
  //   margin per cup = price - cost per cup;  margin % = margin per cup / price
  //   price for a target margin % = fixed cost per cup / (1 - target % - card fee %)
  //   daily sales = price x cups per day;  daily cup costs = cost per cup x cups per day
  //   site fee = a fixed amount per day, or daily sales x site fee %
  //   daily profit = daily sales - daily cup costs - site fee - other daily costs
  //   break-even cups per day = (fixed site fee + other daily costs) / (margin per cup - price x site fee %), rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { gramsPerShot: 9, shots: 2, beanPricePerKg: 40, milkMl: 250, milkPerLitre: 1.6, syrup: 0.08, cupCost: 0.12, lidCost: 0.05, sleeveCost: 0.03,
    wastagePct: 5, price: 5, cardFeePct: 2, siteModel: 'day', siteFeeDay: 120, siteFeePct: 10, otherDaily: 100, cupsPerDay: 150, targetMarginPct: 70 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x < 100; };
    get('gramsPerShot', function (x) { return x >= 0 && x <= 100; }); get('shots', function (x) { return x >= 0 && x <= 10; });
    get('beanPricePerKg', money); get('milkMl', function (x) { return x >= 0 && x <= 2000; }); get('milkPerLitre', money); get('syrup', money);
    get('cupCost', money); get('lidCost', money); get('sleeveCost', money); get('wastagePct', pct);
    get('price', function (x) { return x > 0 && x <= 1e4; }, true); get('cardFeePct', pct);
    get('siteFeeDay', money); get('siteFeePct', pct); get('otherDaily', money);
    get('cupsPerDay', function (x) { return x > 0 && x <= 1e5; }, true); get('targetMarginPct', pct);
    var model = input.siteModel || 'day'; if (model !== 'day' && model !== 'pct') errors.push('siteModel');
    if (!errors.length && v.targetMarginPct + v.cardFeePct >= 100) errors.push('targetMarginPct');
    if (errors.length) return { valid: false, errors: errors };
    var beans = v.gramsPerShot * v.shots * v.beanPricePerKg / 1000, milk = v.milkMl * v.milkPerLitre / 1000, ingredients = beans + milk + v.syrup;
    var wastage = ingredients * v.wastagePct / 100, packaging = v.cupCost + v.lidCost + v.sleeveCost, fixed = ingredients + wastage + packaging;
    var card = v.price * v.cardFeePct / 100, cost = fixed + card, margin = v.price - cost;
    var sales = v.price * v.cupsPerDay, cupCosts = cost * v.cupsPerDay;
    var siteFee = model === 'day' ? v.siteFeeDay : sales * v.siteFeePct / 100, profit = sales - cupCosts - siteFee - v.otherDaily;
    var fixedDaily = (model === 'day' ? v.siteFeeDay : 0) + v.otherDaily, contrib = margin - (model === 'pct' ? v.price * v.siteFeePct / 100 : 0);
    var be = contrib > 0 ? Math.ceil(fixedDaily / contrib - 1e-9) : null, target = fixed / (1 - (v.targetMarginPct + v.cardFeePct) / 100);
    return { valid: true, errors: [], inputs: v, siteModel: model, beans: c(beans), milk: c(milk), ingredients: c(ingredients), wastage: c(wastage), packaging: c(packaging),
      fixedCost: c(fixed), cardFee: c(card), costPerCup: c(cost), marginPerCup: c(margin), marginPct: c(margin / v.price * 100), isLoss: margin < -0.005,
      sales: c(sales), cupCosts: c(cupCosts), siteFee: c(siteFee), profit: c(profit), dailyLoss: profit < -0.005, contribution: c(contrib), fixedDaily: c(fixedDaily),
      breakEvenCups: be, targetPrice: c(target), targetGap: c(target - v.price) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoffeeCalc = api;
})(this);
