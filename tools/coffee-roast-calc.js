(function (root) {
  // Small coffee roaster cost per roasted kg and per bag, margin by channel (an estimate). One roast batch.
  //   landed green cost per kg = green bean price per kg + freight per kg
  //   roasted kg = batch green kg x (1 - roast weight loss %)
  //   batch cost = batch green kg x landed cost + energy per batch + labour per batch
  //   cost per roasted kg = batch cost / roasted kg
  //   bags per batch = roasted kg x 1000 / bag size g, rounded down
  //   packaging per bag = bag + valve + label; cost per bag = cost per roasted kg x bag g / 1000 + packaging
  //   margin per bag: retail = retail price - cost; subscription = subscription price - cost (shipping not included)
  //   wholesale cost per kg = cost per roasted kg + wholesale packaging per kg; margin per kg = wholesale price per kg - that cost
  //   wholesale price per kg for a target margin = wholesale cost per kg / (1 - target %)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { greenPrice: 9, freight: 1, lossPct: 16, batchKg: 10, energy: 5, labour: 21, bagG: 250, bag: 0.55, valve: 0.15, label: 0.2,
    retailPrice: 18, subPrice: 16, wholesaleKg: 34, wholesalePackKg: 0.6, targetMargin: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; };
    get('greenPrice', money); get('freight', money); get('lossPct', function (x) { return x >= 0 && x < 100; }); get('batchKg', function (x) { return x > 0 && x <= 1e5; }, true);
    get('energy', money); get('labour', money); get('bagG', function (x) { return x >= 10 && x <= 1e5; }, true); get('bag', money); get('valve', money); get('label', money);
    get('retailPrice', money); get('subPrice', money); get('wholesaleKg', money); get('wholesalePackKg', money); get('targetMargin', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var landed = v.greenPrice + v.freight, roasted = v.batchKg * (1 - v.lossPct / 100), green = v.batchKg * landed;
    var batch = green + v.energy + v.labour, perKg = batch / roasted, bags = Math.floor(roasted * 1000 / v.bagG + 1e-9);
    var pack = v.bag + v.valve + v.label, coffee = perKg * v.bagG / 1000, cost = coffee + pack, wCost = perKg + v.wholesalePackKg, t = 1 - v.targetMargin / 100;
    function ch(price, unitCost, units) { var m = price - unitCost; return { price: c(price), cost: c(unitCost), margin: c(m), marginPct: price > 0 ? p1(m / price * 100) : null, batch: c(m * units) }; }
    return { valid: true, errors: [], inputs: v, landedPerKg: c(landed), roastedKg: Math.round(roasted * 1000) / 1000, lostKg: Math.round((v.batchKg - roasted) * 1000) / 1000,
      greenCost: c(green), batchCost: c(batch), costPerKg: c(perKg), greenPerRoastedKg: c(green / roasted),
      bags: bags, coffeePerBag: c(coffee), packagingPerBag: c(pack), costPerBag: c(cost),
      retail: ch(v.retailPrice, cost, bags), subscription: ch(v.subPrice, cost, bags), wholesale: ch(v.wholesaleKg, wCost, roasted),
      wholesaleCostKg: c(wCost), wholesaleNeeded: c(wCost / t) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoffeeRoastCalc = api;
})(this);
