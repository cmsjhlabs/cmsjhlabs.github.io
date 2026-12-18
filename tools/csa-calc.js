(function (root) {
  // CSA farm share / produce box subscription pricing and season profit (an estimate from the figures entered).
  //   up to 3 share types, each with a price per week, members, produce cost per box, packaging per box and % of members on delivery
  //   weekly boxes = members x (1 - pauses %)  (a paused box is not packed or charged)
  //   box revenue = boxes x price;  delivery revenue = delivered boxes x delivery fee;  processing = revenue x processing %
  //   margin per box = price - processing on the price - produce - packaging  (before delivery, pickup and fixed costs)
  //   season = weekly figures x season weeks;  pickup point costs = cost per week x season weeks
  //   season profit = revenue - processing - produce and packing - delivery cost - pickup costs - fixed costs
  //   members to break even = (fixed + pickup costs) / contribution per member, at the same share mix, rounded up
  //   overhead per box = (fixed + pickup costs) / season boxes
  //   price per box for a target margin = (produce + packaging + overhead per box) / (1 - processing % - target %)
  // Money is rounded to the cent and percentages to 2 decimals.
  var MAX_SHARES = 3;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { shares: [{ name: 'Small', price: 25, members: 60, produce: 11, packaging: 1.5, deliveryPct: 30 },
    { name: 'Standard', price: 38, members: 80, produce: 18, packaging: 2, deliveryPct: 40 },
    { name: 'Large', price: 52, members: 20, produce: 24, packaging: 2.5, deliveryPct: 50 }],
    deliveryFee: 6, deliveryCost: 5, pickupCost: 60, weeks: 20, pausePct: 5, processingPct: 3, fixedCosts: 15000, targetMargin: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    var sh = [];
    (input.shares || []).slice(0, MAX_SHARES).forEach(function (s, i) {
      s = s || {}; var nm = String(s.name == null ? '' : s.name).trim(), f = {}, any = false, bad = false;
      ['price', 'members', 'produce', 'packaging', 'deliveryPct'].forEach(function (k) { f[k] = num(s[k]); if (f[k] !== null) any = true; });
      if (!any) { if (nm) errors.push('share' + (i + 1)); return; }
      if (f.price === null || !(f.price > 0 && f.price <= 1e5)) bad = true;
      if (f.members === null || !(f.members >= 0 && f.members <= 1e6 && Math.floor(f.members) === f.members)) bad = true;
      ['produce', 'packaging'].forEach(function (k) { if (f[k] === null) f[k] = 0; else if (!money(f[k])) bad = true; });
      if (f.deliveryPct === null) f.deliveryPct = 0; else if (!pct(f.deliveryPct)) bad = true;
      if (bad) { errors.push('share' + (i + 1)); return; }
      sh.push({ n: i + 1, name: nm || 'Share ' + (i + 1), price: f.price, members: f.members, produce: f.produce, packaging: f.packaging, deliveryPct: f.deliveryPct });
    });
    if (!sh.length && !errors.length) errors.push('shares');
    if (sh.length && !errors.length && !sh.some(function (s) { return s.members > 0; })) errors.push('members');
    get('deliveryFee', money); get('deliveryCost', money); get('pickupCost', money);
    get('weeks', function (x) { return x >= 1 && x <= 53 && Math.floor(x) === x; }, true);
    get('pausePct', function (x) { return x >= 0 && x < 100; }); get('processingPct', function (x) { return x >= 0 && x < 100; }); get('fixedCosts', money);
    var tm = num(input.targetMargin); if (tm !== null && !(tm >= 0 && tm < 100)) errors.push('targetMargin');
    if (!errors.length && tm !== null && v.processingPct + tm >= 100) errors.push('targetMargin');
    if (errors.length) return { valid: false, errors: errors };
    var keep = 1 - v.pausePct / 100, proc = v.processingPct / 100, W = v.weeks;
    var boxes = 0, delivered = 0, boxRev = 0, prodPack = 0, members = 0;
    sh.forEach(function (s) {
      s.boxes = s.members * keep; s.delivered = s.boxes * s.deliveryPct / 100;
      boxes += s.boxes; delivered += s.delivered; boxRev += s.boxes * s.price; prodPack += s.boxes * (s.produce + s.packaging); members += s.members;
    });
    var delRev = delivered * v.deliveryFee, weekRev = boxRev + delRev, weekProc = weekRev * proc, delCost = delivered * v.deliveryCost;
    var revenue = weekRev * W, processing = weekProc * W, produceCost = prodPack * W, deliveryCost = delCost * W, pickup = v.pickupCost * W;
    var overheads = pickup + v.fixedCosts, variable = processing + produceCost + deliveryCost, contribution = revenue - variable, profit = contribution - overheads;
    var seasonBoxes = boxes * W, ohBox = seasonBoxes > 0 ? overheads / seasonBoxes : 0, perMember = members > 0 ? contribution / members : 0;
    var be = perMember > 0 ? overheads / perMember : null;
    var rows = sh.map(function (s) {
      var m = s.price * (1 - proc) - s.produce - s.packaging;
      return { name: s.name, price: s.price, members: s.members, boxes: c(s.boxes), delivered: c(s.delivered), seasonRevenue: c(s.boxes * s.price * W),
        marginPerBox: c(m), marginPct: c(m / s.price * 100), afterOverhead: c(m - ohBox),
        targetPrice: tm !== null ? c((s.produce + s.packaging + ohBox) / (1 - proc - tm / 100)) : null };
    });
    return { valid: true, errors: [], inputs: v, rows: rows, members: members, weeklyBoxes: c(boxes), deliveredBoxes: c(delivered), seasonBoxes: c(seasonBoxes),
      weeklyRevenue: c(weekRev), boxRevenue: c(boxRev * W), deliveryRevenue: c(delRev * W), revenue: c(revenue), processing: c(processing),
      produceCost: c(produceCost), deliveryCost: c(deliveryCost), deliveryNet: c(delRev * (1 - proc) * W - deliveryCost), pickupCost: c(pickup), fixedCosts: c(v.fixedCosts),
      costs: c(variable + overheads), profit: c(profit), marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < 0,
      avgMarginPerBox: boxes > 0 ? c((boxRev * (1 - proc) - prodPack) / boxes) : null, overheadPerBox: c(ohBox),
      contributionPerMember: c(perMember), profitPerMember: members > 0 ? c(profit / members) : null,
      breakEvenExact: be === null ? null : c(be), breakEvenMembers: be === null ? null : Math.ceil(be - 1e-9), targetMargin: tm };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_SHARES: MAX_SHARES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CsaCalc = api;
})(this);
