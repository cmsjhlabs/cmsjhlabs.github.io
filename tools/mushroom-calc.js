(function (root) {
  // Gourmet mushroom cost per block and per fresh kg, margin per kg by channel and break-even biological efficiency (an estimate).
  //   substrate = dry substrate kg per block x cost per kg; spawn kg = dry substrate kg x spawn %; spawn = spawn kg x cost per kg
  //   energy per block = sterilisation or pasteurisation energy per batch / blocks per batch; labour = minutes / 60 x hourly rate
  //   cost per block started = substrate + spawn + bag and filter + energy + labour
  //   cost per good block = cost per block started / (1 - contamination %): lost blocks are paid for by the good ones
  //   fresh kg per block = dry substrate kg x biological efficiency % (fresh kg per dry substrate kg, all flushes); per flush = / flushes
  //   cost per fresh kg = cost per good block / fresh kg per block; cost per dried kg = cost per fresh kg x drying ratio (fresh kg per dried kg)
  //   margin per kg = price - cost; margin per block = margin per fresh kg equivalent x fresh kg per block
  //   break-even BE % = cost per good block / (dry substrate kg x price per fresh kg) x 100 (dried: price / drying ratio)
  // Money is rounded to the cent. Not food-safety advice.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function q3(x) { return Math.round(x * 1000 + 1e-7) / 1000; }
  var DEFAULTS = { substrateKg: 2, substratePerKg: 0.8, spawnPct: 10, spawnPerKg: 6, bags: 0.4, energyBatch: 24, blocksPerBatch: 40, labourMin: 6, labourRate: 25,
    contamPct: 10, bePct: 70, flushes: 3, restaurantPrice: 16, marketPrice: 20, driedPrice: 90, dryRatio: 10 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, whole = function (x) { return x >= 1 && x <= 1e6 && Math.floor(x) === x; };
    get('substrateKg', function (x) { return x > 0 && x <= 1000; }, true); get('substratePerKg', money);
    get('spawnPct', function (x) { return x >= 0 && x <= 100; }); get('spawnPerKg', money); get('bags', money);
    get('energyBatch', money); get('blocksPerBatch', whole, true); get('labourMin', function (x) { return x >= 0 && x <= 1440; }); get('labourRate', money);
    get('contamPct', function (x) { return x >= 0 && x < 100; }); get('bePct', function (x) { return x > 0 && x <= 400; }, true); get('flushes', function (x) { return x >= 1 && x <= 20 && Math.floor(x) === x; }, true);
    get('restaurantPrice', money); get('marketPrice', money); get('driedPrice', money); get('dryRatio', function (x) { return x >= 1 && x <= 50; }, true);
    if (errors.length) return { valid: false, errors: errors };
    var substrate = v.substrateKg * v.substratePerKg, spawnKg = v.substrateKg * v.spawnPct / 100, spawn = spawnKg * v.spawnPerKg;
    var energy = v.energyBatch / v.blocksPerBatch, labour = v.labourMin / 60 * v.labourRate;
    var started = substrate + spawn + v.bags + energy + labour, good = 1 - v.contamPct / 100, perGood = started / good;
    var kgBlock = v.substrateKg * v.bePct / 100, perKg = perGood / kgBlock, perDried = perKg * v.dryRatio;
    var goodBlocks = v.blocksPerBatch * good, batchKg = goodBlocks * kgBlock;
    function ch(price, cost, freshPerUnit) {
      var m = price - cost, freshPrice = price / freshPerUnit;
      return { price: c(price), cost: c(cost), margin: c(m), marginPct: price > 0 ? p1(m / price * 100) : null, perBlock: c(m / freshPerUnit * kgBlock),
        batch: c(m / freshPerUnit * batchKg), breakEvenBE: freshPrice > 0 ? p1(perGood / (v.substrateKg * freshPrice) * 100) : null };
    }
    return { valid: true, errors: [], inputs: v, substrate: c(substrate), spawnKg: q3(spawnKg), spawn: c(spawn), energy: c(energy), labour: c(labour),
      costPerBlockStarted: c(started), costPerGoodBlock: c(perGood), kgPerBlock: q3(kgBlock), kgPerFlush: q3(kgBlock / v.flushes),
      costPerKg: c(perKg), costPerDriedKg: c(perDried), goodBlocks: q3(goodBlocks), lostBlocks: q3(v.blocksPerBatch - goodBlocks),
      batchCost: c(started * v.blocksPerBatch), batchKg: q3(batchKg), batchDriedKg: q3(batchKg / v.dryRatio),
      market: ch(v.marketPrice, perKg, 1), restaurant: ch(v.restaurantPrice, perKg, 1), dried: ch(v.driedPrice, perDried, v.dryRatio) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MushroomCalc = api;
})(this);
