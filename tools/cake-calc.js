(function (root) {
  // Cake pricing calculator (an estimate for planning):
  //   ingredient line cost = pack cost / pack size x quantity used (pack size and quantity in the same unit)
  //   overhead = (ingredients + packaging) x overhead %  (power, cleaning supplies, equipment wear)
  //   total cost = ingredients + packaging + add-ons + labour (hours x hourly rate) + overhead
  //   suggested price = total cost / (1 - target margin %)  or  total cost x (1 + markup %)
  //   profit = price - total cost;  margin % = profit / price;  markup % = profit / total cost
  //   price per serving = price / servings;  deposit = price x deposit %;  balance = price - deposit
  //   effective hourly pay = (labour + profit) / hours
  var MAX = 12, MAXADD = 4;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { packaging: 4.5, hours: 4, hourlyRate: 15, overheadPct: 10, mode: 'margin', pct: 30, servings: 20, depositPct: 50,
    ingredients: [
      { name: 'Flour', packCost: 1.8, packSize: 1500, qty: 450 },
      { name: 'Caster sugar', packCost: 2.2, packSize: 1000, qty: 400 },
      { name: 'Butter', packCost: 3.5, packSize: 250, qty: 500 },
      { name: 'Eggs', packCost: 4.2, packSize: 12, qty: 8 },
      { name: 'Icing sugar', packCost: 2, packSize: 1000, qty: 600 },
      { name: 'Vanilla extract', packCost: 6, packSize: 100, qty: 10 },
      { name: 'Fondant', packCost: 5.5, packSize: 1000, qty: 500 }],
    addons: [{ name: 'Cake topper', cost: 6 }, { name: 'Fresh flowers', cost: 4 }] };
  var RULES = { packaging: [0, 1e5, 0], hours: [0, 1000, 0], hourlyRate: [0, 1e4, 0], overheadPct: [0, 500, 0], pct: [0, 1e4, 0], servings: [1, 10000, 1, true], depositPct: [0, 100, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, ings = [], adds = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    var mode = blank(input.mode) ? 'margin' : String(input.mode).trim().toLowerCase();
    if (mode !== 'margin' && mode !== 'markup') errors.push('mode');
    else if (mode === 'margin' && v.pct !== undefined && v.pct >= 100) errors.push('pct');
    (input.ingredients || []).slice(0, MAX).forEach(function (g, i) {
      g = g || {};
      var name = blank(g.name) ? '' : String(g.name).trim(), pc = num(g.packCost), ps = num(g.packSize), q = num(g.qty);
      if (!name && pc === null && ps === null && q === null) return;
      if (!(pc !== null && pc >= 0 && pc <= 1e5 && ps !== null && ps > 0 && ps <= 1e7 && q !== null && q >= 0 && q <= 1e7)) { errors.push('ingredient' + (i + 1)); return; }
      ings.push({ row: i + 1, name: name || 'Ingredient ' + (i + 1), packCost: pc, packSize: ps, qty: q, unitCost: pc / ps, cost: r2(pc / ps * q) });
    });
    (input.addons || []).slice(0, MAXADD).forEach(function (a, i) {
      a = a || {};
      var name = blank(a.name) ? '' : String(a.name).trim(), c = num(a.cost);
      if (!name && c === null) return;
      if (!(c !== null && c >= 0 && c <= 1e5)) { errors.push('addon' + (i + 1)); return; }
      adds.push({ row: i + 1, name: name || 'Add-on ' + (i + 1), cost: r2(c) });
    });
    if (errors.length) return { valid: false, errors: errors };
    var ingredients = r2(ings.reduce(function (s, g) { return s + g.cost; }, 0)), addons = r2(adds.reduce(function (s, a) { return s + a.cost; }, 0));
    var packaging = r2(v.packaging), labour = r2(v.hours * v.hourlyRate), overhead = r2((ingredients + packaging) * v.overheadPct / 100);
    var cost = r2(ingredients + packaging + addons + labour + overhead);
    if (!(cost > 0)) return { valid: false, errors: ['cost'] };
    var price = r2(mode === 'margin' ? cost / (1 - v.pct / 100) : cost * (1 + v.pct / 100)), profit = r2(price - cost);
    var deposit = r2(price * v.depositPct / 100);
    return { valid: true, errors: [], ingredientsList: ings, addonsList: adds, ingredients: ingredients, packaging: packaging, addons: addons, labour: labour,
      overhead: overhead, cost: cost, mode: mode, pct: v.pct, price: price, profit: profit, margin: price > 0 ? r1(profit / price * 100) : null,
      markup: r1(profit / cost * 100), servings: v.servings, perServing: r2(price / v.servings), costPerServing: r2(cost / v.servings),
      depositPct: v.depositPct, deposit: deposit, balance: r2(price - deposit), hours: v.hours, hourlyRate: v.hourlyRate,
      perHour: v.hours > 0 ? r2((labour + profit) / v.hours) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, MAXADD: MAXADD, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CakeCalc = api;
})(this);
