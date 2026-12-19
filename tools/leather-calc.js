(function (root) {
  // Leather product cost from hide usage (an estimate). Areas in the unit you choose (sq ft or dm2).
  //   cost per unit = hide cost / hide area (1 sq ft = 9.290304 dm2)
  //   leather used per product = pattern area / cutting yield % (yield = share of the hide that ends up in pieces)
  //   leather cost per product = leather used x cost per unit
  //   products per hide = whole products from hide area x yield % / pattern area
  //   materials = leather + hardware + thread + edge finish; labour = minutes / 60 x hourly rate
  //   overhead = overhead % x (materials + labour); total cost = materials + labour + overhead
  //   wholesale = total cost x wholesale multiplier; retail = wholesale x retail multiplier
  //   profit: wholesale = wholesale - cost; direct = retail - channel fee (retail x fee %) - cost
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DM2_PER_SQFT = 9.290304;
  var DEFAULTS = { unit: 'sqft', hideArea: 20, hideCost: 160, patternArea: 1.5, yieldPct: 75, hardware: 6, thread: 0.5, edgeFinish: 1,
    labourMinutes: 60, hourlyRate: 30, overheadPct: 10, wholesaleMult: 2, retailMult: 2, feePct: 10 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, area = function (x) { return x > 0 && x <= 1e5; }, mult = function (x) { return x >= 1 && x <= 20; };
    v.unit = input.unit === 'dm2' ? 'dm2' : 'sqft';
    get('hideArea', area, true); get('hideCost', money); get('patternArea', area, true); get('yieldPct', function (x) { return x > 0 && x <= 100; }, true);
    get('hardware', money); get('thread', money); get('edgeFinish', money); get('labourMinutes', function (x) { return x >= 0 && x <= 6000; }); get('hourlyRate', money);
    get('overheadPct', function (x) { return x >= 0 && x <= 500; }); get('wholesaleMult', mult, true); get('retailMult', mult, true); get('feePct', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var perUnit = v.hideCost / v.hideArea, perSqft = v.unit === 'sqft' ? perUnit : perUnit * DM2_PER_SQFT, perDm2 = v.unit === 'dm2' ? perUnit : perUnit / DM2_PER_SQFT;
    var used = v.patternArea / (v.yieldPct / 100), leather = used * perUnit, perHide = Math.floor(v.hideArea * v.yieldPct / 100 / v.patternArea + 1e-9);
    var extras = v.hardware + v.thread + v.edgeFinish, materials = leather + extras, labour = v.labourMinutes / 60 * v.hourlyRate;
    var overhead = (materials + labour) * v.overheadPct / 100, cost = materials + labour + overhead;
    var wholesale = cost * v.wholesaleMult, retail = wholesale * v.retailMult, fee = retail * v.feePct / 100;
    var pW = wholesale - cost, pD = retail - fee - cost;
    return { valid: true, errors: [], inputs: v, costPerUnit: c(perUnit), costPerSqft: c(perSqft), costPerDm2: c(perDm2), leatherUsed: Math.round(used * 1000) / 1000,
      leather: c(leather), extras: c(extras), materials: c(materials), labour: c(labour), overhead: c(overhead), cost: c(cost), leatherSharePct: cost > 0 ? c(leather / cost * 100) : 0,
      wholesale: c(wholesale), retail: c(retail), fee: c(fee), profitWholesale: c(pW), profitDirect: c(pD), marginDirectPct: retail > 0 ? c(pD / retail * 100) : 0,
      productsPerHide: perHide, profitPerHideWholesale: c(pW * perHide), profitPerHideDirect: c(pD * perHide), isLoss: pD < 0 || pW < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, DM2_PER_SQFT: DM2_PER_SQFT, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LeatherCalc = api;
})(this);
