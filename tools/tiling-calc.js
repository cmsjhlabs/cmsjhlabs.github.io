(function (root) {
  // Tile quantity and tiling quote (an estimate from the figures entered).
  //   up to 4 areas: length x width, or a typed area; surface floor or wall; layout straight, diagonal or herringbone
  //   area with waste = area x (1 + the waste % for that layout)
  //   boxes = area with waste / area per box, rounded up;  tile cost = boxes x cost per box
  //   tiles = area with waste / tile area, rounded up (tile size typed as "600 x 300": mm in metric, inches in imperial)
  //   adhesive bags = total area / area per bag, rounded up;  grout bags = total area / area per bag, rounded up
  //   waterproofing = waterproofed area x cost per unit area
  //   materials cost = tiles + adhesive + grout + waterproofing;  materials charged = materials cost x (1 + markup %)
  //   labour = floor area x floor rate + wall area x wall rate + strip-out area x strip-out rate
  //   quote ex tax = materials charged + labour;  tax = quote x tax %
  //   labour cost = labour x your labour cost %;  job cost = materials cost + labour cost
  //   profit = quote ex tax - job cost;  margin = profit / quote ex tax;  price per unit area = quote ex tax / total area
  // Metric: square metres and tile sizes in mm. Imperial: square feet and tile sizes in inches. Money is rounded to the cent.
  var MAX_AREAS = 4, SURFACES = ['floor', 'wall'], LAYOUTS = ['straight', 'diagonal', 'herringbone'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function up(x) { return Math.ceil(x - 1e-9); }
  function tileSize(s) {
    if (blank(s)) return null;
    var m = String(s).trim().match(/^(\d+(?:\.\d+)?)\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)$/i);
    if (!m) return NaN; var a = Number(m[1]), b = Number(m[2]); return a > 0 && b > 0 && a <= 5000 && b <= 5000 ? [a, b] : NaN;
  }
  var DEFAULTS = { units: 'metric', wasteStraight: 10, wasteDiagonal: 15, wasteHerringbone: 20,
    areas: [{ name: 'Bathroom floor', length: 2.4, width: 1.8, area: '', surface: 'floor', layout: 'straight', tile: '600 x 300', perBox: 1.44, boxCost: 52 },
      { name: 'Bathroom walls', length: '', width: '', area: 16.5, surface: 'wall', layout: 'straight', tile: '300 x 600', perBox: 1.08, boxCost: 38 },
      { name: 'Kitchen splashback', length: 3.2, width: 0.6, area: '', surface: 'wall', layout: 'herringbone', tile: '75 x 300', perBox: 0.54, boxCost: 45 },
      { name: '', length: '', width: '', area: '', surface: 'floor', layout: 'straight', tile: '', perBox: '', boxCost: '' }],
    adhesiveCoverage: 4, adhesiveCost: 32, groutCoverage: 10, groutCost: 24, waterproofArea: 8, waterproofCost: 18,
    floorRate: 75, wallRate: 85, stripArea: 20, stripRate: 25, markupPct: 20, labourCostPct: 60, taxPct: 10 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, pos = function (x) { return x > 0 && x <= 1e6; }, area = function (x) { return x >= 0 && x <= 1e6; };
    v.units = input.units === 'imperial' ? 'imperial' : 'metric';
    get('wasteStraight', pct); get('wasteDiagonal', pct); get('wasteHerringbone', pct);
    get('adhesiveCoverage', pos, true); get('adhesiveCost', money); get('groutCoverage', pos, true); get('groutCost', money);
    get('waterproofArea', area); get('waterproofCost', money); get('floorRate', money); get('wallRate', money);
    get('stripArea', area); get('stripRate', money); get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    get('labourCostPct', function (x) { return x >= 0 && x <= 200; }); get('taxPct', pct);
    var tileDiv = v.units === 'imperial' ? 144 : 1e6, areas = [];
    (input.areas || []).slice(0, MAX_AREAS).forEach(function (a, i) {
      a = a || {}; var L = num(a.length), W = num(a.width), A = num(a.area), pb = num(a.perBox), bc = num(a.boxCost), ts = tileSize(a.tile);
      if (L === null && W === null && A === null && pb === null && bc === null && ts === null) return;
      var bad = false, ar;
      if (A !== null) { if (!(A > 0 && A <= 1e6)) bad = true; ar = A; }
      else if (L === null || W === null || !(L > 0 && L <= 1e4) || !(W > 0 && W <= 1e4)) bad = true; else ar = L * W;
      var surface = SURFACES.indexOf(a.surface) >= 0 ? a.surface : (blank(a.surface) ? 'floor' : (bad = true, 'floor'));
      var layout = LAYOUTS.indexOf(a.layout) >= 0 ? a.layout : (blank(a.layout) ? 'straight' : (bad = true, 'straight'));
      if (pb === null || !(pb > 0 && pb <= 1e5)) bad = true; if (bc === null) bc = 0; else if (!(bc >= 0 && bc <= 1e7)) bad = true;
      if (typeof ts === "number") bad = true;
      if (bad) { errors.push('area' + (i + 1)); return; }
      areas.push({ name: String(a.name || '').trim() || 'Area ' + (i + 1), area: ar, surface: surface, layout: layout, perBox: pb, boxCost: bc, tile: ts });
    });
    if (!errors.length && !areas.length) errors.push('areas');
    if (errors.length) return { valid: false, errors: errors };
    var waste = { straight: v.wasteStraight, diagonal: v.wasteDiagonal, herringbone: v.wasteHerringbone };
    var total = 0, floor = 0, wall = 0, tilesCost = 0, boxesTotal = 0;
    var out = areas.map(function (a) {
      var w = a.area * (1 + waste[a.layout] / 100), boxes = up(w / a.perBox), cost = boxes * a.boxCost;
      total += a.area; if (a.surface === 'wall') wall += a.area; else floor += a.area; tilesCost += cost; boxesTotal += boxes;
      return { name: a.name, surface: a.surface, layout: a.layout, area: c(a.area), wastePct: waste[a.layout], areaWithWaste: c(w), perBox: a.perBox, boxCost: a.boxCost,
        boxes: boxes, cost: c(cost), tiles: a.tile ? up(w / (a.tile[0] * a.tile[1] / tileDiv)) : null, tileSize: a.tile, spare: c(boxes * a.perBox - w) };
    });
    var adhesiveBags = up(total / v.adhesiveCoverage), groutBags = up(total / v.groutCoverage);
    var adhesive = adhesiveBags * v.adhesiveCost, grout = groutBags * v.groutCost, waterproof = v.waterproofArea * v.waterproofCost;
    var materials = tilesCost + adhesive + grout + waterproof, materialsCharged = materials * (1 + v.markupPct / 100);
    var labourFloor = floor * v.floorRate, labourWall = wall * v.wallRate, strip = v.stripArea * v.stripRate, labour = labourFloor + labourWall + strip;
    var ex = materialsCharged + labour, tax = ex * v.taxPct / 100, labourCost = labour * v.labourCostPct / 100, cost = materials + labourCost, profit = ex - cost;
    return { valid: true, errors: [], inputs: v, areas: out, totalArea: c(total), floorArea: c(floor), wallArea: c(wall), boxes: boxesTotal,
      tilesCost: c(tilesCost), adhesiveBags: adhesiveBags, adhesiveCost: c(adhesive), groutBags: groutBags, groutCost: c(grout), waterproofCost: c(waterproof),
      materialsCost: c(materials), materialsCharged: c(materialsCharged), materialsMarkup: c(materialsCharged - materials),
      labourFloor: c(labourFloor), labourWall: c(labourWall), stripOut: c(strip), labour: c(labour),
      quoteEx: c(ex), tax: c(tax), quoteInc: c(ex + tax), labourCost: c(labourCost), jobCost: c(cost), profit: c(profit), isLoss: profit < -0.005,
      marginPct: ex > 0 ? c(profit / ex * 100) : null, pricePerArea: total > 0 ? c(ex / total) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_AREAS: MAX_AREAS, SURFACES: SURFACES, LAYOUTS: LAYOUTS, num: num, tileSize: tileSize, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TilingQuoteCalc = api;
})(this);
