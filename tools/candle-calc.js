(function (root) {
  // Candle and soap batch cost calculator (an estimate for pricing one batch):
  //   ingredient line cost = purchase cost / purchase quantity x quantity per batch  (both quantities in the same unit)
  //   packaging = packaging and label per unit x units per batch;  labour = minutes per batch / 60 x hourly rate
  //   batch cost = ingredients + packaging + labour;  cost per unit = batch cost / units per batch
  //   at a selling price: profit per unit = price - cost per unit; margin % = profit / price; markup % = profit / cost per unit
  //   minimum retail price for a target margin = cost per unit / (1 - target margin %)
  var MAX = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { units: 12, packPerUnit: 0.85, labourMin: 90, labourRate: 20, retail: 22, wholesale: 11, targetMargin: 60,
    ingredients: [
      { name: 'Soy wax', buyQty: 10000, unit: 'g', buyCost: 45, perBatch: 2400 },
      { name: 'Fragrance oil', buyQty: 500, unit: 'g', buyCost: 28, perBatch: 192 },
      { name: 'Wicks', buyQty: 100, unit: 'each', buyCost: 12, perBatch: 12 },
      { name: 'Jars with lids', buyQty: 24, unit: 'each', buyCost: 36, perBatch: 12 },
      { name: 'Dye chips', buyQty: 20, unit: 'each', buyCost: 6, perBatch: 2 }] };
  // [min, max, value when blank, whole number]
  var RULES = { units: [1, 1e5, null, true], packPerUnit: [0, 1e4, 0], labourMin: [0, 1e5, 0], labourRate: [0, 1e4, 0], retail: [0, 1e6, null],
    wholesale: [0, 1e6, null], targetMargin: [0, 99.9, null] };
  function at(price, unitCost, units, batch) {
    if (price === null) return null;
    var rev = r2(price * units), pr = r2(rev - batch);
    return { price: price, revenue: rev, profit: pr, perUnit: r2(price - unitCost), margin: price > 0 ? r1((price - unitCost) / price * 100) : null,
      markup: r1((price - unitCost) / unitCost * 100), loss: price < unitCost };
  }
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, ings = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    if (v.units === null && errors.indexOf('units') < 0) errors.push('units');
    (input.ingredients || []).slice(0, MAX).forEach(function (g, i) {
      g = g || {};
      var name = blank(g.name) ? '' : String(g.name).trim(), unit = blank(g.unit) ? '' : String(g.unit).trim(), bq = num(g.buyQty), bc = num(g.buyCost), pb = num(g.perBatch);
      if (!name && bq === null && bc === null && pb === null) return;
      if (!(bq !== null && bq > 0 && bq <= 1e8 && bc !== null && bc >= 0 && bc <= 1e6 && pb !== null && pb >= 0 && pb <= 1e8)) { errors.push('ingredient' + (i + 1)); return; }
      ings.push({ row: i + 1, name: name || 'Ingredient ' + (i + 1), unit: unit, buyQty: bq, buyCost: bc, perBatch: pb, unitCost: bc / bq, cost: r2(bc / bq * pb) });
    });
    if (errors.length) return { valid: false, errors: errors };
    var ingredients = r2(ings.reduce(function (s, g) { return s + g.cost; }, 0)), packaging = r2(v.packPerUnit * v.units), labour = r2(v.labourMin / 60 * v.labourRate);
    var batch = r2(ingredients + packaging + labour);
    if (!(batch > 0)) return { valid: false, errors: ['cost'] };
    var unitCost = batch / v.units;
    ings.forEach(function (g) { g.share = r1(g.cost / batch * 100); g.perUnit = r2(g.cost / v.units); });
    var top = ings.slice().sort(function (a, b) { return b.cost - a.cost; })[0] || null;
    return { valid: true, errors: [], ingredientsList: ings, ingredients: ingredients, packaging: packaging, labour: labour, batch: batch, units: v.units,
      costPerUnit: r2(unitCost), ingredientsPerUnit: r2(ingredients / v.units), labourPerUnit: r2(labour / v.units), packPerUnit: r2(v.packPerUnit),
      shares: { ingredients: r1(ingredients / batch * 100), packaging: r1(packaging / batch * 100), labour: r1(labour / batch * 100) },
      top: top ? { name: top.name, cost: top.cost, share: top.share } : null,
      retail: at(v.retail, unitCost, v.units, batch), wholesale: at(v.wholesale, unitCost, v.units, batch),
      targetMargin: v.targetMargin, minRetail: v.targetMargin === null ? null : r2(unitCost / (1 - v.targetMargin / 100)) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CandleCalc = api;
})(this);
