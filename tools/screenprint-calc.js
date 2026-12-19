(function (root) {
  // Screen printing and embroidery price-break quote (an estimate).
  //   screen printing setup = print locations x colours per location x setup cost per screen
  //   embroidery setup = digitising fee; stitch cost per garment = stitches / 1,000 x cost per 1,000 stitches
  //   setup per garment = setup / quantity (so it shrinks as the quantity grows)
  //   cost per garment = garment + setup per garment + stitch cost (embroidery) + ink or thread + press minutes / 60 x labour rate
  //   price per garment = cost / (1 - target margin %), rounded to the cent; job total = price per garment x quantity
  //   the same is worked out at up to four quantity breaks
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { method: 'screen', quantity: 48, garmentCost: 4.5, locations: 2, colours: 3, setupPerScreen: 20,
    stitches: 8000, per1000: 0.4, digitising: 45, inkCost: 0.6, pressMinutes: 1.5, labourRate: 30, targetPct: 40,
    break1: 12, break2: 24, break3: 48, break4: 100 };
  var BREAKS = ['break1', 'break2', 'break3', 'break4'];
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, opt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } if (opt) { v[k] = null; return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, qty = function (x) { return x >= 1 && x <= 1e6 && Math.floor(x) === x; };
    v.method = input.method === 'embroidery' ? 'embroidery' : 'screen';
    get('quantity', qty, true); get('garmentCost', money);
    get('locations', function (x) { return x >= 0 && x <= 20 && Math.floor(x) === x; }); get('colours', function (x) { return x >= 0 && x <= 20 && Math.floor(x) === x; }); get('setupPerScreen', money);
    get('stitches', function (x) { return x >= 0 && x <= 1e6; }); get('per1000', money); get('digitising', money);
    get('inkCost', money); get('pressMinutes', function (x) { return x >= 0 && x <= 600; }); get('labourRate', money);
    get('targetPct', function (x) { return x >= 0 && x < 100; });
    BREAKS.forEach(function (k) { get(k, qty, false, true); });
    if (errors.length) return { valid: false, errors: errors };
    var emb = v.method === 'embroidery', screens = emb ? 0 : v.locations * v.colours, setup = emb ? v.digitising : screens * v.setupPerScreen;
    var stitch = emb ? v.stitches / 1000 * v.per1000 : 0, labour = v.pressMinutes / 60 * v.labourRate;
    var running = v.garmentCost + stitch + v.inkCost + labour, k = 1 - v.targetPct / 100;
    function at(q) { var sp = setup / q, cost = running + sp, price = c(cost / k), total = c(price * q);
      return { quantity: q, setupPerGarment: c(sp), costPerGarment: c(cost), pricePerGarment: price, jobTotal: total, jobCost: c(cost * q), profit: c(total - cost * q) }; }
    var main = at(v.quantity), breaks = BREAKS.filter(function (b) { return v[b] != null; }).map(function (b) { return at(v[b]); });
    return { valid: true, errors: [], inputs: v, embroidery: emb, screens: screens, setup: c(setup), stitchCost: c(stitch), labourPerGarment: c(labour),
      runningCost: c(running), setupPerGarment: main.setupPerGarment, costPerGarment: main.costPerGarment, pricePerGarment: main.pricePerGarment,
      jobTotal: main.jobTotal, jobCost: main.jobCost, profit: main.profit, breaks: breaks };
  }
  var api = { DEFAULTS: DEFAULTS, BREAKS: BREAKS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ScreenprintCalc = api;
})(this);
