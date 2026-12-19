(function (root) {
  // Small winery: cost per bottle, margin per bottle by channel and profit per vintage at a channel mix (an estimate).
  //   litres = tonnes x litres per tonne; bottles = litres x 1000 / bottle ml
  //   wine cost per bottle = (tonnes x price per tonne + litres x winemaking cost per litre) / bottles
  //   packaging per bottle = bottle + closure (cork or screw cap) + label + carton share
  //   alcohol tax per bottle = the per-litre rate you enter x bottle ml / 1000 (this tool does not work out tax)
  //   cost per bottle = wine + packaging + tax
  //   club price = cellar door price x (1 - club discount %); margin = channel price - cost per bottle
  //   bottles by channel = bottles x cellar door % / club % / the rest wholesale
  //   tasting fees kept = tasting visitors x (1 - conversion %) x fee (the fee is waived for visitors who buy)
  //   vintage profit = channel sales + tasting fees kept - all bottle costs
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { tonnes: 10, pricePerTonne: 1800, litresPerTonne: 675, makingPerLitre: 4, bottleMl: 750,
    bottleCost: 0.9, closureCost: 0.2, labelCost: 0.3, cartonCost: 0.1, taxPerLitre: 2,
    cellarPrice: 30, wholesalePrice: 14, clubDiscountPct: 20, cellarPct: 40, clubPct: 25,
    tastingVisitors: 2000, tastingFee: 10, tastingConvPct: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pos = function (x) { return x > 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('tonnes', pos, true); get('pricePerTonne', money); get('litresPerTonne', function (x) { return x > 0 && x <= 1000; }, true); get('makingPerLitre', money);
    get('bottleMl', function (x) { return x > 0 && x <= 20000; }, true); get('bottleCost', money); get('closureCost', money); get('labelCost', money); get('cartonCost', money); get('taxPerLitre', money);
    get('cellarPrice', money); get('wholesalePrice', money); get('clubDiscountPct', pct); get('cellarPct', pct); get('clubPct', pct);
    get('tastingVisitors', function (x) { return x >= 0 && x <= 1e7 && Math.floor(x) === x; }); get('tastingFee', money); get('tastingConvPct', pct);
    if (!errors.length && v.cellarPct + v.clubPct > 100) errors.push('clubPct');
    if (errors.length) return { valid: false, errors: errors };
    var litres = v.tonnes * v.litresPerTonne, bottles = litres * 1000 / v.bottleMl;
    var fruit = v.tonnes * v.pricePerTonne, making = litres * v.makingPerLitre, wine = (fruit + making) / bottles;
    var pack = v.bottleCost + v.closureCost + v.labelCost + v.cartonCost, tax = v.taxPerLitre * v.bottleMl / 1000, cost = wine + pack + tax;
    var club = v.cellarPrice * (1 - v.clubDiscountPct / 100), wsPct = 100 - v.cellarPct - v.clubPct;
    var bC = bottles * v.cellarPct / 100, bK = bottles * v.clubPct / 100, bW = bottles * wsPct / 100;
    var rC = bC * v.cellarPrice, rK = bK * club, rW = bW * v.wholesalePrice;
    var buyers = v.tastingVisitors * v.tastingConvPct / 100, kept = (v.tastingVisitors - buyers) * v.tastingFee, waived = buyers * v.tastingFee;
    var totalCost = bottles * cost, profit = rC + rK + rW + kept - totalCost;
    function pctOf(m, p) { return p > 0 ? c(m / p * 100) : null; }
    return { valid: true, errors: [], inputs: v,
      litres: c(litres), bottles: c(bottles), fruitCost: c(fruit), makingCost: c(making), winePerBottle: c(wine), packagingPerBottle: c(pack), taxPerBottle: c(tax), costPerBottle: c(cost),
      clubPrice: c(club), cellarMargin: c(v.cellarPrice - cost), clubMargin: c(club - cost), wholesaleMargin: c(v.wholesalePrice - cost),
      cellarMarginPct: pctOf(v.cellarPrice - cost, v.cellarPrice), clubMarginPct: pctOf(club - cost, club), wholesaleMarginPct: pctOf(v.wholesalePrice - cost, v.wholesalePrice),
      wholesalePct: c(wsPct), cellarBottles: c(bC), clubBottles: c(bK), wholesaleBottles: c(bW), cellarRevenue: c(rC), clubRevenue: c(rK), wholesaleRevenue: c(rW),
      tastingBuyers: c(buyers), tastingFeesKept: c(kept), tastingFeesWaived: c(waived), bottlesPerBuyer: buyers > 0 ? c(bC / buyers) : null,
      packagingTotal: c(bottles * pack), taxTotal: c(bottles * tax), totalCost: c(totalCost), revenue: c(rC + rK + rW + kept),
      vintageProfit: c(profit), profitPerBottle: c(profit / bottles), isLoss: profit < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WineryCalc = api;
})(this);
