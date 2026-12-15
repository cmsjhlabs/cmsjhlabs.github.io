(function (root) {
  // Investment return on one holding, average cost method, up to 10 buy or sell transactions in date order:
  //   buy:  shares held += qty; cost basis += qty x price + fees
  //   sell: cost of shares sold = qty x average cost (cost basis / shares held); realized gain = qty x price - fees - that cost
  //   average cost = cost basis / shares held (fees included); market value = shares held x current price
  //   unrealized gain = market value - cost basis; % = gain / cost basis x 100
  //   total return = unrealized + realized + dividends; % = total return / total bought (all buy costs incl. fees) x 100
  //   annualized = ((total bought + total return) / total bought) ^ (1 / years held) - 1: a simple estimate that treats all money as
  //   invested at the start; for buys spread over time an XIRR on dated cash flows is more accurate.
  var MAX = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { lots: [{ type: 'buy', qty: 100, price: 20, fees: 10 }, { type: 'buy', qty: 50, price: 26, fees: 10 }], currentPrice: 28, dividends: 120, years: 3 };
  var EXAMPLE_SELL = { lots: [{ type: 'buy', qty: 100, price: 20, fees: 10 }, { type: 'buy', qty: 50, price: 26, fees: 10 }, { type: 'sell', qty: 40, price: 30, fees: 10 }],
    currentPrice: 28, dividends: 120, years: 3 };
  function calculate(input) {
    input = input || {};
    var errors = [], tx = [];
    (input.lots || []).slice(0, MAX).forEach(function (l, i) {
      l = l || {}; var q = num(l.qty), p = num(l.price), f = num(l.fees);
      if (q === null && p === null) return; // empty row
      if (f === null) f = 0;
      if (q === null || !(q > 0) || p === null || !(p >= 0) || !(f >= 0)) { errors.push('lot' + (i + 1)); return; }
      tx.push({ row: i + 1, type: l.type === 'sell' ? 'sell' : 'buy', qty: q, price: p, fees: f });
    });
    var cp = num(input.currentPrice), div = num(input.dividends), yrs = num(input.years);
    if (div === null) div = 0;
    if (cp === null || !(cp >= 0)) errors.push('currentPrice');
    if (!(div >= 0)) errors.push('dividends');
    if (yrs !== null && !(yrs > 0 && yrs <= 100)) errors.push('years');
    if (!errors.length && !tx.some(function (t) { return t.type === 'buy'; })) errors.push('lots');
    if (errors.length) return { valid: false, errors: errors };
    var held = 0, basis = 0, bought = 0, boughtQty = 0, realized = 0, proceeds = 0, rows = [];
    for (var i = 0; i < tx.length; i++) {
      var t = tx[i], row = { row: t.row, type: t.type, qty: t.qty, price: t.price, fees: t.fees };
      if (t.type === 'buy') {
        var c = t.qty * t.price + t.fees; held += t.qty; basis += c; bought += c; boughtQty += t.qty; row.amount = c; row.gain = null;
      } else {
        if (t.qty > held + 1e-9) return { valid: false, errors: ['sell' + t.row] };
        var avg = basis / held, cost = t.qty * avg, net = t.qty * t.price - t.fees;
        row.amount = net; row.costOfSold = cost; row.gain = net - cost; realized += net - cost; proceeds += net;
        held -= t.qty; basis = held > 1e-9 ? basis - cost : 0; if (held < 1e-9) held = 0;
      }
      row.held = held; row.basis = basis; row.avgCost = held > 0 ? basis / held : null; rows.push(row);
    }
    var mv = held * cp, unreal = mv - basis, total = unreal + realized + div;
    var annual = yrs !== null && bought > 0 && bought + total > 0 ? (Math.pow((bought + total) / bought, 1 / yrs) - 1) * 100 : null;
    return { valid: true, errors: [], rows: rows, held: held, avgCost: held > 0 ? basis / held : null, avgBuyPrice: boughtQty > 0 ? bought / boughtQty : null,
      costBasis: basis, marketValue: mv, unrealized: unreal, unrealizedPct: basis > 0 ? unreal / basis * 100 : null, realized: realized, proceeds: proceeds,
      dividends: div, totalBought: bought, totalReturn: total, totalReturnPct: bought > 0 ? total / bought * 100 : null, years: yrs, annualizedPct: annual,
      endValue: mv + proceeds + div };
  }
  var api = { DEFAULTS: DEFAULTS, EXAMPLE_SELL: EXAMPLE_SELL, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.InvestmentReturnCalc = api;
})(this);
