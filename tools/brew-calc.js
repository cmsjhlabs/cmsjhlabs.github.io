(function (root) {
  // Homebrew ABV and batch cost calculator (hobby estimate for one batch):
  //   Plato to SG: SG = 1 + P / (258.6 - P / 258.2 x 227.1);  SG to Plato: P = -616.868 + 1111.14 SG - 630.272 SG^2 + 135.997 SG^3
  //   ABV (standard)  = (OG - FG) x 131.25
  //   ABV (alternate, often preferred for strong, high-gravity batches) = 76.08 x (OG - FG) / (1.775 - OG) x FG / 0.794
  //   apparent attenuation % = (OG - FG) / (OG - 1) x 100
  //   ingredient line = quantity x unit cost;  packaged litres = batch litres x (1 - loss %)
  //   bottles = whole bottles that fit in the packaged litres;  caps and labels = bottles x cost per bottle
  //   batch cost = ingredients + other batch costs + caps and labels;  cost per litre = batch cost / packaged litres;  per bottle = batch cost / bottles
  var MAX = 10, SIZES = [330, 500];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function r3(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 1000) / 1000; }
  function platoToSg(p) { return 1 + p / (258.6 - p / 258.2 * 227.1); }
  function sgToPlato(sg) { return -616.868 + 1111.14 * sg - 630.272 * sg * sg + 135.997 * sg * sg * sg; }
  var DEFAULTS = { gravityUnit: 'sg', og: '1.050', fg: '1.010', batchLitres: 23, lossPct: 10, bottleMl: '500', perBottle: 0.05, otherCost: 2,
    ingredients: [
      { name: 'Pale malt', qty: 4.5, unit: 'kg', unitCost: 2.2 },
      { name: 'Crystal malt', qty: 0.3, unit: 'kg', unitCost: 3.5 },
      { name: 'Hops', qty: 60, unit: 'g', unitCost: 0.08 },
      { name: 'Yeast', qty: 1, unit: 'pack', unitCost: 6.5 },
      { name: 'Priming sugar', qty: 0.15, unit: 'kg', unitCost: 2 }] };
  // [min, max, value when blank]
  var RULES = { og: [0, 1e3, null], fg: [0, 1e3, null], batchLitres: [0, 1e5, null], lossPct: [0, 99.9, 0], perBottle: [0, 1e3, 0], otherCost: [0, 1e6, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, ings = [], unit = blank(input.gravityUnit) ? 'sg' : String(input.gravityUnit), ml = num(input.bottleMl);
    if (unit !== 'sg' && unit !== 'plato') errors.push('gravityUnit');
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; if (r[2] === null) errors.push(k); return; }
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    if (SIZES.indexOf(ml) < 0) errors.push('bottleMl');
    var og = null, fg = null;
    if (errors.indexOf('og') < 0 && errors.indexOf('fg') < 0 && errors.indexOf('gravityUnit') < 0) {
      og = unit === 'plato' ? platoToSg(v.og) : v.og; fg = unit === 'plato' ? platoToSg(v.fg) : v.fg;
      var okRange = unit === 'plato' ? function (p) { return p >= -5 && p <= 40; } : function (s) { return s >= 0.98 && s <= 1.2; };
      if (!okRange(v.og) || !(og > 1)) errors.push('og');
      if (!okRange(v.fg)) errors.push('fg');
      else if (errors.indexOf('og') < 0 && !(fg < og)) errors.push('fgAbove');
    }
    if (errors.indexOf('batchLitres') < 0 && !(v.batchLitres > 0)) errors.push('batchLitres');
    (input.ingredients || []).slice(0, MAX).forEach(function (g, i) {
      g = g || {};
      var name = blank(g.name) ? '' : String(g.name).trim(), u = blank(g.unit) ? '' : String(g.unit).trim(), q = num(g.qty), c = num(g.unitCost);
      if (!name && !u && q === null && c === null) return;
      if (!(q !== null && q >= 0 && q <= 1e6 && c !== null && c >= 0 && c <= 1e6)) { errors.push('ingredient' + (i + 1)); return; }
      ings.push({ row: i + 1, name: name || 'Ingredient ' + (i + 1), unit: u, qty: q, unitCost: c, cost: r2(q * c) });
    });
    if (errors.length) return { valid: false, errors: errors };
    var abv = r2((og - fg) * 131.25), alt = r2(76.08 * (og - fg) / (1.775 - og) * fg / 0.794), att = r1((og - fg) / (og - 1) * 100);
    var packaged = r2(v.batchLitres * (1 - v.lossPct / 100)), ingredients = r2(ings.reduce(function (s, g) { return s + g.cost; }, 0));
    var sizes = SIZES.map(function (s) {
      var n = Math.floor(packaged * 1000 / s + 1e-9), caps = r2(n * v.perBottle), batch = r2(ingredients + v.otherCost + caps);
      return { ml: s, bottles: n, leftover: r2(packaged - n * s / 1000), caps: caps, batch: batch, perBottle: n > 0 ? r2(batch / n) : null };
    });
    var pick = sizes[SIZES.indexOf(ml)], batch = pick.batch;
    if (!(batch > 0)) return { valid: false, errors: ['cost'] };
    ings.forEach(function (g) { g.share = r1(g.cost / batch * 100); });
    var top = ings.slice().sort(function (a, b) { return b.cost - a.cost; })[0] || null;
    return { valid: true, errors: [], gravityUnit: unit, ogSg: r3(og), fgSg: r3(fg), ogPlato: r1(sgToPlato(og)), fgPlato: r1(sgToPlato(fg)),
      abv: abv, abvAlt: alt, highGravity: og >= 1.07, attenuation: att, ingredientsList: ings, ingredients: ingredients, otherCost: r2(v.otherCost),
      batchLitres: v.batchLitres, lossPct: v.lossPct, lostLitres: r2(v.batchLitres - packaged), packaged: packaged, bottleMl: ml, bottles: pick.bottles,
      leftover: pick.leftover, caps: pick.caps, batch: batch, perLitre: packaged > 0 ? r2(batch / packaged) : null, perBottle: pick.perBottle, sizes: sizes,
      shares: { ingredients: r1(ingredients / batch * 100), other: r1(v.otherCost / batch * 100), caps: r1(pick.caps / batch * 100) },
      top: top ? { name: top.name, cost: top.cost, share: top.share } : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, SIZES: SIZES, num: num, platoToSg: platoToSg, sgToPlato: sgToPlato, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BrewCalc = api;
})(this);
