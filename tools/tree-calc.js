(function (root) {
  // Tree service job quote: crew, equipment, green waste, stumps, permits and profit (an estimate from the figures entered).
  //   crew cost = sum of people x hours x cost rate (up to 3 roles);  crew hours = sum of people x hours
  //   equipment cost = sum of hours x cost rate (up to 4 items);  equipment charge = sum of hours x charge rate
  //   green waste = volume x disposal fee;  stump grinding = stumps x rate per stump
  //   job cost = crew + equipment cost + green waste + stump grinding + permits + traffic control - mulch or wood resale credit
  //   quote = job cost x (1 + markup %), or job cost / (1 - target margin %);  profit = quote - job cost;  margin = profit / quote
  //   revenue per crew hour = quote / crew hours;  equipment cost recovery = equipment charge / equipment cost
  // Money is rounded to the cent and percentages to 2 decimals.
  var MAX_CREW = 3, MAX_EQUIP = 4;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = {
    crew: [{ role: 'Climber', count: 1, hours: 6, rate: 45 }, { role: 'Ground crew', count: 2, hours: 6, rate: 30 }, { role: 'Supervisor', count: 1, hours: 2, rate: 50 }],
    equipment: [{ name: 'Chipper', hours: 5, cost: 25, charge: 60 }, { name: 'Truck and trailer', hours: 6, cost: 20, charge: 40 }, { name: 'Saws and climbing gear', hours: 6, cost: 5, charge: 10 }],
    wasteVolume: 12, disposalFee: 25, stumps: 3, stumpRate: 80, permits: 150, traffic: 200, mulchCredit: 60,
    priceMode: 'markup', markupPct: 60, targetMargin: 40 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 1000; };
    function rows(list, max, pre, fields, label, check) {
      var out = [];
      (list || []).slice(0, max).forEach(function (r, i) {
        r = r || {}; var nm = String(r[label] == null ? '' : r[label]).trim(), f = {}, any = false;
        fields.forEach(function (k) { f[k] = num(r[k]); if (f[k] !== null) any = true; });
        if (!any) { if (nm) errors.push(pre + (i + 1)); return; }
        if (!check(f)) { errors.push(pre + (i + 1)); return; }
        f.name = nm; f.n = i + 1; out.push(f);
      });
      return out;
    }
    var crew = rows(input.crew, MAX_CREW, 'crew', ['count', 'hours', 'rate'], 'role', function (f) {
      if (f.count === null || !(f.count >= 1 && f.count <= 100 && Math.floor(f.count) === f.count)) return false;
      if (f.hours === null || !(f.hours > 0 && f.hours <= 1000)) return false;
      if (f.rate === null) f.rate = 0; return money(f.rate); });
    var equip = rows(input.equipment, MAX_EQUIP, 'equip', ['hours', 'cost', 'charge'], 'name', function (f) {
      if (f.hours === null || !hrs(f.hours)) return false;
      if (f.cost === null) f.cost = 0; if (f.charge === null) f.charge = 0; return money(f.cost) && money(f.charge); });
    if (!crew.length && !errors.some(function (e) { return /^crew/.test(e); })) errors.push('crew');
    get('wasteVolume', function (x) { return x >= 0 && x <= 1e5; }); get('disposalFee', money);
    get('stumps', function (x) { return x >= 0 && x <= 1000 && Math.floor(x) === x; }); get('stumpRate', money);
    get('permits', money); get('traffic', money); get('mulchCredit', money);
    v.priceMode = input.priceMode === 'margin' ? 'margin' : 'markup';
    if (v.priceMode === 'markup') get('markupPct', function (x) { return x >= 0 && x <= 1000; }, true);
    else get('targetMargin', function (x) { return x >= 0 && x < 100; }, true);
    if (errors.length) return { valid: false, errors: errors };
    var crewCost = 0, crewHours = 0, eqCost = 0, eqCharge = 0;
    var crewRows = crew.map(function (r) { var h = r.count * r.hours, k = h * r.rate; crewHours += h; crewCost += k;
      return { name: r.name || 'Crew role ' + r.n, count: r.count, hours: r.hours, rate: r.rate, crewHours: c(h), cost: c(k) }; });
    var eqRows = equip.map(function (r) { var k = r.hours * r.cost, ch = r.hours * r.charge; eqCost += k; eqCharge += ch;
      return { name: r.name || 'Equipment ' + r.n, hours: r.hours, costRate: r.cost, chargeRate: r.charge, cost: c(k), charge: c(ch), recoveryPct: k > 0 ? c(ch / k * 100) : null }; });
    var waste = v.wasteVolume * v.disposalFee, stumps = v.stumps * v.stumpRate;
    var gross = crewCost + eqCost + waste + stumps + v.permits + v.traffic, cost = gross - v.mulchCredit;
    if (!(cost > 0)) return { valid: false, errors: ['mulchCredit'] };
    var price = v.priceMode === 'markup' ? cost * (1 + v.markupPct / 100) : cost / (1 - v.targetMargin / 100), profit = price - cost;
    var lines = [{ key: 'crew', name: 'Crew', amount: c(crewCost) }, { key: 'equipment', name: 'Equipment', amount: c(eqCost) },
      { key: 'waste', name: 'Green waste disposal', amount: c(waste) }, { key: 'stumps', name: 'Stump grinding', amount: c(stumps) },
      { key: 'permits', name: 'Permits', amount: c(v.permits) }, { key: 'traffic', name: 'Traffic control', amount: c(v.traffic) },
      { key: 'mulch', name: 'Mulch and wood resale credit', amount: c(-v.mulchCredit) }];
    return { valid: true, errors: [], inputs: v, crewRows: crewRows, equipmentRows: eqRows, lines: lines,
      crewCost: c(crewCost), crewHours: c(crewHours), equipmentCost: c(eqCost), equipmentCharge: c(eqCharge),
      equipmentRecoveryPct: eqCost > 0 ? c(eqCharge / eqCost * 100) : null, equipmentShareOfQuote: c(eqCharge / price * 100),
      waste: c(waste), stumps: c(stumps), grossCost: c(gross), cost: c(cost), price: c(price), profit: c(profit),
      marginPct: c(profit / price * 100), markupPct: c(profit / cost * 100),
      revenuePerCrewHour: crewHours > 0 ? c(price / crewHours) : null, profitPerCrewHour: crewHours > 0 ? c(profit / crewHours) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_CREW: MAX_CREW, MAX_EQUIP: MAX_EQUIP, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TreeCalc = api;
})(this);
