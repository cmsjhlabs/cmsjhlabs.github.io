(function (root) {
  // Handmade jewellery: cost per piece and wholesale and retail prices (an estimate).
  //   metal = grams x price per gram; materials = metal + stones + findings + packaging
  //   labour = minutes / 60 x hourly rate; overhead = (materials + labour) x overhead %
  //   cost per piece = materials + labour + overhead
  //   wholesale price = cost x wholesale multiplier; retail price = wholesale x retail multiplier
  //   profit per piece: wholesale = wholesale - cost; direct retail = retail - retail x channel fee % - cost;
  //   consignment = retail x (1 - shop's consignment share %) - cost
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%x\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { metalGrams: 5, metalPrice: 1.2, stones: 8, findings: 4, packaging: 2, labourMinutes: 40, hourlyRate: 30,
    overheadPct: 10, wholesaleMult: 2, retailMult: 2, feePct: 8, consignPct: 40 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, mult = function (x) { return x >= 1 && x <= 20; }, pct = function (x) { return x >= 0 && x < 100; };
    get('metalGrams', function (x) { return x >= 0 && x <= 1e4; }); get('metalPrice', money); get('stones', money); get('findings', money); get('packaging', money);
    get('labourMinutes', function (x) { return x >= 0 && x <= 1e4; }); get('hourlyRate', money); get('overheadPct', function (x) { return x >= 0 && x <= 500; });
    get('wholesaleMult', mult, true); get('retailMult', mult, true); get('feePct', pct); get('consignPct', pct);
    if (errors.length) return { valid: false, errors: errors };
    var metal = v.metalGrams * v.metalPrice, materials = metal + v.stones + v.findings + v.packaging, labour = v.labourMinutes / 60 * v.hourlyRate;
    var overhead = (materials + labour) * v.overheadPct / 100, cost = materials + labour + overhead;
    if (cost <= 0) return { valid: false, errors: ['metalGrams'] };
    var ws = cost * v.wholesaleMult, rt = ws * v.retailMult, fee = rt * v.feePct / 100, cons = rt * (1 - v.consignPct / 100);
    var chans = [{ key: 'wholesale', name: 'Wholesale to a shop', receive: ws, profit: ws - cost },
      { key: 'direct', name: 'Direct retail (own shop, website or market)', receive: rt - fee, profit: rt - fee - cost },
      { key: 'consign', name: 'Consignment in a shop', receive: cons, profit: cons - cost }].map(function (x) {
        return { key: x.key, name: x.name, receive: c(x.receive), profit: c(x.profit), marginPct: c(x.profit / x.receive * 100), isLoss: x.profit < -0.005 }; });
    var best = chans.reduce(function (a, b) { return b.profit > a.profit ? b : a; });
    return { valid: true, errors: [], inputs: v, metal: c(metal), materials: c(materials), labour: c(labour), overhead: c(overhead), cost: c(cost),
      wholesale: c(ws), retail: c(rt), channelFee: c(fee), consignShopShare: c(rt - cons), channels: chans, best: best.key,
      profitWholesale: chans[0].profit, profitDirect: chans[1].profit, profitConsign: chans[2].profit, retailMarkupOnCost: c(v.wholesaleMult * v.retailMult) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.JewelCalc = api;
})(this);
