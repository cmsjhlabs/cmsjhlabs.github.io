(function (root) {
  // Junk removal load price and job profit (an estimate from the figures entered).
  //   load price = the price in the load table for the chosen fraction of a truck (1/8 to full)
  //   surcharge items (mattresses, tyres, appliances) = items x surcharge charged;  their disposal = items x disposal cost per item
  //   disposal per tonne = tonnes x tip fee per tonne;  or per load = tip fee for a full load x load fraction
  //   recycled or donated % takes that share off the tip fee (not off the surcharge item disposal)
  //   crew cost = crew x hours x pay rate;  truck cost = km x truck cost per km
  //   price = load price + surcharges;  profit = price - disposal - crew - truck;  profit per hour = profit / job hours
  //   minimum price for a target margin = costs / (1 - target %);  load price needed = that price - surcharges
  // Money is rounded to the cent and percentages to 2 decimals.
  var FRACTIONS = ['1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', 'Full'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { prices: [120, 200, 270, 340, 400, 460, 510, 560], load: 4, items: 2, itemPrice: 30, itemDisposal: 15,
    disposalMode: 'tonne', tonnes: 1, tipPerTonne: 140, tipPerLoad: 280, recycledPct: 25,
    crew: 2, hours: 1.5, payRate: 28, km: 30, truckPerKm: 0.8, targetMargin: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, whole = function (x) { return x >= 0 && x <= 10000 && Math.floor(x) === x; };
    var prices = [], pin = input.prices || [];
    for (var i = 0; i < 8; i++) { var p = num(pin[i]); if (p !== null && !money(p)) errors.push('price' + (i + 1)); prices.push(p); }
    get('load', function (x) { return x >= 1 && x <= 8 && Math.floor(x) === x; }, true);
    if (!errors.length && !(prices[v.load - 1] > 0)) errors.push('loadPrice');
    get('items', whole); get('itemPrice', money); get('itemDisposal', money);
    var mode = input.disposalMode === 'load' ? 'load' : 'tonne'; v.disposalMode = mode;
    if (mode === 'tonne') { get('tonnes', function (x) { return x >= 0 && x <= 100; }); get('tipPerTonne', money); }
    else get('tipPerLoad', money);
    get('recycledPct', function (x) { return x >= 0 && x <= 100; });
    get('crew', function (x) { return x >= 1 && x <= 20 && Math.floor(x) === x; }, true); get('hours', function (x) { return x > 0 && x <= 48; }, true);
    get('payRate', money); get('km', function (x) { return x >= 0 && x <= 100000; }); get('truckPerKm', money);
    var tm = num(input.targetMargin); if (tm !== null && !(tm >= 0 && tm < 100)) errors.push('targetMargin');
    if (errors.length) return { valid: false, errors: errors };
    var frac = v.load / 8, loadPrice = prices[v.load - 1], surcharge = v.items * v.itemPrice, price = loadPrice + surcharge;
    var tipGross = mode === 'tonne' ? v.tonnes * v.tipPerTonne : v.tipPerLoad * frac, tip = tipGross * (1 - v.recycledPct / 100);
    var itemDisp = v.items * v.itemDisposal, disposal = tip + itemDisp, crew = v.crew * v.hours * v.payRate, truck = v.km * v.truckPerKm;
    var costs = disposal + crew + truck, profit = price - costs;
    var target = null;
    if (tm !== null) { var tp = costs / (1 - tm / 100); target = { marginPct: tm, price: c(tp), loadPrice: c(tp - surcharge), change: c(tp - price) }; }
    var table = prices.map(function (p, i) { return { fraction: FRACTIONS[i], price: p, perEighth: p > 0 ? c(p / (i + 1)) : null }; });
    return { valid: true, errors: [], inputs: v, fraction: FRACTIONS[v.load - 1], loadFraction: frac, loadPrice: c(loadPrice), surcharge: c(surcharge), price: c(price),
      tipGross: c(tipGross), recycledSaving: c(tipGross - tip), tipFee: c(tip), itemDisposal: c(itemDisp), disposal: c(disposal),
      crewHours: c(v.crew * v.hours), crewCost: c(crew), truckCost: c(truck), costs: c(costs),
      profit: c(profit), marginPct: price > 0 ? c(profit / price * 100) : null, isLoss: profit < 0, profitPerHour: c(profit / v.hours),
      pricePerEighth: c(loadPrice / v.load), table: table, target: target };
  }
  var api = { DEFAULTS: DEFAULTS, FRACTIONS: FRACTIONS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.JunkCalc = api;
})(this);
