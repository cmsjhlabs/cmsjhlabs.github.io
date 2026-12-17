(function (root) {
  // Restaurant labour cost % (one day or one week):
  //   role cost = hours x hourly rate x (1 + on-cost %);  labour cost = sum of role costs;  labour % = labour cost / sales
  //   cost of goods = food purchases + beverage purchases;  prime cost = labour cost + cost of goods;  prime cost % = prime cost / sales
  //   sales per labour hour = sales / hours;  spend per cover = sales / covers;  average labour cost per hour = labour cost / hours
  //   labour target cost = sales x target labour %;  hours to add (+) or cut (-) = (target cost - labour cost) / average cost per hour
  //   prime target: labour room = sales x target prime % - cost of goods - labour cost, in hours the same way
  var MAX = 6;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function inR(v, lo, hi) { return v >= lo && v <= hi; }
  var R = function (name, hours, rate, oncost) { return { name: name, hours: hours, rate: rate, oncost: oncost }; };
  var DEFAULTS = { period: 'day', sales: 8000, covers: 180, food: 2200, beverage: 560, targetLabour: 28, targetPrime: 62, roles: [
    R('Head chef', 10, 32, 15), R('Cooks', 16, 25, 15), R('Kitchen hands', 12, 22, 12),
    R('Floor staff', 24, 24, 12), R('Bar staff', 8, 26, 12), R('Manager', 10, 35, 15)] };
  function calculate(input) {
    input = input || {}; var errors = [], rows = [];
    var period = input.period === 'week' ? 'week' : 'day';
    var sales = num(input.sales), covers = num(input.covers), food = num(input.food), bev = num(input.beverage), tl = num(input.targetLabour), tp = num(input.targetPrime);
    if (sales === null || !inR(sales, 0.01, 1e8)) errors.push('sales');
    if (covers === null) covers = 0; if (!inR(covers, 0, 1e6)) errors.push('covers');
    if (food === null) food = 0; if (!inR(food, 0, 1e8)) errors.push('food');
    if (bev === null) bev = 0; if (!inR(bev, 0, 1e8)) errors.push('beverage');
    if (tl !== null && !inR(tl, 0.1, 100)) errors.push('targetLabour');
    if (tp !== null && !inR(tp, 0.1, 200)) errors.push('targetPrime');
    (input.roles || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim();
      var v = { hours: num(a.hours), rate: num(a.rate), oncost: num(a.oncost) };
      if (!name && v.hours === null && v.rate === null && v.oncost === null) return;
      Object.keys(v).forEach(function (k) { if (v[k] === null) v[k] = 0; });
      if (!inR(v.hours, 0, 10000) || !inR(v.rate, 0, 10000) || !inR(v.oncost, 0, 200)) { errors.push('role' + (i + 1)); return; }
      v.row = i + 1; v.name = name || 'Role ' + (i + 1); rows.push(v);
    });
    var hours = rows.reduce(function (s, o) { return s + o.hours; }, 0);
    if (!errors.length && !(hours > 0)) errors.push('roles');
    if (errors.length) return { valid: false, errors: errors };
    var labour = 0;
    var roles = rows.map(function (o) {
      var loaded = c(o.rate * (1 + o.oncost / 100)), cost = c(o.hours * o.rate * (1 + o.oncost / 100)); labour = c(labour + cost);
      return { row: o.row, name: o.name, hours: o.hours, rate: o.rate, oncost: o.oncost, loaded: loaded, cost: cost };
    });
    roles.forEach(function (o) { o.share = labour > 0 ? r1(o.cost / labour * 100) : null; o.pctSales = r1(o.cost / sales * 100); });
    var cogs = c(food + bev), prime = c(labour + cogs), perHour = labour / hours;
    var out = { valid: true, errors: [], period: period, sales: c(sales), covers: covers, hours: Math.round(hours * 100) / 100, roles: roles,
      labour: labour, labourPct: r1(labour / sales * 100), food: c(food), beverage: c(bev), cogs: cogs, cogsPct: r1(cogs / sales * 100),
      prime: prime, primePct: r1(prime / sales * 100), splh: c(sales / hours), perCover: covers > 0 ? c(sales / covers) : null,
      costPerHour: c(perHour), targetLabour: tl, targetPrime: tp };
    if (tl !== null) {
      var tc = c(sales * tl / 100), gap = c(tc - labour);
      out.labourTarget = { cost: tc, gap: gap, hours: r1(gap / perHour), over: gap < 0 };
    } else out.labourTarget = null;
    if (tp !== null) {
      var pc = c(sales * tp / 100), room = c(pc - prime);
      out.primeTarget = { cost: pc, maxLabour: c(pc - cogs), gap: room, hours: r1(room / perHour), over: room < 0 };
    } else out.primeTarget = null;
    var top = roles[0]; roles.forEach(function (o) { if (o.cost > top.cost) top = o; });
    out.top = { name: top.name, cost: top.cost, share: top.share };
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RestaurantLabourCalc = api;
})(this);
