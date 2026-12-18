(function (root) {
  // Flower arrangement stem cost and price (an estimate from the figures entered).
  //   stems cost = sum of stems x cost per stem (up to 10 lines);  flowers cost = stems cost x (1 + wastage %)
  //   sundries cost = sundries (foam, wrap, ribbon, flower food) + container
  //   labour = design minutes / 60 x labour rate (charged at the rate and counted as a cost at the same rate)
  //   retail price ex tax = flowers cost x flower markup (a multiple, e.g. 3) + sundries cost x sundries markup (e.g. 2) + labour + delivery fee
  //   tax = retail ex tax x tax %;  retail inc tax = retail ex tax + tax
  //   total cost = flowers cost + sundries cost + labour + delivery cost
  //   profit = retail ex tax - total cost;  margin = profit / retail ex tax;  cost of goods % = (flowers cost + sundries cost) / retail ex tax
  //   stems for a target price (inc tax): budget for flowers = target / (1 + tax %) - sundries price - labour - delivery fee;
  //     retail per average stem = flowers cost / stems x flower markup;  stems = floor(budget / retail per average stem)
  // Money is rounded to the cent.
  var MAX_LINES = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { wastagePct: 10, sundries: 4, container: 6, labourMinutes: 30, labourRate: 30, flowerMarkup: 3, sundriesMarkup: 2,
    deliveryFee: 15, deliveryCost: 8, taxPct: 10, targetPrice: 120,
    lines: [{ name: 'Roses', stems: 10, cost: 1.2 }, { name: 'Lisianthus', stems: 5, cost: 1.5 }, { name: 'Spray chrysanthemums', stems: 3, cost: 1.1 },
      { name: 'Eucalyptus', stems: 4, cost: 0.8 }, { name: 'Ruscus', stems: 5, cost: 0.4 },
      { name: '', stems: '', cost: '' }, { name: '', stems: '', cost: '' }, { name: '', stems: '', cost: '' }, { name: '', stems: '', cost: '' }, { name: '', stems: '', cost: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('wastagePct', function (x) { return x >= 0 && x <= 100; }); get('sundries', money); get('container', money);
    get('labourMinutes', function (x) { return x >= 0 && x <= 100000; }); get('labourRate', money);
    get('flowerMarkup', function (x) { return x >= 1 && x <= 20; }, true); get('sundriesMarkup', function (x) { return x >= 1 && x <= 20; }, true);
    get('deliveryFee', money); get('deliveryCost', money); get('taxPct', function (x) { return x >= 0 && x <= 100; }); get('targetPrice', money);
    var lines = [];
    (input.lines || []).slice(0, MAX_LINES).forEach(function (l, i) {
      l = l || {}; if (blank(l.stems) && blank(l.cost)) return;
      var s = num(l.stems), u = num(l.cost);
      if (s === null || !(s > 0 && s <= 1e5) || u === null || !(u >= 0 && u <= 1e5)) { errors.push('line' + (i + 1)); return; }
      lines.push({ name: String(l.name || '').trim() || 'Line ' + (i + 1), stems: s, cost: u, total: c(s * u) });
    });
    if (!errors.length && !lines.length) errors.push('lines');
    if (errors.length) return { valid: false, errors: errors };
    var stems = 0, stemsCost = 0; lines.forEach(function (l) { stems += l.stems; stemsCost += l.stems * l.cost; });
    var w = 1 + v.wastagePct / 100, flowers = stemsCost * w;
    lines.forEach(function (l) { l.withWaste = c(l.stems * l.cost * w); l.retail = c(l.stems * l.cost * w * v.flowerMarkup); });
    var sundriesCost = v.sundries + v.container, labour = v.labourMinutes / 60 * v.labourRate;
    var flowersPrice = flowers * v.flowerMarkup, sundriesPrice = sundriesCost * v.sundriesMarkup;
    var ex = flowersPrice + sundriesPrice + labour + v.deliveryFee, tax = ex * v.taxPct / 100;
    var cost = flowers + sundriesCost + labour + v.deliveryCost, profit = ex - cost;
    var perStem = flowers / stems * v.flowerMarkup, budget = v.targetPrice / (1 + v.taxPct / 100) - sundriesPrice - labour - v.deliveryFee;
    var fit = null; if (v.targetPrice > 0) fit = perStem > 0 ? Math.max(0, Math.floor(budget / perStem + 1e-9)) : null;
    return { valid: true, errors: [], inputs: v, lines: lines, stems: stems,
      stemsCost: c(stemsCost), wastageCost: c(flowers - stemsCost), flowersCost: c(flowers), sundriesCost: c(sundriesCost), labour: c(labour),
      flowersPrice: c(flowersPrice), sundriesPrice: c(sundriesPrice),
      retailEx: c(ex), tax: c(tax), retailInc: c(ex + tax), totalCost: c(cost), profit: c(profit), isLoss: profit < -0.005,
      marginPct: ex > 0 ? c(profit / ex * 100) : null, cogsPct: ex > 0 ? c((flowers + sundriesCost) / ex * 100) : null,
      avgStemCost: c(flowers / stems), retailPerStem: c(perStem), flowerBudget: c(budget), stemsForTarget: fit, targetTooLow: v.targetPrice > 0 && budget <= 0 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_LINES: MAX_LINES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FloristStemCalc = api;
})(this);
