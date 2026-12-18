(function (root) {
  // Car wash price per wash, package mix and membership profit for a month (an estimate from the figures entered).
  //   cost per wash = chemicals + water litres / 1,000 x water price per kL + kWh x electricity price
  //   profit per wash = price - cost per wash;  the mix % is scaled so the packages add to 100%
  //   blended price, cost and profit per wash = sum of mix share x package figure
  //   pay-per-wash washes a month = washes per day x open days;  wash revenue = washes x blended price
  //   membership revenue = members x membership price;  member washes = members x washes per member a month
  //   member wash cost = member washes x cost per wash of the package chosen as the cost basis
  //   profit = wash revenue + membership revenue - wash costs - member wash costs - monthly fixed costs
  //   break-even pay-per-wash washes a day = (fixed costs - membership profit) / blended profit per wash / open days
  // Money is rounded to the cent and percentages to 2 decimals.
  var MAX_PACKAGES = 4;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function c4(x) { return Math.round(x * 10000 + (x >= 0 ? 1e-7 : -1e-7)) / 10000; }
  var DEFAULTS = { packages: [{ name: 'Basic', price: 12, chem: 0.6, water: 120, kwh: 1.5, mix: 50 }, { name: 'Deluxe', price: 18, chem: 1.1, water: 140, kwh: 2, mix: 30 },
    { name: 'Ultimate', price: 25, chem: 1.8, water: 160, kwh: 2.5, mix: 20 }],
    waterPrice: 3, elecPrice: 0.3, washesPerDay: 120, openDays: 30, fixedCosts: 38000,
    memberPrice: 35, members: 300, memberWashes: 3, memberBasis: 2 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; };
    var pk = [];
    (input.packages || []).slice(0, MAX_PACKAGES).forEach(function (p, i) {
      p = p || {}; var nm = String(p.name == null ? '' : p.name).trim(), f = {}, any = false, bad = false;
      ['price', 'chem', 'water', 'kwh', 'mix'].forEach(function (k) { f[k] = num(p[k]); if (f[k] !== null) any = true; });
      if (!any) { if (nm) errors.push('package' + (i + 1)); return; }
      if (f.price === null || !(f.price >= 0 && f.price <= 1e5)) bad = true;
      ['chem', 'water', 'kwh'].forEach(function (k) { if (f[k] === null) f[k] = 0; else if (!(f[k] >= 0 && f[k] <= 1e5)) bad = true; });
      if (f.mix === null) f.mix = 0; else if (!(f.mix >= 0 && f.mix <= 100)) bad = true;
      if (bad) { errors.push('package' + (i + 1)); return; }
      pk.push({ n: i + 1, name: nm || 'Package ' + (i + 1), price: f.price, chem: f.chem, water: f.water, kwh: f.kwh, mix: f.mix });
    });
    if (!pk.length && !errors.length) errors.push('packages');
    var mixTotal = pk.reduce(function (s, p) { return s + p.mix; }, 0);
    if (pk.length && !errors.length && !(mixTotal > 0)) errors.push('mix');
    get('waterPrice', money); get('elecPrice', money);
    get('washesPerDay', function (x) { return x >= 0 && x <= 100000; }, true);
    get('openDays', function (x) { return x >= 1 && x <= 31; }, true);
    get('fixedCosts', money);
    get('memberPrice', money); get('members', function (x) { return x >= 0 && x <= 1e6 && Math.floor(x) === x; });
    get('memberWashes', function (x) { return x >= 0 && x <= 100; });
    var mb = num(input.memberBasis); if (mb === null) mb = 1;
    if (!errors.length && !(pk.some(function (p) { return p.n === mb; }))) errors.push('memberBasis');
    if (errors.length) return { valid: false, errors: errors };
    var bp = 0, bc = 0;
    var rows = pk.map(function (p) {
      var water = p.water / 1000 * v.waterPrice, elec = p.kwh * v.elecPrice, cost = p.chem + water + elec, share = p.mix / mixTotal;
      bp += share * p.price; bc += share * cost;
      return { n: p.n, name: p.name, price: p.price, chem: p.chem, waterCost: c4(water), elecCost: c4(elec), cost: c(cost), _cost: cost,
        profit: c(p.price - cost), marginPct: p.price > 0 ? c((p.price - cost) / p.price * 100) : null, sharePct: c(share * 100), _share: share };
    });
    var washes = v.washesPerDay * v.openDays, washRevenue = washes * bp, washCost = washes * bc;
    rows.forEach(function (r) { r.washes = c(washes * r._share); r.revenue = c(washes * r._share * r.price); r.monthProfit = c(washes * r._share * (r.price - r._cost)); });
    var basis = rows.filter(function (r) { return r.n === mb; })[0];
    var basisCost = basis._cost, memberRevenue = v.members * v.memberPrice, memberWashes = v.members * v.memberWashes, memberCost = memberWashes * basisCost;
    var memberProfit = memberRevenue - memberCost, revenue = washRevenue + memberRevenue, varCost = washCost + memberCost, profit = revenue - varCost - v.fixedCosts;
    var bpw = bp - bc, need = v.fixedCosts - memberProfit, beDay = bpw > 0 ? Math.max(0, need) / bpw / v.openDays : null;
    rows.forEach(function (r) { delete r._cost; delete r._share; });
    return { valid: true, errors: [], inputs: v, rows: rows, mixTotal: c(mixTotal), mixScaled: Math.abs(mixTotal - 100) > 1e-9,
      blendedPrice: c(bp), blendedCost: c(bc), blendedProfit: c(bpw), blendedMarginPct: bp > 0 ? c(bpw / bp * 100) : null,
      washes: c(washes), washRevenue: c(washRevenue), washCost: c(washCost),
      memberBasis: basis.name, memberBasisCost: basis.cost, memberRevenue: c(memberRevenue), memberWashes: c(memberWashes), memberCost: c(memberCost),
      memberProfit: c(memberProfit), profitPerMember: c(v.memberPrice - v.memberWashes * basisCost),
      memberPricePerWash: v.memberWashes > 0 ? c(v.memberPrice / v.memberWashes) : null,
      totalWashes: c(washes + memberWashes), washesPerDayAll: c((washes + memberWashes) / v.openDays),
      revenue: c(revenue), variableCost: c(varCost), fixedCosts: c(v.fixedCosts), profit: c(profit), marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < 0,
      breakEvenPerDay: beDay === null ? null : c(beDay), membersCoverFixed: need <= 0 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_PACKAGES: MAX_PACKAGES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CarwashCalc = api;
})(this);
