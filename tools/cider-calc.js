(function (root) {
  // Cider and mead cost per litre and per bottle including duty, margin per bottle by channel and batch profit (an estimate). One batch.
  //   cider: fruit kg = batch litres / juice yield (litres per kg); mead: honey kg = batch litres x honey kg per litre
  //   batch cost = fruit or honey kg x cost per kg + yeast and nutrients + other batch costs (labour, energy, cleaning)
  //   litres to bottle = batch litres x (1 - ageing and racking loss %); cost per litre = batch cost / litres to bottle
  //   bottles = litres to bottle x 1000 / bottle ml, rounded down
  //   litres of alcohol per bottle = bottle ml / 1000 x ABV %; duty per bottle = litres of alcohol x the duty rate you enter (not tax advice)
  //   cost per bottle = cost per litre x bottle litres + bottle + cap or cork + label + duty
  //   margin per bottle = price - cost per bottle; margin % = margin / price
  //   batch profit = cellar door bottles x cellar door margin + the rest x wholesale margin (cellar door bottles = bottles x share %, rounded)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function q3(x) { return Math.round(x * 1000 + 1e-7) / 1000; }
  var DEFAULTS = { kind: 'cider', batchLitres: 260, juiceYield: 0.65, honeyPerL: 0.3, costPerKg: 0.45, yeast: 24, other: 30, lossPct: 10,
    bottleMl: 500, bottle: 0.6, closure: 0.1, label: 0.15, abv: 6, dutyRate: 20, cellarPrice: 8, wholesalePrice: 4.5, cellarSharePct: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; };
    v.kind = input.kind === 'mead' ? 'mead' : 'cider';
    get('batchLitres', function (x) { return x > 0 && x <= 1e6; }, true);
    if (v.kind === 'cider') get('juiceYield', function (x) { return x > 0 && x <= 2; }, true); else get('honeyPerL', function (x) { return x > 0 && x <= 2; }, true);
    get('costPerKg', money); get('yeast', money); get('other', money); get('lossPct', function (x) { return x >= 0 && x < 100; });
    get('bottleMl', function (x) { return x >= 50 && x <= 5000; }, true); get('bottle', money); get('closure', money); get('label', money);
    get('abv', function (x) { return x >= 0 && x <= 80; }); get('dutyRate', money);
    get('cellarPrice', money); get('wholesalePrice', money); get('cellarSharePct', function (x) { return x >= 0 && x <= 100; });
    var ok = errors.indexOf('batchLitres') < 0 && errors.indexOf('lossPct') < 0 && errors.indexOf('bottleMl') < 0;
    var litres = ok ? v.batchLitres * (1 - v.lossPct / 100) : 0;
    if (ok && litres * 1000 < v.bottleMl - 1e-9) errors.push('batchLitres');
    if (errors.length) return { valid: false, errors: errors };
    var kg = v.kind === 'cider' ? v.batchLitres / v.juiceYield : v.batchLitres * v.honeyPerL, base = kg * v.costPerKg;
    var batch = base + v.yeast + v.other, perL = batch / litres, bl = v.bottleMl / 1000;
    var bottles = Math.floor(litres / bl + 1e-9), lal = bl * v.abv / 100, duty = lal * v.dutyRate, pack = v.bottle + v.closure + v.label;
    var cost = perL * bl + pack + duty, cellarN = Math.round(bottles * v.cellarSharePct / 100), wholeN = bottles - cellarN;
    function ch(price, n) { var m = price - cost; return { price: c(price), cost: c(cost), margin: c(m), marginPct: price > 0 ? p1(m / price * 100) : null, bottles: n, total: c(m * n) }; }
    var cellar = ch(v.cellarPrice, cellarN), wholesale = ch(v.wholesalePrice, wholeN);
    return { valid: true, errors: [], inputs: v, kg: q3(kg), baseCost: c(base), batchCost: c(batch), litres: q3(litres), lostLitres: q3(v.batchLitres - litres),
      costPerLitre: c(perL), bottles: bottles, liquidPerBottle: c(perL * bl), packaging: c(pack), alcoholLitres: q3(lal), dutyPerBottle: c(duty),
      costPerBottle: c(cost), costPerLitreBottled: c(cost / bl), dutyBatch: c(duty * bottles), cellar: cellar, wholesale: wholesale,
      revenue: c(v.cellarPrice * cellarN + v.wholesalePrice * wholeN), batchProfit: c((v.cellarPrice - cost) * cellarN + (v.wholesalePrice - cost) * wholeN) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CiderCalc = api;
})(this);
