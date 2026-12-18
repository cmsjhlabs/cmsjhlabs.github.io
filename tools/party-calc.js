(function (root) {
  // Party hire item payback and booking profit (an estimate from the figures entered).
  // Item payback (one hire item, e.g. a bounce house):
  //   depreciation per year = purchase cost / life years;  depreciation per hire = depreciation per year / hires per year
  //   repairs per hire = repairs per year / hires per year;  cost per hire = cleaning + depreciation per hire + repairs per hire
  //   profit per hire = hire price - cost per hire
  //   cash per hire = hire price - cleaning - repairs per hire;  payback in hires = purchase cost / cash per hire (whole hires = rounded up)
  //   payback in months = payback hires / (hires per year / 12);  yearly hire revenue = hire price x hires per year; yearly profit = profit per hire x hires per year
  // Booking (up to 4 item lines):
  //   line total = qty x price each;  line cost = qty x your cost per hire each (cleaning and wear)
  //   booking price = items + delivery zone fee;  costs = item costs + km x truck cost per km + setup hours x staff pay
  //   profit = price - costs;  margin = profit / price;  deposit = price x deposit %;  balance = price - deposit
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var MAX_ITEMS = 4;
  var DEFAULTS = { itemCost: 3000, lifeYears: 5, hirePrice: 250, cleaningPerHire: 25, repairsPerYear: 300, hiresPerYear: 40,
    items: [{ name: 'Bounce house', qty: 1, price: 250, cost: 47.5 }, { name: 'Trestle tables', qty: 6, price: 12, cost: 2 },
      { name: 'Chairs', qty: 40, price: 3, cost: 0.5 }, { name: 'Popcorn machine', qty: 1, price: 80, cost: 20 }],
    deliveryFee: 40, km: 30, kmCost: 0.8, setupHours: 3, staffPay: 30, depositPct: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('itemCost', function (x) { return x > 0 && x <= 1e7; }, true); get('lifeYears', function (x) { return x > 0 && x <= 50; }, true);
    get('hirePrice', money); get('cleaningPerHire', money); get('repairsPerYear', money);
    get('hiresPerYear', function (x) { return x > 0 && x <= 1000; }, true);
    get('deliveryFee', money); get('km', function (x) { return x >= 0 && x <= 1e5; }); get('kmCost', money);
    get('setupHours', function (x) { return x >= 0 && x <= 200; }); get('staffPay', money); get('depositPct', function (x) { return x >= 0 && x <= 100; });
    var lines = [], list = Array.isArray(input.items) ? input.items.slice(0, MAX_ITEMS) : [];
    list.forEach(function (it, i) {
      it = it || {}; var q = num(it.qty), p = num(it.price), k = num(it.cost);
      if (q === null && p === null && k === null) return;
      if (q === null || !(q >= 1 && q <= 10000 && Math.floor(q) === q) || (p !== null && !money(p)) || (k !== null && !money(k))) { errors.push('item' + (i + 1)); return; }
      p = p || 0; k = k || 0;
      lines.push({ name: String(it.name || '').trim() || 'Item ' + (i + 1), qty: q, price: p, cost: k, total: c(q * p), costTotal: c(q * k) });
    });
    if (!lines.length && !errors.some(function (e) { return /^item\d/.test(e); })) errors.push('items');
    if (errors.length) return { valid: false, errors: errors };
    var deprYear = v.itemCost / v.lifeYears, deprHire = deprYear / v.hiresPerYear, repHire = v.repairsPerYear / v.hiresPerYear;
    var costHire = v.cleaningPerHire + deprHire + repHire, profitHire = v.hirePrice - costHire, cash = v.hirePrice - v.cleaningPerHire - repHire;
    var payHires = cash > 0 ? v.itemCost / cash : null;
    var items = 0, itemCosts = 0; lines.forEach(function (l) { items += l.qty * l.price; itemCosts += l.qty * l.cost; });
    var truck = v.km * v.kmCost, labour = v.setupHours * v.staffPay, price = items + v.deliveryFee, costs = itemCosts + truck + labour, profit = price - costs;
    var deposit = price * v.depositPct / 100;
    return { valid: true, errors: [], inputs: v, lines: lines,
      deprPerYear: c(deprYear), deprPerHire: c(deprHire), repairsPerHire: c(repHire), costPerHire: c(costHire), profitPerHire: c(profitHire), cashPerHire: c(cash),
      paysBack: payHires !== null, paybackHires: payHires === null ? null : c(payHires), paybackHiresWhole: payHires === null ? null : Math.ceil(payHires - 1e-9),
      paybackMonths: payHires === null ? null : c(payHires / (v.hiresPerYear / 12)), paybackBeyondLife: payHires !== null && payHires > v.hiresPerYear * v.lifeYears + 1e-9,
      yearRevenue: c(v.hirePrice * v.hiresPerYear), yearProfit: c(profitHire * v.hiresPerYear),
      items: c(items), itemCosts: c(itemCosts), deliveryFee: c(v.deliveryFee), truckCost: c(truck), labour: c(labour), price: c(price), costs: c(costs), profit: c(profit),
      isLoss: profit < -0.005, marginPct: price > 0 ? c(profit / price * 100) : null, deposit: c(deposit), balance: c(price - deposit) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_ITEMS: MAX_ITEMS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PartyCalc = api;
})(this);
