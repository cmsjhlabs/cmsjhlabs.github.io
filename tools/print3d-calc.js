(function (root) {
  // 3D print cost and price calculator (an estimate for pricing one order of identical items):
  //   material = grams per item x spool cost / spool grams  (filament or resin; grams or ml, as long as both match)
  //   power = print hours x printer watts / 1000 x electricity price per kWh
  //   machine wear = printer price / printer life hours x print hours + maintenance per hour x print hours
  //   labour = post-processing minutes / 60 x labour rate
  //   failure allowance = (material + power + wear) x failure %  (failed prints waste material, power and machine time)
  //   cost per item = material + power + wear + labour + failure allowance;  items cost = cost per item x quantity
  //   suggested price per item = cost per item x (1 + markup %)
  //   shipping is either charged to the customer at cost (added to the order total) or absorbed (it comes off the profit)
  //   at a quoted price per item: revenue = quote x quantity, profit = revenue - items cost (- shipping if absorbed), margin = profit / revenue
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { grams: 120, spoolCost: 25, spoolGrams: 1000, printHours: 6, watts: 150, kwhPrice: 0.3, printerPrice: 800, lifeHours: 5000,
    maintPerHour: 0.05, postMinutes: 15, labourRate: 20, failurePct: 10, markupPct: 50, quantity: 4, shipping: 8, shipMode: 'charge', quote: 18 };
  // [min, max, value when blank, whole number]
  var RULES = { grams: [0, 1e6, 0], spoolCost: [0, 1e5, 0], spoolGrams: [0, 1e7, 0], printHours: [0, 2000, 0], watts: [0, 1e5, 0], kwhPrice: [0, 100, 0],
    printerPrice: [0, 1e7, 0], lifeHours: [0, 1e6, 0], maintPerHour: [0, 1e4, 0], postMinutes: [0, 1e4, 0], labourRate: [0, 1e4, 0], failurePct: [0, 100, 0],
    markupPct: [0, 1e4, 0], quantity: [1, 1e6, 1, true], shipping: [0, 1e6, 0], quote: [0, 1e6, null] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    var shipMode = blank(input.shipMode) ? 'charge' : String(input.shipMode).trim().toLowerCase();
    if (shipMode !== 'charge' && shipMode !== 'absorb') errors.push('shipMode');
    if (errors.length) return { valid: false, errors: errors };
    if (v.grams > 0 && !(v.spoolGrams > 0)) errors.push('spoolGrams');
    if (v.printerPrice > 0 && !(v.lifeHours > 0)) errors.push('lifeHours');
    if (errors.length) return { valid: false, errors: errors };
    var material = v.grams > 0 ? r2(v.grams * v.spoolCost / v.spoolGrams) : 0;
    var power = r2(v.printHours * v.watts / 1000 * v.kwhPrice);
    var wear = r2((v.printerPrice > 0 ? v.printerPrice / v.lifeHours * v.printHours : 0) + v.maintPerHour * v.printHours);
    var labour = r2(v.postMinutes / 60 * v.labourRate);
    var failure = r2((material + power + wear) * v.failurePct / 100);
    var cost = r2(material + power + wear + labour + failure);
    if (!(cost > 0)) return { valid: false, errors: ['cost'] };
    var q = v.quantity, itemsCost = r2(cost * q), absorb = shipMode === 'absorb', ship = r2(v.shipping);
    var orderCost = r2(itemsCost + ship);
    var price = r2(cost * (1 + v.markupPct / 100)), revenue = r2(price * q);
    var profit = r2(revenue - itemsCost - (absorb ? ship : 0));
    var lines = [['Material', material], ['Electricity', power], ['Machine wear and maintenance', wear], ['Post-processing labour', labour], ['Failure allowance', failure]]
      .map(function (l) { return { name: l[0], perItem: l[1], perOrder: r2(l[1] * q), share: r1(l[1] / cost * 100) }; });
    var at = null;
    if (v.quote !== null) {
      var rev = r2(v.quote * q), pr = r2(rev - itemsCost - (absorb ? ship : 0));
      at = { price: v.quote, revenue: rev, orderTotal: r2(rev + (absorb ? 0 : ship)), profit: pr, perItem: r2(pr / q), margin: rev > 0 ? r1(pr / rev * 100) : null,
        markup: r1((v.quote - cost) / cost * 100), vsSuggested: r2(v.quote - price), loss: pr < 0 };
    }
    return { valid: true, errors: [], lines: lines, material: material, power: power, wear: wear, labour: labour, failure: failure, cost: cost,
      quantity: q, itemsCost: itemsCost, shipping: ship, shipMode: shipMode, orderCost: orderCost, markupPct: v.markupPct, price: price,
      orderTotal: r2(revenue + (absorb ? 0 : ship)), profit: profit, margin: revenue > 0 ? r1(profit / revenue * 100) : null,
      kwh: r2(v.printHours * v.watts / 1000), printHours: r2(v.printHours * q), costPerPrintHour: v.printHours > 0 ? r2(cost / v.printHours) : null, atQuote: at };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Print3DCalc = api;
})(this);
