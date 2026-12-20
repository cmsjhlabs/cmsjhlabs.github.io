(function (root) {
  // Small cheese maker yield, cost per kg and channel margin (an estimate). One batch.
  //   kg made (green weight) = milk litres x yield % / 100 (yield = kg of fresh cheese per 100 litres of milk)
  //   kg sold = kg made x (1 - weight loss % during ageing)
  //   milk = litres x cost per litre; labour = hours x rate
  //   ageing room = kg made x ageing months x room cost per kg per month (charged on the green weight going into the room)
  //   packaging = kg sold x packaging per kg
  //   batch cost = milk + culture/rennet/salt + labour + ageing room + packaging; cost per kg = batch cost / kg sold
  //   margin per kg by channel = price per kg - cost per kg; margin % = margin / price
  //   price per kg for a target margin = cost per kg / (1 - target margin %)
  // Money is rounded to the cent. Not food-safety advice.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { milkLitres: 500, milkCost: 0.8, yieldPct: 10, culture: 56, labourHours: 10, labourRate: 30, ageMonths: 3, ageLossPct: 10,
    roomCost: 1.2, packaging: 1.2, directPrice: 40, marketPrice: 36, wholesalePrice: 28, targetMargin: 35 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x < 100; };
    get('milkLitres', function (x) { return x > 0 && x <= 1e7; }, true); get('milkCost', money); get('yieldPct', function (x) { return x > 0 && x <= 100; }, true);
    get('culture', money); get('labourHours', function (x) { return x >= 0 && x <= 1e5; }); get('labourRate', money);
    get('ageMonths', function (x) { return x >= 0 && x <= 600; }); get('ageLossPct', pct); get('roomCost', money); get('packaging', money);
    get('directPrice', money); get('marketPrice', money); get('wholesalePrice', money); get('targetMargin', pct);
    if (errors.length) return { valid: false, errors: errors };
    var made = v.milkLitres * v.yieldPct / 100, sold = made * (1 - v.ageLossPct / 100);
    var milk = v.milkLitres * v.milkCost, labour = v.labourHours * v.labourRate, room = made * v.ageMonths * v.roomCost, pack = sold * v.packaging;
    var cost = milk + v.culture + labour + room + pack, perKg = cost / sold;
    function ch(price) { var m = price - perKg; return { price: c(price), margin: c(m), marginPct: price > 0 ? p1(m / price * 100) : null, batch: c(m * sold) }; }
    return { valid: true, errors: [], inputs: v, kgMade: Math.round(made * 1000) / 1000, kgSold: Math.round(sold * 1000) / 1000, kgLost: Math.round((made - sold) * 1000) / 1000,
      milk: c(milk), culture: c(v.culture), labour: c(labour), room: c(room), packaging: c(pack), batchCost: c(cost), costPerKg: c(perKg),
      perKg: { milk: c(milk / sold), culture: c(v.culture / sold), labour: c(labour / sold), room: c(room / sold), packaging: c(pack / sold) },
      direct: ch(v.directPrice), market: ch(v.marketPrice), wholesale: ch(v.wholesalePrice),
      priceNeeded: c(perKg / (1 - v.targetMargin / 100)) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CheeseCalc = api;
})(this);
