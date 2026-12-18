(function (root) {
  // IT support (managed services) contract profitability for one client, per month (an estimate from the figures entered).
  //   contract fee = per device: devices x price | per user: users x price | flat: price
  //   extra billed = extra billable hours x extra rate;  revenue = contract fee + extra billed + resale margin
  //   technician cost = actual hours x technician cost per hour (actual hours include the extra billable hours)
  //   tool cost = devices x software and tool cost per device;  cost = technician cost + tool cost
  //   gross profit = revenue - cost;  margin = gross profit / revenue
  //   effective hourly rate = (contract fee + extra billed) / actual hours
  //   over-servicing hours = actual hours - included hours - extra billable hours (0 if negative); cost = hours x technician cost
  //   revenue for a target margin = cost / (1 - target);  contract fee needed = that - extra billed - resale margin
  //   price needed = fee needed / devices (or users, or flat);  break-even hours = (revenue - tool cost) / technician cost per hour
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var PLANS = ['device', 'user', 'flat'];
  var DEFAULTS = { plan: 'device', devices: 40, users: 25, price: 45, includedHours: 12, actualHours: 18, extraHours: 2, extraRate: 120,
    techCost: 55, toolCostPerDevice: 9, resaleMargin: 150, targetMarginPct: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, hrs = function (x) { return x >= 0 && x <= 10000; }, whole = function (x) { return x >= 0 && x <= 1e6 && Math.floor(x) === x; };
    var plan = PLANS.indexOf(input.plan) >= 0 ? input.plan : 'device';
    get('devices', whole, plan === 'device'); get('users', whole, plan === 'user'); get('price', money, true);
    if (!errors.length && plan === 'device' && v.devices < 1) errors.push('devices');
    if (!errors.length && plan === 'user' && v.users < 1) errors.push('users');
    get('includedHours', hrs); get('actualHours', function (x) { return x > 0 && x <= 10000; }, true); get('extraHours', hrs); get('extraRate', money);
    get('techCost', money, true); get('toolCostPerDevice', money); get('resaleMargin', function (x) { return x >= -1e8 && x <= 1e8; });
    get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    if (!errors.length && v.extraHours > v.actualHours) errors.push('extraHours');
    if (!errors.length && v.toolCostPerDevice > 0 && !(v.devices > 0)) errors.push('devices');
    if (errors.length) return { valid: false, errors: errors };
    var units = plan === 'device' ? v.devices : plan === 'user' ? v.users : 1;
    var fee = units * v.price, extra = v.extraHours * v.extraRate, revenue = fee + extra + v.resaleMargin;
    var tech = v.actualHours * v.techCost, tools = v.devices * v.toolCostPerDevice, cost = tech + tools, gp = revenue - cost;
    var over = Math.max(0, v.actualHours - v.includedHours - v.extraHours), t = v.targetMarginPct / 100;
    var revNeeded = cost / (1 - t), feeNeeded = revNeeded - extra - v.resaleMargin;
    return { valid: true, errors: [], inputs: v, plan: plan, units: units,
      contractFee: c(fee), extraBilled: c(extra), resaleMargin: c(v.resaleMargin), revenue: c(revenue),
      techCostTotal: c(tech), toolCost: c(tools), cost: c(cost), grossProfit: c(gp), isLoss: gp < -0.005, marginPct: revenue > 0 ? c(gp / revenue * 100) : null,
      annualGrossProfit: c(gp * 12), effectiveRate: c((fee + extra) / v.actualHours), profitPerHour: c(gp / v.actualHours),
      perDevice: v.devices > 0 ? c(fee / v.devices) : null, perUser: v.users > 0 ? c(fee / v.users) : null,
      overServiceHours: c(over), overServiceCost: c(over * v.techCost), hoursUsedPct: v.includedHours > 0 ? c((v.actualHours - v.extraHours) / v.includedHours * 100) : null,
      revenueForTarget: c(revNeeded), feeForTarget: c(Math.max(0, feeNeeded)), priceForTarget: c(Math.max(0, feeNeeded) / units), targetMet: gp / (revenue || 1) >= t - 1e-9 && revenue > 0,
      breakEvenHours: v.techCost > 0 ? c(Math.max(0, revenue - tools) / v.techCost) : null };
  }
  var api = { DEFAULTS: DEFAULTS, PLANS: PLANS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MspContractCalc = api;
})(this);
