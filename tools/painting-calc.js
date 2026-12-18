(function (root) {
  // Painting job estimate: paint, labour, price and margin (an estimate from the figures entered).
  //   up to 8 rooms, each with length, width, height, doors, windows, trim length and whether the ceiling is painted
  //   wall area = 2 x (length + width) x height - doors x door area - windows x window area;  ceiling area = length x width (if painted)
  //   paint needed = (wall + ceiling area) x coats / coverage per unit, rounded up to whole units;  paint cost = units x price per unit
  //   sundries = paint cost x prep and sundries %;  materials cost = paint + sundries;  materials charged = materials cost x (1 + markup %)
  //   painting hours = coats x (walls / wall rate + ceilings / ceiling rate + trim / trim rate + doors x hours per door)
  //   labour hours = painting hours x (1 + prep time %);  labour cost = hours x painter cost;  labour charged = hours x charge rate
  //   estimate price = labour charged + materials charged;  profit = price - labour cost - materials cost;  margin = profit / price
  //   price per area = price / (wall + ceiling area);  days = labour hours / (painters x hours per day)
  // Works in metres and litres or feet and gallons: enter every size in the same unit. Money is rounded to the cent.
  var MAX_ROOMS = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { units: 'metric',
    rooms: [{ name: 'Living room', length: 5, width: 4, height: 2.5, doors: 2, windows: 2, trim: 16, ceiling: 'yes' },
      { name: 'Bedroom', length: 4, width: 3.5, height: 2.5, doors: 1, windows: 1, trim: 14, ceiling: 'yes' },
      { name: 'Hallway', length: 6, width: 1.5, height: 2.5, doors: 3, windows: 1, trim: 10, ceiling: 'yes' }],
    doorArea: 2, windowArea: 1.5, coats: 2, coverage: 10, paintPrice: 15, wallRate: 20, ceilingRate: 10, trimRate: 10, doorHours: 0.5,
    prepPct: 25, sundriesPct: 20, painterCost: 30, chargeRate: 55, markupPct: 20, crew: 2, hoursPerDay: 8 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pos = function (x) { return x > 0 && x <= 1e6; }, whole = function (x) { return x >= 0 && x <= 1000 && Math.floor(x) === x; };
    v.units = input.units === 'imperial' ? 'imperial' : 'metric';
    get('doorArea', function (x) { return x >= 0 && x <= 1000; }); get('windowArea', function (x) { return x >= 0 && x <= 1000; });
    get('coats', function (x) { return x >= 1 && x <= 10 && Math.floor(x) === x; }, true); get('coverage', pos, true); get('paintPrice', money);
    get('wallRate', pos, true); get('ceilingRate', pos, true); get('trimRate', pos, true); get('doorHours', function (x) { return x >= 0 && x <= 100; });
    get('prepPct', function (x) { return x >= 0 && x <= 500; }); get('sundriesPct', function (x) { return x >= 0 && x <= 500; });
    get('painterCost', money); get('chargeRate', money); get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    get('crew', function (x) { return x >= 1 && x <= 50 && Math.floor(x) === x; }, true); get('hoursPerDay', function (x) { return x > 0 && x <= 24; }, true);
    var rooms = [];
    (input.rooms || []).slice(0, MAX_ROOMS).forEach(function (r, i) {
      r = r || {}; var nm = String(r.name == null ? '' : r.name).trim(), f = {}, any = false, bad = false;
      ['length', 'width', 'height', 'doors', 'windows', 'trim'].forEach(function (k) { f[k] = num(r[k]); if (f[k] !== null) any = true; });
      if (!any) { if (nm) errors.push('room' + (i + 1)); return; }
      ['length', 'width', 'height'].forEach(function (k) { if (f[k] === null || !(f[k] > 0 && f[k] <= 1000)) bad = true; });
      ['doors', 'windows'].forEach(function (k) { if (f[k] === null) f[k] = 0; else if (!whole(f[k])) bad = true; });
      if (f.trim === null) f.trim = 0; else if (!(f.trim >= 0 && f.trim <= 1e5)) bad = true;
      if (bad) { errors.push('room' + (i + 1)); return; }
      rooms.push({ n: i + 1, name: nm || 'Room ' + (i + 1), length: f.length, width: f.width, height: f.height, doors: f.doors, windows: f.windows, trim: f.trim,
        ceiling: !(r.ceiling === false || r.ceiling === 'no') });
    });
    if (!rooms.length && !errors.some(function (e) { return /^room/.test(e); })) errors.push('rooms');
    if (errors.length) return { valid: false, errors: errors };
    rooms.forEach(function (r) {
      r.gross = 2 * (r.length + r.width) * r.height; r.openings = r.doors * v.doorArea + r.windows * v.windowArea;
      if (r.openings > r.gross) errors.push('room' + r.n);
    });
    if (errors.length) return { valid: false, errors: errors };
    var wall = 0, ceil = 0, trim = 0, doors = 0, windows = 0, hrs = 0, prep = 1 + v.prepPct / 100;
    var rows = rooms.map(function (r) {
      var w = r.gross - r.openings, cl = r.ceiling ? r.length * r.width : 0;
      var h = v.coats * (w / v.wallRate + cl / v.ceilingRate + r.trim / v.trimRate + r.doors * v.doorHours);
      wall += w; ceil += cl; trim += r.trim; doors += r.doors; windows += r.windows; hrs += h;
      return { name: r.name, wallArea: c(w), ceilingArea: c(cl), trim: c(r.trim), doors: r.doors, paint: c((w + cl) * v.coats / v.coverage), labourHours: c(h * prep) };
    });
    var area = wall + ceil, exact = area * v.coats / v.coverage, units = Math.ceil(exact - 1e-9);
    var paintCost = units * v.paintPrice, sundries = paintCost * v.sundriesPct / 100, matCost = paintCost + sundries, matCharge = matCost * (1 + v.markupPct / 100);
    var labourHours = hrs * prep, labourCost = labourHours * v.painterCost, labourCharge = labourHours * v.chargeRate;
    var price = labourCharge + matCharge, cost = labourCost + matCost, profit = price - cost, days = labourHours / (v.crew * v.hoursPerDay);
    return { valid: true, errors: [], inputs: v, rows: rows, rooms: rows.length,
      wallArea: c(wall), ceilingArea: c(ceil), paintedArea: c(area), trim: c(trim), doors: doors, windows: windows,
      paintExact: c(exact), paintUnits: units, paintCost: c(paintCost), sundries: c(sundries), materialsCost: c(matCost), materialsCharge: c(matCharge),
      paintingHours: c(hrs), prepHours: c(labourHours - hrs), labourHours: c(labourHours), labourCost: c(labourCost), labourCharge: c(labourCharge),
      price: c(price), cost: c(cost), profit: c(profit), marginPct: price > 0 ? c(profit / price * 100) : null, isLoss: profit < 0,
      pricePerArea: area > 0 ? c(price / area) : null, days: c(days), daysWhole: Math.ceil(days - 1e-9),
      profitPerHour: labourHours > 0 ? c(profit / labourHours) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_ROOMS: MAX_ROOMS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PaintingCalc = api;
})(this);
