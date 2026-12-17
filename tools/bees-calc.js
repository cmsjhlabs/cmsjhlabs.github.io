(function (root) {
  // Honey harvest and beekeeping profit for one year (up to 4 jar sizes):
  //   harvest = hives x expected kg per hive;  honey to sell = harvest x (1 - loss %)  (honey lost, spilled or kept back)
  //   honey for each jar size = honey to sell x share %;  jars = whole jars only: floor(honey kg x 1000 / jar size g)
  //   jar sales = jars x price per jar;  jars and labels = jars x jar + label cost;  market fees = jar sales x fee %
  //   hive costs = hives x (treatments + feed + replacement queens + equipment depreciation) per hive per year
  //   income = jar sales + wax and other income;  costs = hive costs + jars and labels + market fees;  profit = income - costs
  //   profit per hive = profit / hives;  cost per kg = costs / kg jarred;  average price per kg = jar sales / kg jarred
  //   break-even price per kg = (hive costs + jars and labels - wax and other income) / (kg jarred x (1 - fee %))
  // Money is rounded to the cent at each step.
  var MAX = 4;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { hives: 10, kgPerHive: 25, loss: 8, other: 150, treatments: 25, feed: 30, queens: 15, equipment: 40, feePct: 5, jars: [
    { size: 500, share: 50, price: 12, cost: 1.1 },
    { size: 250, share: 30, price: 7, cost: 0.9 },
    { size: 1000, share: 20, price: 20, cost: 1.4 }] };
  // [min, max, value used when blank]
  var RULES = { loss: [0, 99, 0], other: [0, 1e7, 0], treatments: [0, 1e5, 0], feed: [0, 1e5, 0], queens: [0, 1e5, 0], equipment: [0, 1e5, 0], feePct: [0, 99, 0] };
  var COSTS = [['treatments', 'Treatments'], ['feed', 'Feed'], ['queens', 'Replacement queens'], ['equipment', 'Equipment depreciation']];
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, rows = [];
    var hives = num(input.hives); if (hives === null || !(hives >= 1 && hives <= 1e5 && hives === Math.floor(hives))) errors.push('hives');
    var kg = num(input.kgPerHive); if (kg === null || !(kg > 0 && kg <= 1000)) errors.push('kgPerHive');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    (input.jars || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var g = num(a.size), s = num(a.share), p = num(a.price), k = num(a.cost);
      if (g === null && s === null && p === null && k === null) return;
      if (s === null) s = 0; if (p === null) p = 0; if (k === null) k = 0;
      if (!(g >= 1 && g <= 1e5) || !(s >= 0 && s <= 100) || !(p >= 0 && p <= 1e5) || !(k >= 0 && k <= 1e5)) { errors.push('jar' + (i + 1)); return; }
      rows.push({ row: i + 1, size: g, share: s, price: p, cost: k });
    });
    if (errors.length) return { valid: false, errors: errors };
    var shares = rows.reduce(function (t, r) { return t + r.share; }, 0);
    if (!rows.length || !(shares > 0)) return { valid: false, errors: ['jars'] };
    if (shares > 100 + 1e-9) return { valid: false, errors: ['shares'] };
    var harvest = hives * kg, sell = harvest * (1 - v.loss / 100), T = { jars: 0, kg: 0, sales: 0, jarCost: 0 };
    var list = rows.map(function (r) {
      var honey = sell * r.share / 100, jars = Math.floor(honey * 1000 / r.size + 1e-9), inJars = jars * r.size / 1000, sales = c(jars * r.price), cost = c(jars * r.cost);
      T.jars += jars; T.kg += inJars; T.sales = c(T.sales + sales); T.jarCost = c(T.jarCost + cost);
      return { row: r.row, size: r.size, label: r.size >= 1000 ? (r.size / 1000) + ' kg' : r.size + ' g', share: r.share, price: c(r.price), cost: r.cost,
        honey: c(honey), jars: jars, inJars: c(inJars), leftover: c(honey - inJars), sales: sales, jarCost: cost, perKg: c(r.price * 1000 / r.size),
        marginPerJar: c(r.price - r.cost) };
    });
    var kgJarred = Math.round(T.kg * 1000) / 1000, fees = c(T.sales * v.feePct / 100);
    var lines = COSTS.map(function (x) { return { key: x[0], name: x[1], perHive: c(v[x[0]]), total: c(hives * v[x[0]]) }; });
    var hiveCosts = c(lines.reduce(function (t, l) { return t + l.total; }, 0)), perHiveCost = c(hiveCosts / hives);
    var income = c(T.sales + v.other), costs = c(hiveCosts + T.jarCost + fees), profit = c(income - costs);
    var beNum = hiveCosts + T.jarCost - v.other, beDen = kgJarred * (1 - v.feePct / 100);
    return { valid: true, errors: [], hives: hives, kgPerHive: kg, harvest: c(harvest), loss: v.loss, lostKg: c(harvest - sell), honey: c(sell),
      jars: list, jarCount: T.jars, kgJarred: kgJarred, notJarred: c(sell - kgJarred), unallocated: r1(100 - shares),
      sales: T.sales, other: c(v.other), income: income, jarCost: T.jarCost, feePct: v.feePct, fees: fees, costLines: lines, hiveCosts: hiveCosts, perHiveCost: perHiveCost,
      costs: costs, profit: profit, isLoss: profit < 0, perHive: c(profit / hives), margin: income > 0 ? r1(profit / income * 100) : null,
      costPerKg: kgJarred > 0 ? c(costs / kgJarred) : null, pricePerKg: kgJarred > 0 ? c(T.sales / kgJarred) : null, profitPerKg: kgJarred > 0 ? c(profit / kgJarred) : null,
      breakEvenKg: beDen > 0 ? c(Math.max(0, beNum) / beDen) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BeesCalc = api;
})(this);
