(function (root) {
  // Upholstery job quote (an estimate).
  //   fabric metres to buy = metres needed x (1 + waste %); fabric cost = metres to buy x price per metre
  //   materials = fabric + foam + webbing and springs + trims (piping, buttons, thread, lining)
  //   labour = hours x hourly rate; job cost = materials + labour + collection and delivery
  //   quote for target margin = job cost / (1 - target margin %); a quote you type in is used instead when given
  //   deposit = quote x deposit %; balance = quote - deposit
  //   profit = quote - job cost; profit per labour hour = profit / hours; earned per hour = (profit + labour) / hours
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { fabricMetres: 8, fabricPrice: 45, wastePct: 10, foam: 120, webbing: 25, trims: 40,
    labourHours: 14, labourRate: 55, delivery: 80, targetPct: 30, depositPct: 50, quotePrice: '' };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, opt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } if (opt) { v[k] = null; return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; };
    get('fabricMetres', function (x) { return x >= 0 && x <= 1000; }); get('fabricPrice', money); get('wastePct', function (x) { return x >= 0 && x <= 100; });
    get('foam', money); get('webbing', money); get('trims', money);
    get('labourHours', function (x) { return x > 0 && x <= 2000; }, true); get('labourRate', money); get('delivery', money);
    get('targetPct', function (x) { return x >= 0 && x < 100; }); get('depositPct', function (x) { return x >= 0 && x <= 100; });
    get('quotePrice', function (x) { return x > 0 && x <= 1e7; }, false, true);
    if (errors.length) return { valid: false, errors: errors };
    var buy = v.fabricMetres * (1 + v.wastePct / 100), fabric = buy * v.fabricPrice, materials = fabric + v.foam + v.webbing + v.trims;
    var labour = v.labourHours * v.labourRate, cost = materials + labour + v.delivery, target = cost / (1 - v.targetPct / 100);
    var quote = v.quotePrice == null ? target : v.quotePrice, profit = quote - cost, dep = c(quote * v.depositPct / 100);
    return { valid: true, errors: [], inputs: v, fabricMetresToBuy: c(buy), wasteMetres: c(buy - v.fabricMetres), fabricCost: c(fabric), materials: c(materials),
      labour: c(labour), jobCost: c(cost), quoteForTarget: c(target), quote: c(quote), quoteFromTarget: v.quotePrice == null,
      deposit: dep, balance: c(c(quote) - dep), depositCoversOutlay: dep >= c(materials + v.delivery) - 0.005, outlay: c(materials + v.delivery),
      profit: c(profit), marginPct: quote > 0 ? c(profit / quote * 100) : 0, profitPerHour: c(profit / v.labourHours),
      earnedPerHour: c((profit + labour) / v.labourHours), isLoss: profit < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UpholCalc = api;
})(this);
