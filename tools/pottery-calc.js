(function (root) {
  // Pottery: kiln firing cost per piece and price for a target margin (an estimate).
  //   kWh per firing = kiln kW x firing hours x average draw % (elements switch on and off, so a kiln rarely draws its full rating all firing)
  //   firing cost per load = (bisque kWh + glaze kWh) x power price per kWh; firing cost per piece = firing cost per load / pieces per load
  //   materials per piece = clay kg x clay price per kg + glaze cost per piece; maker time = minutes / 60 x hourly rate
  //   cost per piece = firing + materials + maker time (before the channel fee)
  //   price for target margin = cost / (1 - fee % - target margin %)
  //   profit per piece at your price = price - fee (price x fee %) - cost; profit per kiln load = profit per piece x pieces per load
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { kilnKw: 8, bisqueHours: 8, glazeHours: 10, drawPct: 60, powerPrice: 0.3, piecesPerLoad: 30,
    clayKg: 0.8, clayPrice: 2.5, glazeCost: 0.6, makerMinutes: 20, hourlyRate: 30, feePct: 10, targetPct: 40, price: 28 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = k === 'price' ? null : 0; if (x === null) { v[k] = null; return; } } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, hrs = function (x) { return x >= 0 && x <= 72; }, pct = function (x) { return x >= 0 && x < 100; };
    get('kilnKw', function (x) { return x > 0 && x <= 200; }, true); get('bisqueHours', hrs); get('glazeHours', hrs);
    get('drawPct', function (x) { return x > 0 && x <= 100; }, true); get('powerPrice', function (x) { return x >= 0 && x <= 100; });
    get('piecesPerLoad', function (x) { return x > 0 && x <= 1e5; }, true);
    get('clayKg', function (x) { return x >= 0 && x <= 1000; }); get('clayPrice', money); get('glazeCost', money);
    get('makerMinutes', function (x) { return x >= 0 && x <= 6000; }); get('hourlyRate', money);
    get('feePct', pct); get('targetPct', pct);
    if (errors.indexOf('feePct') < 0 && errors.indexOf('targetPct') < 0 && v.feePct + v.targetPct >= 100) errors.push('targetPct');
    get('price', function (x) { return x > 0 && x <= 1e6; });
    if (errors.length) return { valid: false, errors: errors };
    var draw = v.drawPct / 100, bk = v.kilnKw * v.bisqueHours * draw, gk = v.kilnKw * v.glazeHours * draw;
    var bc = bk * v.powerPrice, gc = gk * v.powerPrice, load = bc + gc, firing = load / v.piecesPerLoad;
    var clay = v.clayKg * v.clayPrice, materials = clay + v.glazeCost, maker = v.makerMinutes / 60 * v.hourlyRate;
    var cost = firing + materials + maker, target = cost / (1 - v.feePct / 100 - v.targetPct / 100);
    var priceUsed = v.price == null ? target : v.price, fee = priceUsed * v.feePct / 100, profit = priceUsed - fee - cost;
    return { valid: true, errors: [], inputs: v,
      bisqueKwh: c(bk), glazeKwh: c(gk), loadKwh: c(bk + gk), bisqueCostPerLoad: c(bc), glazeCostPerLoad: c(gc), firingCostPerLoad: c(load),
      bisquePerPiece: c(bc / v.piecesPerLoad), glazeFiringPerPiece: c(gc / v.piecesPerLoad), firingPerPiece: c(firing),
      clayPerPiece: c(clay), materialsPerPiece: c(materials), makerPerPiece: c(maker), costPerPiece: c(cost),
      firingSharePct: cost > 0 ? c(firing / cost * 100) : 0, priceForTarget: c(target),
      priceUsed: c(priceUsed), priceFromTarget: v.price == null, feePerPiece: c(fee), profitPerPiece: c(profit),
      marginPct: priceUsed > 0 ? c(profit / priceUsed * 100) : 0, profitPerLoad: c(profit * v.piecesPerLoad),
      revenuePerLoad: c(priceUsed * v.piecesPerLoad), isLoss: profit < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PotteryCalc = api;
})(this);
