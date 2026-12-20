(function (root) {
  // Dog treat bakery cost per treat and per pack, margin by channel (an estimate). One batch.
  //   good treats = treats per batch x (1 - waste %), rounded down
  //   batch cost = ingredients + oven or dehydrator kWh x price per kWh + labour hours x rate
  //   cost per treat = batch cost / good treats
  //   packs per batch = good treats / treats per pack, rounded down
  //   packaging per pack = bag + label + sticker; cost per pack = cost per treat x treats per pack + packaging
  //   stall share per pack = market stall fee per day / packs sold per market day
  //   market margin per pack = market price - cost per pack - stall share; stockist margin = wholesale price - cost per pack
  //   market day net = packs sold per day x (market price - cost per pack) - stall fee
  //   market price for a target margin = (cost per pack + stall share) / (1 - target %); wholesale = cost per pack / (1 - target %)
  // Money is rounded to the cent. Not pet-nutrition advice.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { ingredients: 56.2, treatsPerBatch: 200, wastePct: 10, kwh: 6, kwhPrice: 0.3, labourHours: 2, labourRate: 25,
    treatsPerPack: 10, bag: 0.6, label: 0.25, sticker: 0.15, marketPrice: 15, wholesalePrice: 10, stallFee: 60, packsPerDay: 30, targetMargin: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x < 100; };
    var whole = function (x) { return x >= 1 && x <= 1e6 && Math.floor(x) === x; };
    get('ingredients', money); get('treatsPerBatch', whole, true); get('wastePct', pct);
    get('kwh', function (x) { return x >= 0 && x <= 1e5; }); get('kwhPrice', money); get('labourHours', function (x) { return x >= 0 && x <= 1e5; }); get('labourRate', money);
    get('treatsPerPack', whole, true); get('bag', money); get('label', money); get('sticker', money);
    get('marketPrice', money); get('wholesalePrice', money); get('stallFee', money); get('packsPerDay', function (x) { return x >= 0 && x <= 1e6; }); get('targetMargin', pct);
    var ok = errors.indexOf('treatsPerBatch') < 0 && errors.indexOf('wastePct') < 0 && errors.indexOf('treatsPerPack') < 0;
    var good = ok ? Math.floor(v.treatsPerBatch * (1 - v.wastePct / 100) + 1e-9) : 0, packs = ok ? Math.floor(good / v.treatsPerPack) : 0;
    if (ok && packs < 1) errors.push('treatsPerBatch');
    if (errors.indexOf('stallFee') < 0 && errors.indexOf('packsPerDay') < 0 && v.stallFee > 0 && !(v.packsPerDay > 0)) errors.push('packsPerDay');
    if (errors.length) return { valid: false, errors: errors };
    var energy = v.kwh * v.kwhPrice, labour = v.labourHours * v.labourRate, batch = v.ingredients + energy + labour;
    var perTreat = batch / good, pack = v.bag + v.label + v.sticker, cost = perTreat * v.treatsPerPack + pack;
    var stall = v.packsPerDay > 0 ? v.stallFee / v.packsPerDay : 0, t = 1 - v.targetMargin / 100;
    function ch(price, extra) { var m = price - cost - extra; return { price: c(price), cost: c(cost + extra), margin: c(m), marginPct: price > 0 ? p1(m / price * 100) : null, batch: c(m * packs) }; }
    return { valid: true, errors: [], inputs: v, goodTreats: good, packs: packs, spareTreats: good - packs * v.treatsPerPack,
      energy: c(energy), labour: c(labour), batchCost: c(batch), costPerTreat: c(perTreat),
      treatsPerPackCost: c(perTreat * v.treatsPerPack), packagingPerPack: c(pack), costPerPack: c(cost), stallShare: c(stall),
      market: ch(v.marketPrice, stall), wholesale: ch(v.wholesalePrice, 0),
      marketDayNet: c(v.packsPerDay * (v.marketPrice - cost) - v.stallFee),
      marketNeeded: c((cost + stall) / t), wholesaleNeeded: c(cost / t) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DogTreatCalc = api;
})(this);
