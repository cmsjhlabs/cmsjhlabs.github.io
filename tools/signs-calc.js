(function (root) {
  // Sign and vinyl job price per square metre (an estimate).
  //   area = width x height (m2); area with waste = area x (1 + waste %)
  //   vinyl = area with waste x vinyl price per m2; laminate = area with waste x laminate price per m2
  //   substrate sheets = the fewer of the two ways the sign fits on whole sheets (ceil(w/sheet w) x ceil(h/sheet h), or turned 90 degrees)
  //   material cost = vinyl + laminate + sheets x sheet cost
  //   labour cost = (design + production + install hours) x hourly rate; travel = km x cost per km
  //   job cost = materials + labour + travel; job price = job cost / (1 - target margin %)
  //   price per m2 = job price / area; margin per m2 = (job price - job cost) / area
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { width: 2.4, height: 1.2, vinylPrice: 18, laminatePrice: 8, wastePct: 15, sheetCost: 60, sheetWidth: 2.44, sheetHeight: 1.22,
    designHours: 1.5, productionHours: 2, installHours: 2, hourlyRate: 65, travelKm: 30, kmRate: 0.9, targetPct: 35 };
  function sheets(w, h, sw, sh) { var f = function (a, b) { return Math.ceil(a / b - 1e-9); }; return Math.min(f(w, sw) * f(h, sh), f(w, sh) * f(h, sw)); }
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, len = function (x) { return x > 0 && x <= 100; }, hrs = function (x) { return x >= 0 && x <= 1000; };
    get('width', len, true); get('height', len, true); get('vinylPrice', money); get('laminatePrice', money); get('wastePct', function (x) { return x >= 0 && x <= 100; });
    get('sheetCost', money); get('sheetWidth', function (x) { return x >= 0 && x <= 100; }); get('sheetHeight', function (x) { return x >= 0 && x <= 100; });
    if (v.sheetCost > 0 && errors.indexOf('sheetWidth') < 0 && !(v.sheetWidth > 0)) errors.push('sheetWidth');
    if (v.sheetCost > 0 && errors.indexOf('sheetHeight') < 0 && !(v.sheetHeight > 0)) errors.push('sheetHeight');
    get('designHours', hrs); get('productionHours', hrs); get('installHours', hrs); get('hourlyRate', money);
    get('travelKm', function (x) { return x >= 0 && x <= 1e5; }); get('kmRate', money); get('targetPct', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var area = v.width * v.height, wasteArea = area * (1 + v.wastePct / 100), vinyl = wasteArea * v.vinylPrice, lam = wasteArea * v.laminatePrice;
    var n = v.sheetCost > 0 ? sheets(v.width, v.height, v.sheetWidth, v.sheetHeight) : 0, sub = n * v.sheetCost, mat = vinyl + lam + sub;
    var hours = v.designHours + v.productionHours + v.installHours, labour = hours * v.hourlyRate, travel = v.travelKm * v.kmRate;
    var cost = mat + labour + travel, price = cost / (1 - v.targetPct / 100), margin = price - cost;
    return { valid: true, errors: [], inputs: v, area: c(area), areaWithWaste: c(wasteArea), vinyl: c(vinyl), laminate: c(lam), sheets: n, substrate: c(sub),
      materials: c(mat), hours: c(hours), labour: c(labour), travel: c(travel), jobCost: c(cost), price: c(price), margin: c(margin),
      costPerM2: c(cost / area), pricePerM2: c(price / area), marginPerM2: c(margin / area), materialsPerM2: c(mat / area) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, sheets: sheets, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SignsCalc = api;
})(this);
