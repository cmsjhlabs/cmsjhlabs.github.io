(function (root) {
  // Appliance repair job price (an estimate from the figures entered).
  //   labour price = labour minutes / 60 x labour rate  (warranty job: the warranty labour rate)
  //   parts: up to 4 lines of quantity x unit cost; customer job price = cost x (1 + line markup %); warranty job = parts at cost
  //   travel charged = km x charge per km;  travel cost = km x vehicle cost per km
  //   quote ex tax = diagnostic / call-out fee + labour price + parts price + travel charged
  //   tax = quote ex tax x tax %;  quote inc tax = quote ex tax + tax
  //   technician hours = (labour minutes + travel minutes) / 60;  technician cost = hours x technician cost per hour
  //   job cost = parts cost + technician cost + travel cost;  profit = quote ex tax - job cost;  margin = profit / quote ex tax
  //   revenue per technician hour = quote ex tax / technician hours
  //   repair vs replace = quote inc tax / new appliance price (inc tax) x 100, compared with the threshold %
  //   warranty difference = the same job as a customer job - this job (or this job - the warranty version)
  // Money is rounded to the cent.
  var MAX_PARTS = 4, TYPES = ['customer', 'warranty'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { jobType: 'customer', diagnosticFee: 89, labourMinutes: 75, labourRate: 96, warrantyRate: 60, travelMinutes: 30, techCost: 42,
    travelKm: 30, kmRate: 0.9, kmCost: 0.6, taxPct: 10, newPrice: 1200, replacePct: 50,
    parts: [{ name: 'Drain pump', qty: 1, cost: 58, markupPct: 40 }, { name: 'Door seal', qty: 1, cost: 46, markupPct: 40 },
      { name: 'Hose clamps and sundries', qty: 1, cost: 6, markupPct: 50 }, { name: '', qty: '', cost: '', markupPct: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, mins = function (x) { return x >= 0 && x <= 10000; }, pct = function (x) { return x >= 0 && x <= 100; };
    v.jobType = TYPES.indexOf(input.jobType) >= 0 ? input.jobType : (blank(input.jobType) ? 'customer' : (errors.push('jobType'), 'customer'));
    get('diagnosticFee', money); get('labourMinutes', mins); get('labourRate', money); get('warrantyRate', money);
    get('travelMinutes', mins); get('techCost', money);
    get('travelKm', function (x) { return x >= 0 && x <= 100000; }); get('kmRate', money); get('kmCost', money);
    get('taxPct', pct); get('newPrice', money); get('replacePct', function (x) { return x > 0 && x <= 100; }, true);
    var warranty = v.jobType === 'warranty', parts = [];
    (input.parts || []).slice(0, MAX_PARTS).forEach(function (p, i) {
      p = p || {}; if (blank(p.qty) && blank(p.cost) && blank(p.markupPct)) return;
      var q = num(p.qty), u = num(p.cost), mk = blank(p.markupPct) ? 0 : num(p.markupPct);
      if (q === null || !(q > 0 && q <= 1e6) || u === null || !(u >= 0 && u <= 1e7) || !(mk >= 0 && mk <= 1000)) { errors.push('part' + (i + 1)); return; }
      var cost = q * u, price = warranty ? cost : cost * (1 + mk / 100);
      parts.push({ name: String(p.name || '').trim() || 'Part ' + (i + 1), qty: q, cost: u, markupPct: mk, total: c(cost), price: c(price), customerPrice: c(cost * (1 + mk / 100)) });
    });
    if (!errors.length && v.labourMinutes + v.travelMinutes <= 0) errors.push('time');
    if (errors.length) return { valid: false, errors: errors };
    var partsCost = 0, partsCustomer = 0; parts.forEach(function (p) { partsCost += p.qty * p.cost; partsCustomer += p.qty * p.cost * (1 + p.markupPct / 100); });
    var partsPrice = warranty ? partsCost : partsCustomer;
    var rate = warranty ? v.warrantyRate : v.labourRate, labour = v.labourMinutes / 60 * rate;
    var travelCharge = v.travelKm * v.kmRate, travelCost = v.travelKm * v.kmCost;
    var ex = v.diagnosticFee + labour + partsPrice + travelCharge, tax = ex * v.taxPct / 100, inc = ex + tax;
    var hours = (v.labourMinutes + v.travelMinutes) / 60, techCostTotal = hours * v.techCost;
    var cost = partsCost + techCostTotal + travelCost, profit = ex - cost;
    var customerEx = v.diagnosticFee + v.labourMinutes / 60 * v.labourRate + partsCustomer + travelCharge;
    var warrantyEx = v.diagnosticFee + v.labourMinutes / 60 * v.warrantyRate + partsCost + travelCharge;
    var replace = v.newPrice > 0 ? inc / v.newPrice * 100 : null;
    return { valid: true, errors: [], inputs: v, parts: parts, warranty: warranty, labourRateUsed: rate,
      labourPrice: c(labour), partsCost: c(partsCost), partsPrice: c(partsPrice), partsMarkup: c(partsPrice - partsCost),
      travelCharge: c(travelCharge), travelCost: c(travelCost), quoteEx: c(ex), tax: c(tax), quoteInc: c(inc),
      techHours: c(hours), techCostTotal: c(techCostTotal), jobCost: c(cost), profit: c(profit), isLoss: profit < -0.005,
      marginPct: ex > 0 ? c(profit / ex * 100) : null, revenuePerHour: c(ex / hours), profitPerHour: c(profit / hours),
      customerEx: c(customerEx), warrantyEx: c(warrantyEx), warrantyGap: c(customerEx - warrantyEx),
      warrantyProfit: c(warrantyEx - cost), customerProfit: c(customerEx - cost),
      repairPctOfNew: replace === null ? null : c(replace), suggestReplace: replace === null ? null : replace > v.replacePct };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_PARTS: MAX_PARTS, TYPES: TYPES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ApplianceRepairCalc = api;
})(this);
