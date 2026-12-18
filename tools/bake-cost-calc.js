(function (root) {
  // Cake and bake pricing with recipe costing (an estimate from the figures entered).
  //   ingredient cost = pack cost / pack size x amount used (pack size and amount in the same unit), up to 10 lines
  //   labour = minutes / 60 x hourly rate
  //   overhead = (ingredients + labour) x overhead %   or   labour hours x overhead per hour
  //   packaging = packaging per unit x batch yield
  //   batch cost = ingredients + labour + overhead + packaging;  cost per unit = batch cost / yield
  //   suggested price per unit = cost per unit / (1 - target margin %), rounded to the cent
  //   profit per unit = price - cost per unit;  batch profit = price x yield - batch cost
  //   whole cake by servings: cost = (ingredients + labour + overhead) / yield x servings + cake board and box
  //       price = that cost / (1 - target margin %)   (one unit of the recipe = one serving)
  // Money is rounded to the cent.
  var MAX_LINES = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { labourMinutes: 90, labourRate: 20, overheadMode: 'pct', overhead: 10, packagingPerUnit: 0.35, yield: 24, targetMarginPct: 60, servings: 20, cakeBox: 3.5,
    lines: [{ name: 'Plain flour (g)', packSize: 1000, packCost: 1.6, used: 300 }, { name: 'Caster sugar (g)', packSize: 1000, packCost: 2, used: 300 },
      { name: 'Butter (g)', packSize: 250, packCost: 2.5, used: 400 }, { name: 'Eggs', packSize: 12, packCost: 4.8, used: 6 },
      { name: 'Milk (ml)', packSize: 2000, packCost: 3, used: 200 }, { name: 'Icing sugar (g)', packSize: 1000, packCost: 2.4, used: 500 },
      { name: 'Vanilla extract (ml)', packSize: 100, packCost: 6, used: 10 }, { name: 'Baking powder (g)', packSize: 200, packCost: 2, used: 10 },
      { name: '', packSize: '', packCost: '', used: '' }, { name: '', packSize: '', packCost: '', used: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, mode = input.overheadMode === 'hour' ? 'hour' : 'pct';
    get('labourMinutes', function (x) { return x >= 0 && x <= 100000; }); get('labourRate', money);
    get('overhead', mode === 'pct' ? function (x) { return x >= 0 && x <= 1000; } : money);
    get('packagingPerUnit', money); get('yield', function (x) { return x > 0 && x <= 100000; }, true);
    get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    get('servings', function (x) { return x >= 0 && x <= 100000; }); get('cakeBox', money);
    var lines = [];
    (input.lines || []).slice(0, MAX_LINES).forEach(function (l, i) {
      l = l || {}; if (blank(l.packSize) && blank(l.packCost) && blank(l.used)) return;
      var s = num(l.packSize), p = num(l.packCost), u = num(l.used);
      if (s === null || !(s > 0 && s <= 1e7) || p === null || !(p >= 0 && p <= 1e6) || u === null || !(u >= 0 && u <= 1e7)) { errors.push('line' + (i + 1)); return; }
      lines.push({ name: String(l.name || '').trim() || 'Ingredient ' + (i + 1), packSize: s, packCost: p, used: u, unitCost: p / s, cost: c(p / s * u) });
    });
    if (!errors.length && !lines.length) errors.push('lines');
    if (errors.length) return { valid: false, errors: errors };
    var ing = 0; lines.forEach(function (l) { ing += l.packCost / l.packSize * l.used; });
    var hrs = v.labourMinutes / 60, lab = hrs * v.labourRate, oh = mode === 'pct' ? (ing + lab) * v.overhead / 100 : hrs * v.overhead;
    var pack = v.packagingPerUnit * v.yield, batch = ing + lab + oh + pack, unit = batch / v.yield, m = 1 - v.targetMarginPct / 100;
    var price = c(unit / m), batchRev = price * v.yield, base = (ing + lab + oh) / v.yield;
    var cakeCost = base * v.servings + v.cakeBox, cakePrice = c(cakeCost / m);
    var biggest = lines.slice().sort(function (a, b) { return b.cost - a.cost; })[0];
    return { valid: true, errors: [], inputs: v, overheadMode: mode, lines: lines,
      ingredients: c(ing), labour: c(lab), labourHours: c(hrs), overheadCost: c(oh), packaging: c(pack), batchCost: c(batch),
      costPerUnit: c(unit), ingredientsPerUnit: c(ing / v.yield), pricePerUnit: price, profitPerUnit: c(price - unit),
      batchRevenue: c(batchRev), batchProfit: c(batchRev - batch), actualMarginPct: batchRev > 0 ? c((batchRev - batch) / batchRev * 100) : null,
      ingredientsPct: batch > 0 ? c(ing / batch * 100) : null, biggest: biggest,
      costPerServing: c(base), cakeCost: c(cakeCost), cakePrice: cakePrice, cakeProfit: c(cakePrice - cakeCost) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_LINES: MAX_LINES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BakeCostCalc = api;
})(this);
