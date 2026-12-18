(function (root) {
  // Print and sign job price (an estimate from the figures entered).
  //   area per item (m2) = width mm x height mm / 1,000,000;  total area = quantity x area per item
  //   materials = (per unit: quantity x material cost | per m2: total area x material cost) x (1 + waste %)
  //   ink = total area x (1 + waste %) x ink cost per m2
  //   machine time = quantity x machine minutes per unit / 60 x machine cost per hour
  //   setup time = setup minutes / 60 x machine cost per hour;  design = design hours x design rate
  //   job cost = materials + ink + machine time + setup time + design
  //   price break = the discount of the highest break whose minimum quantity <= quantity (0% below the first break)
  //   price factor k = (1 + markup %) x (1 - break discount %) x (1 + rush %)
  //   total price = job cost x k + setup fee;  price per unit = total / quantity;  profit = total - job cost
  //   minimum quantity for a target profit: profit(q) = fixed cost x (k - 1) + setup fee + q x cost per unit x (k - 1),
  //       solved band by band (each price break has its own k), smallest whole q that reaches the target
  // Money is rounded to the cent.
  var MAX_BREAKS = 5, MAX_QTY = 1e7;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { unitType: 'm2', quantity: 50, widthMm: 1000, heightMm: 600, materialCost: 8, wastePct: 10, inkPerM2: 4,
    machineMinutes: 3, machineRate: 45, setupMinutes: 20, setupFee: 25, designHours: 1.5, designRate: 50, rushPct: 0, markupPct: 80, targetProfit: 500,
    breaks: [{ minQty: 25, discountPct: 5 }, { minQty: 50, discountPct: 10 }, { minQty: 100, discountPct: 15 }, { minQty: 250, discountPct: 20 }, { minQty: '', discountPct: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (hi) { return function (x) { return x >= 0 && x <= hi; }; };
    var unitType = input.unitType === 'unit' ? 'unit' : 'm2';
    get('quantity', function (x) { return x >= 1 && x <= MAX_QTY && Math.floor(x) === x; }, true);
    var mm = function (x) { return x > 0 && x <= 100000; };
    var sizeGiven = !blank(input.widthMm) || !blank(input.heightMm), needSize = unitType === 'm2' || sizeGiven || (num(input.inkPerM2) || 0) > 0;
    if (needSize) { get('widthMm', mm, true); get('heightMm', mm, true); } else { v.widthMm = null; v.heightMm = null; }
    get('materialCost', money); get('wastePct', pct(500)); get('inkPerM2', money);
    get('machineMinutes', function (x) { return x >= 0 && x <= 10000; }); get('machineRate', money);
    get('setupMinutes', function (x) { return x >= 0 && x <= 100000; }); get('setupFee', money);
    get('designHours', function (x) { return x >= 0 && x <= 10000; }); get('designRate', money);
    get('rushPct', pct(500)); get('markupPct', pct(10000)); get('targetProfit', function (x) { return x >= 0 && x <= 1e9; });
    var breaks = [], rows = (input.breaks || []).slice(0, MAX_BREAKS);
    rows.forEach(function (b, i) {
      b = b || {}; if (blank(b.minQty) && blank(b.discountPct)) return;
      var q = num(b.minQty), d = num(b.discountPct);
      if (q === null || !(q >= 1 && q <= MAX_QTY && Math.floor(q) === q) || d === null || !(d >= 0 && d < 100)) { errors.push('break' + (i + 1)); return; }
      breaks.push({ minQty: q, discountPct: d });
    });
    breaks.sort(function (a, b) { return a.minQty - b.minQty; });
    for (var i = 1; i < breaks.length; i++) if (breaks[i].minQty === breaks[i - 1].minQty && errors.indexOf('breaks') < 0) errors.push('breaks');
    if (errors.length) return { valid: false, errors: errors };
    var q = v.quantity, w = 1 + v.wastePct / 100, area = needSize ? v.widthMm * v.heightMm / 1e6 : 0, totalArea = q * area;
    var matPer = unitType === 'unit' ? v.materialCost * w : area * v.materialCost * w, inkPer = area * w * v.inkPerM2, machPer = v.machineMinutes / 60 * v.machineRate;
    var perUnit = matPer + inkPer + machPer, setupCost = v.setupMinutes / 60 * v.machineRate, design = v.designHours * v.designRate, fixed = setupCost + design;
    var cost = fixed + perUnit * q;
    // bands: [lo, hi] with a discount
    var bands = [], lo = 1, d0 = 0;
    breaks.forEach(function (b) { if (b.minQty > lo) bands.push({ lo: lo, hi: b.minQty - 1, discountPct: d0 }); lo = b.minQty; d0 = b.discountPct; });
    bands.push({ lo: lo, hi: Infinity, discountPct: d0 });
    function kOf(d) { return (1 + v.markupPct / 100) * (1 - d / 100) * (1 + v.rushPct / 100); }
    var applied = null; breaks.forEach(function (b) { if (b.minQty <= q) applied = b; });
    var disc = applied ? applied.discountPct : 0, k = kOf(disc);
    var beforeBreak = cost * (1 + v.markupPct / 100), breakAmount = beforeBreak * disc / 100, rushAmount = beforeBreak * (1 - disc / 100) * v.rushPct / 100;
    var total = cost * k + v.setupFee, profit = total - cost;
    function profitAt(n, kk) { return fixed * (kk - 1) + v.setupFee + n * perUnit * (kk - 1); }
    var minQty = null;
    for (var j = 0; j < bands.length && minQty === null; j++) {
      var bd = bands[j], kk = kOf(bd.discountPct);
      if (profitAt(bd.lo, kk) >= v.targetProfit - 1e-9) { minQty = bd.lo; break; }
      var slope = perUnit * (kk - 1); if (!(slope > 0)) continue;
      var need = Math.ceil((v.targetProfit - fixed * (kk - 1) - v.setupFee) / slope - 1e-9);
      if (need < bd.lo) need = bd.lo;
      if (need <= bd.hi && need <= MAX_QTY) minQty = need;
    }
    var tiers = bands.map(function (bd) { var n = bd.lo, kk = kOf(bd.discountPct), t = (fixed + perUnit * n) * kk + v.setupFee;
      return { minQty: bd.lo, discountPct: bd.discountPct, pricePerUnit: c(t / n), total: c(t), profit: c(t - fixed - perUnit * n) }; });
    var rawMat = unitType === 'unit' ? q * v.materialCost : totalArea * v.materialCost;
    return { valid: true, errors: [], inputs: v, unitType: unitType, breaks: breaks,
      areaPerItem: c(area * 1e4) / 1e4, totalArea: c(totalArea * 1e4) / 1e4, materials: c(matPer * q), wasteCost: c(rawMat * v.wastePct / 100), ink: c(inkPer * q),
      machineHours: c(q * v.machineMinutes / 60), machineCost: c(machPer * q), setupCost: c(setupCost), design: c(design), jobCost: c(cost),
      costPerUnit: c(cost / q), variableCostPerUnit: c(perUnit), fixedCost: c(fixed),
      breakApplied: applied, discountPct: disc, priceFactor: Math.round(k * 1e6) / 1e6, beforeBreak: c(beforeBreak), breakAmount: c(breakAmount), rushAmount: c(rushAmount),
      total: c(total), pricePerUnit: c(total / q), pricePerM2: totalArea > 0 ? c(total / totalArea) : null,
      profit: c(profit), isLoss: profit < -0.005, marginPct: total > 0 ? c(profit / total * 100) : null,
      materialsPct: total > 0 ? c((matPer + inkPer) * q / total * 100) : null,
      minQtyForTarget: minQty, targetMet: profit >= v.targetProfit - 1e-9, tiers: tiers };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_BREAKS: MAX_BREAKS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PrintJobCalc = api;
})(this);
