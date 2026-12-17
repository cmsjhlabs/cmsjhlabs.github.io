(function (root) {
  // Yoga and pilates studio class pass price calculator (an estimate for one typical class):
  //   value per visit: class pack = pack price / classes in the pack;  unlimited membership = monthly price / expected visits per month
  //   discount vs drop-in = 1 - value per visit / drop-in price
  //   visit mix: each pass has a share of visits %; drop-in visits are the rest (100% - the pass shares)
  //   average revenue per visit = sum of share x value per visit (drop-ins at the drop-in price)
  //   revenue per class = average attendance x average revenue per visit
  //   instructor pay = a fixed amount per class, or a % of the class revenue;  class costs = instructor pay + room rent per class
  //   profit per class = revenue - instructor pay - room rent;  fill rate = attendance / capacity
  //   break-even attendance = room rent (+ fixed pay) / (revenue per visit x (1 - pay %)), rounded up to whole people
  var MAX = 4;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function up(x) { return Math.ceil(x - 1e-9); }
  var DEFAULTS = { dropIn: 20, unlimitedPrice: 150, unlimitedVisits: 10, unlimitedShare: 25, payMode: 'class', pay: 60, rent: 40, attendance: 12, capacity: 20,
    packs: [{ name: '5-class pack', classes: 5, price: 90, share: 15 }, { name: '10-class pack', classes: 10, price: 160, share: 30 },
      { name: '20-class pack', classes: 20, price: 280, share: 15 }] };
  // [min, max, value when blank, whole number]
  var RULES = { dropIn: [0, 1e5, null], unlimitedPrice: [0, 1e6, null], unlimitedVisits: [0, 1000, null], unlimitedShare: [0, 100, 0], pay: [0, 1e6, 0],
    rent: [0, 1e6, 0], attendance: [0, 10000, null], capacity: [1, 10000, null, true] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, passes = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    var payMode = blank(input.payMode) ? 'class' : String(input.payMode).trim().toLowerCase();
    if (payMode !== 'class' && payMode !== 'percent') errors.push('payMode');
    else if (payMode === 'percent' && v.pay > 100) errors.push('pay');
    if (v.dropIn === null || v.dropIn === 0) { if (errors.indexOf('dropIn') < 0) errors.push('dropIn'); }
    if (v.attendance === null && errors.indexOf('attendance') < 0) errors.push('attendance');
    if (v.capacity === null && errors.indexOf('capacity') < 0) errors.push('capacity');
    if (v.attendance !== null && v.capacity !== null && v.attendance > v.capacity && errors.indexOf('attendance') < 0) errors.push('attendance');
    (input.packs || []).slice(0, MAX).forEach(function (p, i) {
      p = p || {};
      var name = blank(p.name) ? '' : String(p.name).trim(), c = num(p.classes), pr = num(p.price), s = num(p.share);
      if (!name && c === null && pr === null && s === null) return;
      if (!(c !== null && c >= 1 && c <= 1000 && c === Math.floor(c) && pr !== null && pr > 0 && pr <= 1e6 && (s === null || (s >= 0 && s <= 100)))) { errors.push('pack' + (i + 1)); return; }
      passes.push({ name: name || c + '-class pack', kind: 'pack', classes: c, price: pr, share: s === null ? 0 : s, value: pr / c });
    });
    if (v.unlimitedPrice !== null || v.unlimitedShare > 0) {
      if (!(v.unlimitedPrice > 0 && v.unlimitedVisits > 0)) errors.push('unlimited');
      else passes.push({ name: 'Unlimited membership', kind: 'unlimited', classes: v.unlimitedVisits, price: v.unlimitedPrice, share: v.unlimitedShare, value: v.unlimitedPrice / v.unlimitedVisits });
    }
    if (errors.length) return { valid: false, errors: errors };
    var passShare = passes.reduce(function (s, p) { return s + p.share; }, 0);
    if (passShare > 100 + 1e-9) return { valid: false, errors: ['shares'] };
    var dropShare = 100 - passShare, rpvRaw = dropShare / 100 * v.dropIn;
    passes.forEach(function (p) { rpvRaw += p.share / 100 * p.value; p.perVisit = r2(p.value); p.discount = r1((1 - p.value / v.dropIn) * 100); p.atDropIn = r2(p.classes * v.dropIn); p.saving = r2(p.classes * v.dropIn - p.price); });
    var rpv = r2(rpvRaw), revenue = r2(v.attendance * rpv), pct = payMode === 'percent' ? v.pay / 100 : 0;
    var pay = payMode === 'percent' ? r2(revenue * pct) : r2(v.pay), rent = r2(v.rent), costs = r2(pay + rent), profit = r2(revenue - costs);
    var fixed = payMode === 'percent' ? rent : r2(v.pay + rent), perHead = rpv * (1 - pct);
    var be = perHead > 1e-9 ? up(fixed / perHead) : null;
    var fullRev = r2(v.capacity * rpv), fullProfit = r2(fullRev - (payMode === 'percent' ? r2(fullRev * pct) : r2(v.pay)) - rent);
    var cheapest = passes.slice().sort(function (a, b) { return a.value - b.value; })[0] || null;
    return { valid: true, errors: [], passes: passes.map(function (p) { return { name: p.name, kind: p.kind, classes: p.classes, price: r2(p.price), share: p.share,
        perVisit: p.perVisit, discount: p.discount, atDropIn: p.atDropIn, saving: p.saving }; }),
      dropIn: v.dropIn, dropShare: r1(dropShare), revenuePerVisit: rpv, attendance: v.attendance, capacity: v.capacity, fillRate: r1(v.attendance / v.capacity * 100),
      revenue: revenue, payMode: payMode, pay: pay, rent: rent, costs: costs, profit: profit, loss: profit < 0, margin: revenue > 0 ? r1(profit / revenue * 100) : null,
      profitPerAttendee: v.attendance > 0 ? r2(profit / v.attendance) : null, breakEven: be, breakEvenFill: be === null ? null : r1(be / v.capacity * 100),
      breakEvenOverCapacity: be !== null && be > v.capacity, fullRevenue: fullRev, fullProfit: fullProfit,
      cheapest: cheapest ? { name: cheapest.name, perVisit: r2(cheapest.value), discount: r1((1 - cheapest.value / v.dropIn) * 100) } : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YogaCalc = api;
})(this);
