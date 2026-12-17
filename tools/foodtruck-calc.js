(function (root) {
  // Food truck and coffee cart event profit calculator (an estimate for planning one event):
  //   sales = expected customers x average ticket  (or expected sales entered directly; orders = sales / average ticket)
  //   card fees = sales x share paid by card % x card fee %;  pitch commission = sales x pitch % of sales
  //   net sales = sales - card fees - pitch commission
  //   food cost = sales x food cost %;  packaging = orders x packaging per order
  //   gross profit = net sales - food cost - packaging
  //   event costs = fixed pitch fee + staff hours x hourly rate + fuel, gas and generator + other costs
  //   net event profit = gross profit - event costs;  profit per hour = net profit / trading hours
  //   variable cost rate = food % + pitch % + card share x card fee % + packaging / average ticket
  //   break-even sales = event costs / (1 - variable rate);  target sales = (event costs + target per hour x hours) / (1 - variable rate)
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function up(x) { return Math.ceil(x - 1e-9); }
  var DEFAULTS = { mode: 'customers', customers: 180, sales: 2610, avgTicket: 14.5, foodPct: 32, packPerOrder: 0.45, pitchFee: 250, pitchPct: 10,
    cardSharePct: 80, cardFeePct: 1.9, staffHours: 20, staffRate: 25, fuel: 85, other: 40, hours: 6, targetPerHour: 60 };
  // [min, max, value when blank, whole number]
  var RULES = { customers: [0, 1e6, 0, true], sales: [0, 1e8, 0], avgTicket: [0, 1e5, 0], foodPct: [0, 100, 0], packPerOrder: [0, 1e4, 0], pitchFee: [0, 1e7, 0],
    pitchPct: [0, 100, 0], cardSharePct: [0, 100, 100], cardFeePct: [0, 100, 0], staffHours: [0, 1e4, 0], staffRate: [0, 1e5, 0], fuel: [0, 1e7, 0],
    other: [0, 1e7, 0], hours: [0, 168, 0], targetPerHour: [0, 1e6, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    var mode = blank(input.mode) ? 'customers' : String(input.mode).trim().toLowerCase();
    if (mode !== 'customers' && mode !== 'sales') errors.push('mode');
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    if (errors.length) return { valid: false, errors: errors };
    if (mode === 'customers' && !(v.customers > 0)) errors.push('customers');
    if (mode === 'sales' && !(v.sales > 0)) errors.push('sales');
    if (!(v.avgTicket > 0)) errors.push('avgTicket');
    if (errors.length) return { valid: false, errors: errors };
    var sales = mode === 'customers' ? r2(v.customers * v.avgTicket) : r2(v.sales);
    var orders = mode === 'customers' ? v.customers : sales / v.avgTicket;
    var cardFees = r2(sales * v.cardSharePct / 100 * v.cardFeePct / 100), pitchComm = r2(sales * v.pitchPct / 100);
    var netSales = r2(sales - cardFees - pitchComm), food = r2(sales * v.foodPct / 100), packaging = r2(orders * v.packPerOrder);
    var grossProfit = r2(netSales - food - packaging), staff = r2(v.staffHours * v.staffRate);
    var eventCosts = r2(v.pitchFee + staff + v.fuel + v.other), profit = r2(grossProfit - eventCosts);
    var varRate = v.foodPct / 100 + v.pitchPct / 100 + v.cardSharePct * v.cardFeePct / 10000 + v.packPerOrder / v.avgTicket, contrib = 1 - varRate;
    var be = contrib > 1e-9 ? eventCosts / contrib : null, tgt = contrib > 1e-9 && v.hours > 0 ? (eventCosts + v.targetPerHour * v.hours) / contrib : null;
    var perHour = v.hours > 0 ? r2(profit / v.hours) : null;
    var verdict = profit < 0 ? 'loss' : perHour === null ? null : perHour >= v.targetPerHour ? 'yes' : 'no';
    return { valid: true, errors: [], mode: mode, sales: sales, orders: r2(orders), avgTicket: v.avgTicket, cardFees: cardFees, pitchComm: pitchComm, netSales: netSales,
      food: food, packaging: packaging, grossProfit: grossProfit, pitchFee: r2(v.pitchFee), staff: staff, staffHours: v.staffHours, fuel: r2(v.fuel), other: r2(v.other),
      eventCosts: eventCosts, profit: profit, loss: profit < 0, margin: r1(profit / sales * 100), hours: v.hours, perHour: perHour,
      salesPerHour: v.hours > 0 ? r2(sales / v.hours) : null, profitPerOrder: orders > 0 ? r2(profit / orders) : null,
      variableRate: r1(varRate * 100), breakEvenSales: be === null ? null : r2(be), breakEvenCustomers: be === null ? null : up(be / v.avgTicket),
      targetPerHour: v.targetPerHour, targetSales: tgt === null ? null : r2(tgt), targetCustomers: tgt === null ? null : up(tgt / v.avgTicket),
      verdict: verdict, gap: perHour === null ? null : r2(perHour - v.targetPerHour) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FoodTruckCalc = api;
})(this);
