(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  // round up to the next step (e.g. 0.10), tolerant of floating-point noise
  function roundUp(x, step) { return Math.round(Math.ceil(x / step - 1e-9) * step * 100) / 100; }
  var UNITS = ['g', 'kg', 'ml', 'l', 'oz', 'lb', 'each'];
  // Example recipe only: smashed avocado toast, 1 portion.
  var DEFAULTS = [
    { name: 'Sourdough loaf', price: 8.5, packQty: 800, unit: 'g', usedQty: 90, yieldPct: 95 },
    { name: 'Avocados', price: 38, packQty: 20, unit: 'each', usedQty: 1, yieldPct: 100 },
    { name: 'Feta', price: 22, packQty: 1000, unit: 'g', usedQty: 40, yieldPct: 100 },
    { name: 'Tomatoes', price: 15, packQty: 5000, unit: 'g', usedQty: 60, yieldPct: 90 },
    { name: 'Olive oil', price: 34, packQty: 4000, unit: 'ml', usedQty: 15, yieldPct: 100 }
  ];
  // cost of one recipe line: price per purchase unit x quantity used, divided by yield
  function lineCost(i) {
    var price = num(i.price), pack = num(i.packQty), used = num(i.usedQty), y = blank(i.yieldPct) ? 100 : num(i.yieldPct);
    var ok = pack > 0 && y > 0 && y <= 100 && price >= 0 && used >= 0;
    return { name: i.name || '', unit: i.unit || '', ok: ok, yieldPct: y, unitCost: ok ? price / pack / (y / 100) : 0, cost: ok ? price / pack * used / (y / 100) : 0 };
  }
  // o: {ingredients: [{name, price, packQty, unit, usedQty, yieldPct}], portions, menuPrice, taxPct (tax included in menu price), targetPct}
  function recipe(o) {
    var portions = num(o.portions), price = num(o.menuPrice), tax = Math.max(0, num(o.taxPct)), target = num(o.targetPct);
    var lines = (o.ingredients || DEFAULTS).filter(function (i) {
      return i && !(blank(i.price) && blank(i.packQty) && blank(i.usedQty));
    }).map(lineCost);
    var batch = lines.reduce(function (a, l) { return a + l.cost; }, 0);
    lines.forEach(function (l) { l.share = batch > 0 ? l.cost / batch * 100 : 0; });
    var bad = lines.filter(function (l) { return !l.ok; }).length;
    if (!(portions > 0)) return { valid: false, lines: lines, batchCost: batch, badLines: bad };
    var per = batch / portions, net = price > 0 ? price / (1 + tax / 100) : 0;
    var okTarget = target > 0 && target < 100;
    var sugExact = okTarget ? per / (target / 100) * (1 + tax / 100) : null;
    return { valid: true, lines: lines, badLines: bad, batchCost: batch, perPortion: per, netPrice: net, taxAmount: price - net,
      foodCostPct: net > 0 ? per / net * 100 : null, grossProfit: net > 0 ? net - per : null,
      suggestedExact: sugExact, suggested: sugExact === null ? null : roundUp(sugExact, 0.1),
      overTarget: okTarget && net > 0 && per / net * 100 > target + 1e-9 };
  }
  var api = { recipe: recipe, lineCost: lineCost, roundUp: roundUp, DEFAULTS: DEFAULTS, UNITS: UNITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FoodCostCalc = api;
})(this);
