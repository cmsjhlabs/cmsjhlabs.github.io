(function (root) {
  // Electrician job quote and job profit (an estimate from the figures entered).
  //   materials cost = sum of quantity x unit cost (up to 8 lines);  materials price = materials cost x (1 + markup %)
  //   labour price = electrician hours x electrician charge rate + apprentice hours x apprentice charge rate
  //   labour cost  = electrician hours x electrician cost rate + apprentice hours x apprentice cost rate
  //   travel charged = km x charge per km;  travel cost = km x vehicle cost per km
  //   contingency = (materials price + labour price) x contingency %
  //   quote ex tax = materials price + labour price + call-out fee + travel charged + certification/testing fee + contingency
  //   tax = quote ex tax x tax %;  quote inc tax = quote ex tax + tax
  //   job cost = materials cost + labour cost + travel cost;  profit = quote ex tax - job cost;  margin = profit / quote ex tax
  //   effective hourly rate = (quote ex tax - materials cost - travel cost) / (electrician hours + apprentice hours)
  //   price for a target margin = job cost / (1 - target margin %)  (ex tax)
  // Money is rounded to the cent.
  var MAX_LINES = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { markupPct: 25, elecHours: 6, elecRate: 95, elecCost: 48, appHours: 6, appRate: 55, appCost: 26, callout: 80,
    travelKm: 30, kmRate: 1.2, kmCost: 0.6, certFee: 60, contingencyPct: 5, taxPct: 10, targetMarginPct: 50,
    lines: [{ name: 'Twin and earth cable, 100 m roll', qty: 1, cost: 95 }, { name: 'Double power points', qty: 6, cost: 9.5 },
      { name: 'LED downlights', qty: 8, cost: 14 }, { name: 'RCBO circuit breakers', qty: 2, cost: 38 }, { name: 'Junction boxes, clips and sundries', qty: 1, cost: 25 },
      { name: '', qty: '', cost: '' }, { name: '', qty: '', cost: '' }, { name: '', qty: '', cost: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 10000; };
    get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    get('elecHours', hrs); get('elecRate', money); get('elecCost', money); get('appHours', hrs); get('appRate', money); get('appCost', money);
    get('callout', money); get('travelKm', function (x) { return x >= 0 && x <= 100000; }); get('kmRate', money); get('kmCost', money); get('certFee', money);
    get('contingencyPct', function (x) { return x >= 0 && x <= 100; }); get('taxPct', function (x) { return x >= 0 && x <= 100; });
    get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    var lines = [];
    (input.lines || []).slice(0, MAX_LINES).forEach(function (l, i) {
      l = l || {}; if (blank(l.qty) && blank(l.cost)) return;
      var q = num(l.qty), u = num(l.cost);
      if (q === null || !(q > 0 && q <= 1e6) || u === null || !(u >= 0 && u <= 1e7)) { errors.push('line' + (i + 1)); return; }
      lines.push({ name: String(l.name || '').trim() || 'Line ' + (i + 1), qty: q, cost: u, total: c(q * u), price: c(q * u * (1 + v.markupPct / 100)) });
    });
    if (!errors.length && v.elecHours + v.appHours <= 0) errors.push('hours');
    if (errors.length) return { valid: false, errors: errors };
    var matCost = 0; lines.forEach(function (l) { matCost += l.qty * l.cost; });
    var matPrice = matCost * (1 + v.markupPct / 100), labPrice = v.elecHours * v.elecRate + v.appHours * v.appRate, labCost = v.elecHours * v.elecCost + v.appHours * v.appCost;
    var travelCharge = v.travelKm * v.kmRate, travelCost = v.travelKm * v.kmCost, cont = (matPrice + labPrice) * v.contingencyPct / 100;
    var ex = matPrice + labPrice + v.callout + travelCharge + v.certFee + cont, tax = ex * v.taxPct / 100, cost = matCost + labCost + travelCost, profit = ex - cost, hours = v.elecHours + v.appHours;
    var target = cost / (1 - v.targetMarginPct / 100);
    return { valid: true, errors: [], inputs: v, lines: lines,
      materialsCost: c(matCost), materialsPrice: c(matPrice), materialsMarkup: c(matPrice - matCost),
      labourPrice: c(labPrice), labourCost: c(labCost), labourProfit: c(labPrice - labCost), hours: hours,
      travelCharge: c(travelCharge), travelCost: c(travelCost), contingency: c(cont),
      quoteEx: c(ex), tax: c(tax), quoteInc: c(ex + tax), jobCost: c(cost), profit: c(profit), isLoss: profit < -0.005,
      marginPct: ex > 0 ? c(profit / ex * 100) : null, effectiveRate: c((ex - matCost - travelCost) / hours),
      targetPriceEx: c(target), targetPriceInc: c(target * (1 + v.taxPct / 100)), targetMet: ex >= target - 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_LINES: MAX_LINES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ElecJobCalc = api;
})(this);
