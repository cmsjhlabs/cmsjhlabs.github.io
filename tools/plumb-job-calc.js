(function (root) {
  // Plumbing call-out and job price (an estimate from the figures entered).
  //   materials cost = sum of quantity x unit cost (up to 8 lines);  materials price = materials cost x (1 + markup %)
  //   plumber labour price:  scheduled job = (plumber hours - after-hours hours) x standard rate + after-hours hours x after-hours rate
  //                          emergency job = plumber hours x emergency rate
  //   apprentice price = apprentice hours x apprentice charge rate
  //   call-out fee = the scheduled or the emergency call-out fee, by job type
  //   travel charged = km x charge per km;  travel cost = km x van cost per km
  //   quote ex tax = materials price + plumber price + apprentice price + call-out fee + travel charged + tip/disposal fee charged
  //   tax = quote ex tax x tax %;  quote inc tax = quote ex tax + tax
  //   job cost = materials cost + plumber hours x plumber cost rate + apprentice hours x apprentice cost rate + travel cost + tip/disposal cost
  //   profit = quote ex tax - job cost;  margin = profit / quote ex tax
  //   effective hourly rate = (quote ex tax - materials cost - travel cost - disposal cost) / (plumber hours + apprentice hours)
  //   scheduled equivalent = the same job with every plumber hour at the standard rate and the scheduled call-out fee
  //   premium earned = quote ex tax - scheduled equivalent (emergency or after-hours premium)
  //   price for a target margin = job cost / (1 - target margin %)  (ex tax)
  // Money is rounded to the cent.
  var MAX_LINES = 8, TYPES = ['scheduled', 'emergency'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { jobType: 'emergency', calloutScheduled: 60, calloutEmergency: 150, plumberHours: 3, afterHoursHours: 0,
    standardRate: 90, afterHoursRate: 135, emergencyRate: 160, plumberCost: 50, appHours: 2, appRate: 50, appCost: 25, markupPct: 30,
    vanKm: 24, kmRate: 1.1, kmCost: 0.65, disposalCharge: 25, disposalCost: 15, taxPct: 10, targetMarginPct: 55,
    lines: [{ name: 'Copper pipe, 3 m length', qty: 1, cost: 42 }, { name: 'Compression fittings', qty: 4, cost: 6.5 },
      { name: 'Isolation valves', qty: 2, cost: 18 }, { name: 'Mixer tap cartridge', qty: 1, cost: 48 }, { name: 'Thread tape, sealant and sundries', qty: 1, cost: 12 },
      { name: '', qty: '', cost: '' }, { name: '', qty: '', cost: '' }, { name: '', qty: '', cost: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 1000; }, pct = function (x) { return x >= 0 && x <= 100; };
    v.jobType = TYPES.indexOf(input.jobType) >= 0 ? input.jobType : (blank(input.jobType) ? 'scheduled' : (errors.push('jobType'), 'scheduled'));
    get('calloutScheduled', money); get('calloutEmergency', money);
    get('plumberHours', hrs); get('afterHoursHours', hrs); get('standardRate', money); get('afterHoursRate', money); get('emergencyRate', money); get('plumberCost', money);
    get('appHours', hrs); get('appRate', money); get('appCost', money);
    get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    get('vanKm', function (x) { return x >= 0 && x <= 100000; }); get('kmRate', money); get('kmCost', money);
    get('disposalCharge', money); get('disposalCost', money); get('taxPct', pct);
    get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    var lines = [];
    (input.lines || []).slice(0, MAX_LINES).forEach(function (l, i) {
      l = l || {}; if (blank(l.qty) && blank(l.cost)) return;
      var q = num(l.qty), u = num(l.cost);
      if (q === null || !(q > 0 && q <= 1e6) || u === null || !(u >= 0 && u <= 1e7)) { errors.push('line' + (i + 1)); return; }
      lines.push({ name: String(l.name || '').trim() || 'Line ' + (i + 1), qty: q, cost: u, total: c(q * u), price: c(q * u * (1 + v.markupPct / 100)) });
    });
    if (!errors.length && v.jobType === 'scheduled' && v.afterHoursHours > v.plumberHours) errors.push('afterHoursHours');
    if (!errors.length && v.plumberHours + v.appHours <= 0) errors.push('hours');
    if (errors.length) return { valid: false, errors: errors };
    var emergency = v.jobType === 'emergency', ah = emergency ? 0 : v.afterHoursHours;
    var matCost = 0; lines.forEach(function (l) { matCost += l.qty * l.cost; });
    var matPrice = matCost * (1 + v.markupPct / 100);
    var plumberPrice = emergency ? v.plumberHours * v.emergencyRate : (v.plumberHours - ah) * v.standardRate + ah * v.afterHoursRate;
    var appPrice = v.appHours * v.appRate, callout = emergency ? v.calloutEmergency : v.calloutScheduled;
    var labCost = v.plumberHours * v.plumberCost + v.appHours * v.appCost;
    var travelCharge = v.vanKm * v.kmRate, travelCost = v.vanKm * v.kmCost;
    var ex = matPrice + plumberPrice + appPrice + callout + travelCharge + v.disposalCharge, tax = ex * v.taxPct / 100;
    var cost = matCost + labCost + travelCost + v.disposalCost, profit = ex - cost, hours = v.plumberHours + v.appHours;
    var schedEx = ex - plumberPrice - callout + v.plumberHours * v.standardRate + v.calloutScheduled;
    var target = cost / (1 - v.targetMarginPct / 100);
    return { valid: true, errors: [], inputs: v, lines: lines, emergency: emergency, afterHoursUsed: ah,
      materialsCost: c(matCost), materialsPrice: c(matPrice), materialsMarkup: c(matPrice - matCost),
      plumberPrice: c(plumberPrice), apprenticePrice: c(appPrice), labourPrice: c(plumberPrice + appPrice), labourCost: c(labCost), hours: hours,
      callout: c(callout), travelCharge: c(travelCharge), travelCost: c(travelCost),
      quoteEx: c(ex), tax: c(tax), quoteInc: c(ex + tax), jobCost: c(cost), profit: c(profit), isLoss: profit < -0.005,
      marginPct: ex > 0 ? c(profit / ex * 100) : null, effectiveRate: c((ex - matCost - travelCost - v.disposalCost) / hours),
      scheduledEquivalentEx: c(schedEx), premium: c(ex - schedEx), scheduledProfit: c(schedEx - cost),
      targetPriceEx: c(target), targetPriceInc: c(target * (1 + v.taxPct / 100)), targetMet: ex >= target - 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_LINES: MAX_LINES, TYPES: TYPES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PlumbJobCalc = api;
})(this);
