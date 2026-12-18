(function (root) {
  // Roofing job estimate: roof area, materials, labour, disposal, access and price (an estimate from the figures entered).
  //   up to 6 roof planes, each with a plan length x width (measured flat, as on a site plan) and a pitch
  //   pitch factor = 1 / cos(pitch in degrees), or sqrt(1 + (rise / 12)^2) for a rise per 12 run;  true area = plan area x pitch factor
  //   area units: square metres (metric) or squares of 100 sq ft (imperial);  1 square = 9.290304 m2
  //   material area = true area x (1 + waste %);  roof covering = material area x price;  underlay = material area x price
  //   ridge, hip and valley = length x price;  gutters = length x price;  materials = covering + underlay + ridge + gutters
  //   labour = true area x hours per unit x labour rate;  tear-off = true area x layers x rate;  disposal = tear-off + skips x price per skip
  //   access = equipment days x rate per day;  cost = materials + labour + disposal + access
  //   price = cost x (1 + markup %);  profit = price - cost;  margin = profit / price;  price per area unit = price / true area
  // Money is rounded to the cent.
  var MAX_PLANES = 6, SQ_M2 = 9.290304;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { units: 'metric', pitchMode: 'rise',
    planes: [{ name: 'Front', length: 12, width: 5, pitch: 9 }, { name: 'Back', length: 12, width: 5, pitch: 9 }, { name: 'Garage', length: 6, width: 4, pitch: 9 }],
    wastePct: 10, materialPrice: 30, underlayPrice: 6, ridgeLength: 20, ridgePrice: 25, gutterLength: 30, gutterPrice: 20,
    layers: 1, tearOffRate: 8, labourHours: 0.4, labourRate: 45, skips: 2, skipPrice: 450, accessDays: 5, accessRate: 120, markupPct: 25 };
  function factor(mode, p) { return mode === 'degrees' ? 1 / Math.cos(p * Math.PI / 180) : Math.sqrt(1 + (p / 12) * (p / 12)); }
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, len = function (x) { return x >= 0 && x <= 1e5; };
    v.units = input.units === 'imperial' ? 'imperial' : 'metric'; v.pitchMode = input.pitchMode === 'degrees' ? 'degrees' : 'rise';
    var pitchOk = v.pitchMode === 'degrees' ? function (x) { return x >= 0 && x <= 75; } : function (x) { return x >= 0 && x <= 36; };
    var planes = [];
    (input.planes || []).slice(0, MAX_PLANES).forEach(function (p, i) {
      p = p || {}; var nm = String(p.name == null ? '' : p.name).trim(), f = {}, any = false, bad = false;
      ['length', 'width', 'pitch'].forEach(function (k) { f[k] = num(p[k]); if (f[k] !== null) any = true; });
      if (!any) { if (nm) errors.push('plane' + (i + 1)); return; }
      ['length', 'width'].forEach(function (k) { if (f[k] === null || !(f[k] > 0 && f[k] <= 1e4)) bad = true; });
      if (f.pitch === null) f.pitch = 0; else if (!pitchOk(f.pitch)) bad = true;
      if (bad) { errors.push('plane' + (i + 1)); return; }
      planes.push({ name: nm || 'Plane ' + (i + 1), length: f.length, width: f.width, pitch: f.pitch });
    });
    if (!planes.length && !errors.length) errors.push('planes');
    get('wastePct', function (x) { return x >= 0 && x <= 100; }); get('materialPrice', money); get('underlayPrice', money);
    get('ridgeLength', len); get('ridgePrice', money); get('gutterLength', len); get('gutterPrice', money);
    get('layers', function (x) { return x >= 0 && x <= 5 && Math.floor(x) === x; }); get('tearOffRate', money);
    get('labourHours', function (x) { return x >= 0 && x <= 1000; }); get('labourRate', money);
    get('skips', function (x) { return x >= 0 && x <= 100 && Math.floor(x) === x; }); get('skipPrice', money);
    get('accessDays', function (x) { return x >= 0 && x <= 365; }); get('accessRate', money);
    get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    if (errors.length) return { valid: false, errors: errors };
    var imp = v.units === 'imperial', plan = 0, area = 0;
    var rows = planes.map(function (p) {
      var pa = p.length * p.width, f = factor(v.pitchMode, p.pitch), ta = pa * f; plan += pa; area += ta;
      return { name: p.name, planArea: c(pa), pitch: p.pitch, factor: Math.round(f * 10000) / 10000, trueArea: c(ta) };
    });
    // per-unit prices and hours apply to m2 (metric) or squares (imperial)
    var units = imp ? area / 100 : area, matUnits = units * (1 + v.wastePct / 100);
    var squares = imp ? area / 100 : area / SQ_M2, m2 = imp ? area * SQ_M2 / 100 : area;
    var covering = matUnits * v.materialPrice, underlay = matUnits * v.underlayPrice, ridge = v.ridgeLength * v.ridgePrice, gutters = v.gutterLength * v.gutterPrice;
    var materials = covering + underlay + ridge + gutters, hours = units * v.labourHours, labour = hours * v.labourRate;
    var tearOff = units * v.layers * v.tearOffRate, skips = v.skips * v.skipPrice, disposal = tearOff + skips, access = v.accessDays * v.accessRate;
    var cost = materials + labour + disposal + access, price = cost * (1 + v.markupPct / 100), profit = price - cost;
    return { valid: true, errors: [], inputs: v, rows: rows, planArea: c(plan), trueArea: c(area), avgFactor: plan > 0 ? Math.round(area / plan * 10000) / 10000 : null,
      areaUnits: c(units), materialUnits: c(matUnits), squares: c(squares), m2: c(m2),
      covering: c(covering), underlay: c(underlay), ridge: c(ridge), gutters: c(gutters), materials: c(materials),
      labourHoursTotal: c(hours), labour: c(labour), tearOff: c(tearOff), skips: c(skips), disposal: c(disposal), access: c(access),
      cost: c(cost), price: c(price), profit: c(profit), marginPct: price > 0 ? c(profit / price * 100) : null,
      pricePerUnit: units > 0 ? c(price / units) : null, pricePerSquare: squares > 0 ? c(price / squares) : null, pricePerM2: m2 > 0 ? c(price / m2) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_PLANES: MAX_PLANES, SQ_M2: SQ_M2, num: num, factor: factor, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RoofingCalc = api;
})(this);
