(function (root) {
  // Spice blend cost per kg and per jar, pouch and refill bag, margin by channel (an estimate).
  //   raw blend cost per kg = sum of (spice % of blend x spice cost per kg), for up to 5 spices; the % must add up to 100
  //   blend cost per kg = raw cost / (1 - blend waste %)
  //   labour per kg = labour minutes per batch / 60 x rate / batch kg; cost per kg = blend cost + labour per kg
  //   cost per unit = cost per kg x grams / 1000 + packaging for that pack type (jar, lid and label; pouch and label; refill bag and label)
  //   retail margin = retail price - cost; wholesale price = retail x (1 - wholesale discount %); wholesale margin = wholesale price - cost
  //   retail price for a target margin at retail = cost / (1 - target %)
  //   retail price so the wholesale price still makes the target margin = cost / ((1 - discount %) x (1 - target %))
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { pct1: 40, kg1: 12, pct2: 25, kg2: 16, pct3: 15, kg3: 14, pct4: 10, kg4: 20, pct5: 10, kg5: 18, wastePct: 2,
    labourMin: 60, batchKg: 5, labourRate: 30,
    jarG: 50, jarPack: 1.2, jarPrice: 9, pouchG: 100, pouchPack: 0.4, pouchPrice: 8, refillG: 500, refillPack: 0.7, refillPrice: 28,
    wholesaleDiscount: 40, targetMargin: 50 };
  var PACKS = [['jar', 'Jar'], ['pouch', 'Pouch'], ['refill', 'Refill bag']];
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x < 100; };
    var grams = function (x) { return x > 0 && x <= 1e5; };
    for (var i = 1; i <= 5; i++) { get('pct' + i, function (x) { return x >= 0 && x <= 100; }); get('kg' + i, money); }
    get('wastePct', pct); get('labourMin', function (x) { return x >= 0 && x <= 1e6; }); get('batchKg', function (x) { return x > 0 && x <= 1e6; }, true); get('labourRate', money);
    PACKS.forEach(function (p) { get(p[0] + 'G', grams, true); get(p[0] + 'Pack', money); get(p[0] + 'Price', money); });
    get('wholesaleDiscount', pct); get('targetMargin', pct);
    var total = 0, raw = 0, spices = [];
    for (i = 1; i <= 5; i++) if (v['pct' + i] != null && !isNaN(v['pct' + i])) { total += v['pct' + i]; raw += v['pct' + i] / 100 * (v['kg' + i] || 0);
      if (v['pct' + i] > 0) spices.push({ n: i, pct: v['pct' + i], perKg: v['kg' + i], inKg: c(v['pct' + i] / 100 * (v['kg' + i] || 0)) }); }
    if (Math.abs(total - 100) > 0.01) errors.push('blendTotal');
    if (errors.length) return { valid: false, errors: errors, blendTotal: Math.round(total * 100) / 100 };
    var blend = raw / (1 - v.wastePct / 100), labourKg = v.labourMin / 60 * v.labourRate / v.batchKg, kg = blend + labourKg;
    var d = 1 - v.wholesaleDiscount / 100, t = 1 - v.targetMargin / 100;
    var packs = PACKS.map(function (p) {
      var g = v[p[0] + 'G'], cost = kg * g / 1000 + v[p[0] + 'Pack'], price = v[p[0] + 'Price'], wp = price * d;
      return { key: p[0], name: p[1], grams: g, contents: c(kg * g / 1000), packaging: c(v[p[0] + 'Pack']), cost: c(cost),
        retail: { price: c(price), margin: c(price - cost), marginPct: price > 0 ? p1((price - cost) / price * 100) : null },
        wholesale: { price: c(wp), margin: c(wp - cost), marginPct: wp > 0 ? p1((wp - cost) / wp * 100) : null },
        retailNeeded: c(cost / t), retailForWholesale: d > 0 ? c(cost / (d * t)) : null };
    });
    return { valid: true, errors: [], inputs: v, spices: spices, blendTotal: Math.round(total * 100) / 100,
      rawPerKg: c(raw), wastePerKg: c(blend - raw), blendPerKg: c(blend), labourPerKg: c(labourKg), costPerKg: c(kg),
      batchCost: c(kg * v.batchKg), packs: packs, jar: packs[0], pouch: packs[1], refill: packs[2] };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SpiceBlendCalc = api;
})(this);
