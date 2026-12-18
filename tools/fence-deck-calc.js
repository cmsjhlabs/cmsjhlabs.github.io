(function (root) {
  // Fence and deck materials takeoff and quote (an estimate from the figures entered).
  //   units: metres (widths and gaps in mm) or feet (widths and gaps in inches)
  //   FENCE: bays = ceil(run / post spacing);  posts = bays + 1;  rails = bays x rails per bay x (1 + waste), rounded up
  //          pickets = ceil(run / (picket width + gap)) x (1 + waste), rounded up;  concrete bags = posts x bags per post, rounded up
  //          labour hours = run / metres (or feet) per hour;  removal = old fence length x rate
  //   DECK:  boards run along the length;  board rows = ceil(width / (board width + gap));  board run = rows x length x (1 + waste)
  //          joists = ceil(length / joist spacing) + 1, each as long as the width;  joist run = joists x width x (1 + waste)
  //          bearers = ceil(width / bearer spacing) + 1, each as long as the length;  bearer run = bearers x length x (1 + waste)
  //          screws = board rows x joists x screws per crossing;  labour hours = area / m2 (or sq ft) per hour;  removal = old deck area x rate
  //   materials = sum of quantity x price + other materials;  labour cost = hours x cost rate;  labour charge = hours x charge rate
  //   cost = materials + removal + labour cost;  price = (materials + removal) x (1 + markup %) + labour charge
  //   profit = price - cost;  margin = profit / price;  price per metre of fence or per m2 of deck
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function up(x) { return Math.ceil(x - 1e-9); }
  var DEFAULTS = { mode: 'fence', units: 'metric',
    runLength: 30, height: 1.8, postSpacing: 2.4, railsPerBay: 3, picketWidth: 90, picketGap: 10, bagsPerPost: 2,
    postPrice: 35, railPrice: 15, picketPrice: 4.5, bagPrice: 9, fenceRate: 2, oldLength: 30, oldLengthRate: 8,
    deckLength: 5, deckWidth: 4, boardWidth: 140, boardGap: 5, joistSpacing: 450, bearerSpacing: 1.8, screwsPerCrossing: 2,
    boardPrice: 9, joistPrice: 8, bearerPrice: 14, screwPrice: 0.12, deckRate: 0.8, oldArea: 0, oldAreaRate: 15,
    otherMaterials: 0, wastePct: 10, labourCost: 40, chargeRate: 75, markupPct: 20 };
  var FENCE = ['runLength', 'height', 'postSpacing', 'railsPerBay', 'picketWidth', 'picketGap', 'bagsPerPost', 'postPrice', 'railPrice', 'picketPrice', 'bagPrice', 'fenceRate', 'oldLength', 'oldLengthRate'];
  var DECK = ['deckLength', 'deckWidth', 'boardWidth', 'boardGap', 'joistSpacing', 'bearerSpacing', 'screwsPerCrossing', 'boardPrice', 'joistPrice', 'bearerPrice', 'screwPrice', 'deckRate', 'oldArea', 'oldAreaRate'];
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    v.mode = input.mode === 'deck' ? 'deck' : 'fence'; v.units = input.units === 'imperial' ? 'imperial' : 'metric';
    var imp = v.units === 'imperial', small = imp ? 12 : 1000; // mm (or inches) per metre (or foot)
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pos = function (x) { return x > 0 && x <= 1e5; }, len = function (x) { return x >= 0 && x <= 1e5; };
    var whole = function (lo, hi) { return function (x) { return x >= lo && x <= hi && Math.floor(x) === x; }; };
    if (v.mode === 'fence') {
      get('runLength', pos, true); get('height', len); get('postSpacing', pos, true); get('railsPerBay', whole(0, 10));
      get('picketWidth', pos, true); get('picketGap', function (x) { return x >= 0 && x <= 1e4; }); get('bagsPerPost', function (x) { return x >= 0 && x <= 20; });
      get('postPrice', money); get('railPrice', money); get('picketPrice', money); get('bagPrice', money);
      get('fenceRate', pos, true); get('oldLength', len); get('oldLengthRate', money);
    } else {
      get('deckLength', pos, true); get('deckWidth', pos, true); get('boardWidth', pos, true); get('boardGap', function (x) { return x >= 0 && x <= 1e4; });
      get('joistSpacing', pos, true); get('bearerSpacing', pos, true); get('screwsPerCrossing', whole(0, 10));
      get('boardPrice', money); get('joistPrice', money); get('bearerPrice', money); get('screwPrice', money);
      get('deckRate', pos, true); get('oldArea', len); get('oldAreaRate', money);
    }
    get('otherMaterials', money); get('wastePct', function (x) { return x >= 0 && x <= 100; });
    get('labourCost', money); get('chargeRate', money); get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    if (errors.length) return { valid: false, errors: errors };
    var w = 1 + v.wastePct / 100, items = [], hours, removal, size, fenceArea = null, counts = {};
    function item(key, name, qty, unit, price) { var cost = qty * price; items.push({ key: key, name: name, qty: Math.round(qty * 100) / 100, unit: unit, price: price, cost: c(cost) }); counts[key] = Math.round(qty * 100) / 100; return cost; }
    var materials = 0, L = imp ? 'ft' : 'm';
    if (v.mode === 'fence') {
      var bays = up(v.runLength / v.postSpacing), posts = bays + 1, railsExact = bays * v.railsPerBay, rails = up(railsExact * w);
      var picketsExact = up(v.runLength * small / (v.picketWidth + v.picketGap)), pickets = up(picketsExact * w), bags = up(posts * v.bagsPerPost);
      materials += item('posts', 'Posts', posts, 'each', v.postPrice);
      materials += item('rails', 'Rails', rails, 'each', v.railPrice);
      materials += item('pickets', 'Pickets', pickets, 'each', v.picketPrice);
      materials += item('bags', 'Concrete bags', bags, 'bags', v.bagPrice);
      counts.bays = bays; counts.railsExact = railsExact; counts.picketsExact = picketsExact;
      hours = v.runLength / v.fenceRate; removal = v.oldLength * v.oldLengthRate; size = v.runLength; fenceArea = c(v.runLength * v.height);
    } else {
      var area = v.deckLength * v.deckWidth, rows = up(v.deckWidth * small / (v.boardWidth + v.boardGap));
      var joists = up(v.deckLength * small / v.joistSpacing) + 1, bearers = up(v.deckWidth / v.bearerSpacing) + 1;
      materials += item('boards', 'Decking boards', rows * v.deckLength * w, L, v.boardPrice);
      materials += item('joists', 'Joists', joists * v.deckWidth * w, L, v.joistPrice);
      materials += item('bearers', 'Bearers', bearers * v.deckLength * w, L, v.bearerPrice);
      materials += item('screws', 'Screws', rows * joists * v.screwsPerCrossing, 'each', v.screwPrice);
      counts.rows = rows; counts.joistCount = joists; counts.bearerCount = bearers;
      hours = area / v.deckRate; removal = v.oldArea * v.oldAreaRate; size = area;
    }
    if (v.otherMaterials > 0) { items.push({ key: 'other', name: 'Other materials', qty: 1, unit: 'lot', price: v.otherMaterials, cost: c(v.otherMaterials) }); materials += v.otherMaterials; }
    var labourCost = hours * v.labourCost, labourCharge = hours * v.chargeRate, cost = materials + removal + labourCost;
    var materialsCharge = (materials + removal) * (1 + v.markupPct / 100), price = materialsCharge + labourCharge, profit = price - cost;
    return { valid: true, errors: [], inputs: v, items: items, counts: counts, fenceArea: fenceArea, size: c(size),
      materials: c(materials), removal: c(removal), labourHours: c(hours), labourCost: c(labourCost), labourCharge: c(labourCharge),
      materialsCharge: c(materialsCharge), cost: c(cost), price: c(price), profit: c(profit), isLoss: profit < -0.005,
      marginPct: price > 0 ? c(profit / price * 100) : null, pricePerUnit: size > 0 ? c(price / size) : null,
      labourLoss: v.chargeRate < v.labourCost };
  }
  var api = { DEFAULTS: DEFAULTS, FENCE: FENCE, DECK: DECK, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FenceDeckCalc = api;
})(this);
