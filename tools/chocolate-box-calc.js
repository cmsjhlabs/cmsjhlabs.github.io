(function (root) {
  // Small chocolatier cost per piece, cost per box and retail / wholesale margin (an estimate).
  //   chocolate per piece = grams per piece / 1000 x couverture cost per kg
  //   ingredients per piece = (chocolate + fillings) x (1 + waste %)  (waste = extra lost to tempering, seconds and breakage)
  //   labour per piece = labour minutes per batch / 60 x hourly rate / pieces per batch
  //   cost per piece = ingredients + labour
  //   packaging per box = box + insert + ribbon + label; cost per box = pieces per box x cost per piece + packaging
  //   market stall share per box = stall fee per market day / boxes sold per market day (retail only)
  //   retail margin = retail price - cost per box - stall share; wholesale price = retail x (1 - wholesale discount %)
  //   wholesale margin = wholesale price - cost per box; margin % = margin / price
  //   retail price for a target margin = (cost per box + stall share) / (1 - target %)
  //   retail price so wholesale also meets the target = cost per box / ((1 - discount %) x (1 - target %))
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { couvertureKg: 20, gramsPerPiece: 12, filling: 0.16, wastePct: 5, labourMinutes: 120, labourRate: 30, batchSize: 100, piecesPerBox: 12,
    box: 1.5, insert: 0.3, ribbon: 0.4, label: 0.2, retailPrice: 32, wholesaleDiscount: 40, stallFee: 60, boxesPerDay: 30, targetMargin: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x < 100; };
    get('couvertureKg', money); get('gramsPerPiece', function (x) { return x >= 0 && x <= 5000; }); get('filling', money); get('wastePct', pct);
    get('labourMinutes', function (x) { return x >= 0 && x <= 1e6; }); get('labourRate', money);
    get('batchSize', function (x) { return x >= 1 && x <= 1e7; }, true); get('piecesPerBox', function (x) { return x >= 1 && x <= 1000 && Math.floor(x) === x; }, true);
    get('box', money); get('insert', money); get('ribbon', money); get('label', money);
    get('retailPrice', money); get('wholesaleDiscount', pct); get('stallFee', money); get('boxesPerDay', function (x) { return x >= 0 && x <= 1e6; }); get('targetMargin', pct);
    if (errors.indexOf('boxesPerDay') < 0 && v.stallFee > 0 && !(v.boxesPerDay > 0)) errors.push('boxesPerDay');
    if (errors.length) return { valid: false, errors: errors };
    var choc = v.gramsPerPiece / 1000 * v.couvertureKg, ingr = (choc + v.filling) * (1 + v.wastePct / 100), lab = v.labourMinutes / 60 * v.labourRate / v.batchSize;
    var piece = ingr + lab, pack = v.box + v.insert + v.ribbon + v.label, boxCost = v.piecesPerBox * piece + pack;
    var stall = v.boxesPerDay > 0 ? v.stallFee / v.boxesPerDay : 0, ws = v.retailPrice * (1 - v.wholesaleDiscount / 100);
    var rm = v.retailPrice - boxCost - stall, wm = ws - boxCost, t = 1 - v.targetMargin / 100;
    return { valid: true, errors: [], inputs: v, chocolatePerPiece: c(choc), ingredientsPerPiece: c(ingr), wastePerPiece: c(ingr - choc - v.filling), labourPerPiece: c(lab),
      costPerPiece: c(piece), packagingPerBox: c(pack), piecesCostPerBox: c(v.piecesPerBox * piece), costPerBox: c(boxCost), stallShare: c(stall),
      boxesPerBatch: Math.floor(v.batchSize / v.piecesPerBox + 1e-9),
      retail: { price: c(v.retailPrice), margin: c(rm), marginPct: v.retailPrice > 0 ? p1(rm / v.retailPrice * 100) : null },
      wholesale: { price: c(ws), margin: c(wm), marginPct: ws > 0 ? p1(wm / ws * 100) : null },
      retailNeeded: c((boxCost + stall) / t), retailForWholesale: (1 - v.wholesaleDiscount / 100) * t > 0 ? c(boxCost / ((1 - v.wholesaleDiscount / 100) * t)) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChocBoxCalc = api;
})(this);
