(function (root) {
  // Butcher shop: carcass yield, loss, true cost per kg of each cut, margin per cut and gross profit per carcass (an estimate).
  //   carcass cost = carcass kg x cost per kg; bone and fat income = bone kg x bone price + fat kg x fat price
  //   cost to share = carcass cost - bone and fat income (the saleable cuts carry the rest)
  //   yield % = saleable cut kg / carcass kg; loss kg = carcass kg - cuts - bone - fat (moisture, trim and cutting loss)
  //   by weight: every cut costs (cost to share / cut kg) per kg
  //   by value:  each cut costs its price per kg x (cost to share / cut sales value), so every cut makes the same margin %
  //   margin per cut = (price per kg - true cost per kg) x kg; gross profit = cut sales + bone and fat income - carcass cost
  //   price for a target margin = true cost per kg / (1 - target %)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var N = 6;
  var DEFAULTS = { carcassKg: 300, costPerKg: 6.1, method: 'weight', targetPct: 50,
    c1Kg: 30, c1Price: 40, c2Kg: 40, c2Price: 20, c3Kg: 35, c3Price: 16, c4Kg: 70, c4Price: 12, c5Kg: 25, c5Price: 14, c6Kg: '', c6Price: '',
    boneKg: 50, bonePrice: 0.4, fatKg: 40, fatPrice: 0.25 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, kg = function (x) { return x >= 0 && x <= 1e5; };
    get('carcassKg', function (x) { return x > 0 && x <= 1e5; }, true); get('costPerKg', money);
    for (var i = 1; i <= N; i++) { get('c' + i + 'Kg', kg); get('c' + i + 'Price', money); }
    get('boneKg', kg); get('bonePrice', money); get('fatKg', kg); get('fatPrice', money); get('targetPct', function (x) { return x >= 0 && x < 100; });
    v.method = String(input.method || 'weight') === 'value' ? 'value' : 'weight';
    if (!errors.length) {
      var ck = 0; for (i = 1; i <= N; i++) ck += v['c' + i + 'Kg'];
      if (ck <= 0 || ck + v.boneKg + v.fatKg > v.carcassKg + 1e-9) errors.push('cutsKg');
    }
    if (errors.length) return { valid: false, errors: errors };
    var carcass = v.carcassKg * v.costPerKg, byp = v.boneKg * v.bonePrice + v.fatKg * v.fatPrice, share = carcass - byp;
    var sales = 0; for (i = 1; i <= N; i++) sales += v['c' + i + 'Kg'] * v['c' + i + 'Price'];
    var byValue = v.method === 'value' && sales > 0, perKg = share / ck, factor = sales > 0 ? share / sales : null, t = 1 - v.targetPct / 100;
    var cuts = [];
    for (i = 1; i <= N; i++) {
      var k = v['c' + i + 'Kg'], p = v['c' + i + 'Price']; if (k <= 0) continue;
      var cost = byValue ? p * factor : perKg;
      cuts.push({ cut: i, kg: k, pricePerKg: p, sales: c(k * p), costPerKg: c(cost), marginPerKg: c(p - cost), margin: c((p - cost) * k),
        marginPct: p > 0 ? c((p - cost) / p * 100) : null, targetPrice: c(cost / t), share: c(k / ck * 100) });
    }
    var loss = v.carcassKg - ck - v.boneKg - v.fatKg, gp = sales + byp - carcass;
    return { valid: true, errors: [], inputs: v, cuts: cuts,
      carcassCost: c(carcass), byproductIncome: c(byp), boneIncome: c(v.boneKg * v.bonePrice), fatIncome: c(v.fatKg * v.fatPrice), costToShare: c(share),
      cutKg: c(ck), yieldPct: c(ck / v.carcassKg * 100), lossKg: c(loss), lossPct: c(loss / v.carcassKg * 100), boneFatPct: c((v.boneKg + v.fatKg) / v.carcassKg * 100),
      avgCostPerKg: c(perKg), avgPricePerKg: c(sales / ck), costShareOfValue: factor == null ? null : c(factor * 100), cutSales: c(sales),
      grossProfit: c(gp), marginPct: sales > 0 ? c((sales - share) / sales * 100) : null, avgTargetPrice: c(perKg / t),
      method: byValue ? 'value' : 'weight', isLoss: gp < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ButcherCalc = api;
})(this);
