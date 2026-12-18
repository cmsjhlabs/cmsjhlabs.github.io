(function (root) {
  // Locksmith call-out price (an estimate from the figures entered).
  //   call-out fee = the standard, after-hours or emergency fee, by call-out type
  //   labour price = labour minutes / 60 x labour rate
  //   hardware: up to 4 lines;  price = quantity x sell price;  cost = quantity x unit cost
  //   keys: price = keys cut x price per key;  cost = keys cut x blank cost per key
  //   travel charged = km x charge per km;  travel cost = km x vehicle cost per km
  //   quote ex tax = call-out fee + labour price + hardware price + key price + travel charged
  //   tax = quote ex tax x tax %;  quote inc tax = quote ex tax + tax
  //   technician hours = (response time target + labour minutes) / 60;  technician cost = hours x technician cost per hour
  //   job cost = hardware cost + key blanks + technician cost + travel cost;  profit = quote ex tax - job cost;  margin = profit / quote ex tax
  //   revenue per hour = quote ex tax / technician hours
  //   after-hours premium earned = this call-out fee - the standard call-out fee
  //   hardware and key profit = hardware price + key price - hardware cost - key blanks
  // Money is rounded to the cent.
  var MAX_ITEMS = 4, TYPES = ['standard', 'afterhours', 'emergency'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { callType: 'afterhours', feeStandard: 80, feeAfterHours: 140, feeEmergency: 190, labourMinutes: 45, labourRate: 100,
    keysQty: 3, keyPrice: 8, keyCost: 1.5, travelKm: 18, kmRate: 1, kmCost: 0.6, responseMinutes: 30, techCost: 45, taxPct: 10,
    items: [{ name: 'Deadlock', qty: 1, cost: 65, sell: 119 }, { name: 'Lock cylinder', qty: 1, cost: 28, sell: 55 },
      { name: '', qty: '', cost: '', sell: '' }, { name: '', qty: '', cost: '', sell: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, mins = function (x) { return x >= 0 && x <= 10000; };
    v.callType = TYPES.indexOf(input.callType) >= 0 ? input.callType : (blank(input.callType) ? 'standard' : (errors.push('callType'), 'standard'));
    get('feeStandard', money); get('feeAfterHours', money); get('feeEmergency', money);
    get('labourMinutes', mins); get('labourRate', money);
    get('keysQty', function (x) { return x >= 0 && x <= 10000 && Math.floor(x) === x; }); get('keyPrice', money); get('keyCost', money);
    get('travelKm', function (x) { return x >= 0 && x <= 100000; }); get('kmRate', money); get('kmCost', money);
    get('responseMinutes', mins); get('techCost', money); get('taxPct', function (x) { return x >= 0 && x <= 100; });
    var items = [];
    (input.items || []).slice(0, MAX_ITEMS).forEach(function (it, i) {
      it = it || {}; if (blank(it.qty) && blank(it.cost) && blank(it.sell)) return;
      var q = num(it.qty), u = num(it.cost), s = num(it.sell);
      if (q === null || !(q > 0 && q <= 1e6) || u === null || !(u >= 0 && u <= 1e7) || s === null || !(s >= 0 && s <= 1e7)) { errors.push('item' + (i + 1)); return; }
      items.push({ name: String(it.name || '').trim() || 'Item ' + (i + 1), qty: q, cost: u, sell: s, total: c(q * u), price: c(q * s), profit: c(q * (s - u)) });
    });
    if (!errors.length && v.labourMinutes + v.responseMinutes <= 0) errors.push('time');
    if (errors.length) return { valid: false, errors: errors };
    var fee = v.callType === 'emergency' ? v.feeEmergency : v.callType === 'afterhours' ? v.feeAfterHours : v.feeStandard;
    var hwCost = 0, hwPrice = 0; items.forEach(function (it) { hwCost += it.qty * it.cost; hwPrice += it.qty * it.sell; });
    var labour = v.labourMinutes / 60 * v.labourRate, keyPrice = v.keysQty * v.keyPrice, keyCost = v.keysQty * v.keyCost;
    var travelCharge = v.travelKm * v.kmRate, travelCost = v.travelKm * v.kmCost;
    var ex = fee + labour + hwPrice + keyPrice + travelCharge, tax = ex * v.taxPct / 100;
    var hours = (v.responseMinutes + v.labourMinutes) / 60, tech = hours * v.techCost;
    var cost = hwCost + keyCost + tech + travelCost, profit = ex - cost;
    return { valid: true, errors: [], inputs: v, items: items, callout: c(fee),
      labourPrice: c(labour), hardwareCost: c(hwCost), hardwarePrice: c(hwPrice), keyPriceTotal: c(keyPrice), keyCostTotal: c(keyCost),
      stockProfit: c(hwPrice + keyPrice - hwCost - keyCost), travelCharge: c(travelCharge), travelCost: c(travelCost),
      quoteEx: c(ex), tax: c(tax), quoteInc: c(ex + tax), techHours: c(hours), techCostTotal: c(tech),
      jobCost: c(cost), profit: c(profit), isLoss: profit < -0.005, marginPct: ex > 0 ? c(profit / ex * 100) : null,
      revenuePerHour: c(ex / hours), profitPerHour: c(profit / hours),
      premium: c(fee - v.feeStandard), standardEx: c(ex - fee + v.feeStandard), standardProfit: c(profit - fee + v.feeStandard) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_ITEMS: MAX_ITEMS, TYPES: TYPES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LocksmithCalc = api;
})(this);
