(function (root) {
  // Pressure washing job price and profit (an estimate from the figures entered).
  //   up to 4 services, each with a unit (area, linear or each), quantity, rate per unit, minimum charge,
  //   production rate (units one person cleans per hour) and chemical cost per unit
  //   service price = max(quantity x rate, minimum);  crew hours = quantity / production rate (person-hours)
  //   subtotal = services + add-ons;  discount = subtotal x recurring discount %;  job price = subtotal - discount
  //   on-site hours = crew hours / crew count;  crew cost = crew hours x pay rate;  chemicals = sum of quantity x chemical cost
  //   travel = distance x vehicle cost per km (or mile);  cost = crew + chemicals + add-on cost + travel
  //   profit = price - cost;  margin = profit / price;  revenue per crew hour = price / crew hours
  //   price for a target hourly revenue = target x crew hours
  // Money is rounded to the cent.
  var MAX_SERVICES = 4, UNITS = ['area', 'linear', 'each'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { units: 'metric',
    services: [{ name: 'House wash', unit: 'area', qty: 210, rate: 2.5, minimum: 250, prod: 70, chem: 0.15 },
      { name: 'Driveway', unit: 'area', qty: 80, rate: 4, minimum: 150, prod: 40, chem: 0.1 },
      { name: 'Fascia and gutter faces', unit: 'linear', qty: 40, rate: 3, minimum: 150, prod: 40, chem: 0.05 },
      { name: 'Bin clean', unit: 'each', qty: 3, rate: 10, minimum: 0, prod: 12, chem: 1 }],
    addOnPrice: 120, addOnCost: 25, discountPct: 10, crew: 2, payRate: 32, distance: 30, vehicleCost: 0.85, targetRate: 120 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    v.units = input.units === 'imperial' ? 'imperial' : 'metric';
    var svc = [];
    (input.services || []).slice(0, MAX_SERVICES).forEach(function (s, i) {
      s = s || {}; var nm = String(s.name == null ? '' : s.name).trim(), f = {}, any = false, bad = false;
      ['qty', 'rate', 'minimum', 'prod', 'chem'].forEach(function (k) { f[k] = num(s[k]); if (f[k] !== null) any = true; });
      if (!any) { if (nm) errors.push('service' + (i + 1)); return; }
      if (f.qty === null || !(f.qty > 0 && f.qty <= 1e6)) bad = true;
      if (f.prod === null || !(f.prod > 0 && f.prod <= 1e5)) bad = true;
      ['rate', 'minimum', 'chem'].forEach(function (k) { if (f[k] === null) f[k] = 0; else if (!(f[k] >= 0 && f[k] <= 1e6)) bad = true; });
      if (bad) { errors.push('service' + (i + 1)); return; }
      svc.push({ name: nm || 'Service ' + (i + 1), unit: UNITS.indexOf(s.unit) >= 0 ? s.unit : 'area', qty: f.qty, rate: f.rate, minimum: f.minimum, prod: f.prod, chem: f.chem });
    });
    if (!svc.length && !errors.length) errors.push('services');
    get('addOnPrice', money); get('addOnCost', money); get('discountPct', function (x) { return x >= 0 && x < 100; });
    get('crew', function (x) { return x >= 1 && x <= 50 && Math.floor(x) === x; }, true); get('payRate', money);
    get('distance', function (x) { return x >= 0 && x <= 1e5; }); get('vehicleCost', money); get('targetRate', money);
    if (errors.length) return { valid: false, errors: errors };
    var services = 0, hours = 0, chem = 0;
    var rows = svc.map(function (s) {
      var base = s.qty * s.rate, p = Math.max(base, s.minimum), h = s.qty / s.prod, ch = s.qty * s.chem;
      services += p; hours += h; chem += ch;
      return { name: s.name, unit: s.unit, qty: s.qty, rate: s.rate, base: c(base), price: c(p), minimumApplied: s.minimum > base, hours: c(h), chemicals: c(ch) };
    });
    var subtotal = services + v.addOnPrice, discount = subtotal * v.discountPct / 100, price = subtotal - discount;
    var crewCost = hours * v.payRate, travel = v.distance * v.vehicleCost, cost = crewCost + chem + v.addOnCost + travel, profit = price - cost;
    return { valid: true, errors: [], inputs: v, rows: rows, services: c(services), subtotal: c(subtotal), discount: c(discount), price: c(price),
      crewHours: c(hours), onSiteHours: c(hours / v.crew), crewCost: c(crewCost), chemicals: c(chem), addOnCost: c(v.addOnCost), travel: c(travel),
      cost: c(cost), profit: c(profit), isLoss: profit < -0.005, marginPct: price > 0 ? c(profit / price * 100) : null,
      revenuePerCrewHour: hours > 0 ? c(price / hours) : null, profitPerCrewHour: hours > 0 ? c(profit / hours) : null,
      chemicalPct: price > 0 ? c(chem / price * 100) : null, targetPrice: c(v.targetRate * hours), targetGap: c(price - v.targetRate * hours) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_SERVICES: MAX_SERVICES, UNITS: UNITS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PwashCalc = api;
})(this);
