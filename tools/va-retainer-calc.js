(function (root) {
  // Virtual assistant retainer price and overage (an estimate, per client per month).
  //   rollover used = min(hours carried in, rollover cap); hours available = hours included + rollover used
  //   overage hours = max(0, hours used - hours available); overage billed = overage hours x overage rate
  //   unused hours = max(0, hours available - hours used); rollover to next month = min(unused hours, rollover cap)
  //   billed = retainer price + overage billed
  //   subcontractor hours = hours used x subcontractor share %; subcontractor cost = subcontractor hours x subcontractor pay per hour
  //   your hours = hours used - subcontractor hours + admin hours, where admin (unbilled) hours = hours used x admin %
  //   profit per client = billed - subcontractor cost; effective hourly rate = profit / your hours
  //   retainer price needed = target rate x your hours + subcontractor cost - overage billed
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100) / 100; }
  var DEFAULTS = { hoursIncluded: 20, retainerPrice: 700, hoursUsed: 24, rolloverIn: 2, rolloverCap: 5, overageRate: 40,
    subSharePct: 25, subRate: 22, adminPct: 15, targetRate: 35 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, count = function (x) { return x > 0 && x <= 1e4; }, pct = function (x) { return x >= 0 && x <= 100; },
      count0 = function (x) { return x >= 0 && x <= 1e4; };
    get('hoursIncluded', count, true); get('retainerPrice', money); get('hoursUsed', count0, true); get('rolloverIn', count0); get('rolloverCap', count0);
    get('overageRate', money); get('subSharePct', pct); get('subRate', money); get('adminPct', pct); get('targetRate', money);
    if (errors.length) return { valid: false, errors: errors };
    var rollUsed = Math.min(v.rolloverIn, v.rolloverCap), avail = v.hoursIncluded + rollUsed;
    var over = Math.max(0, v.hoursUsed - avail), unused = Math.max(0, avail - v.hoursUsed), rollOut = Math.min(unused, v.rolloverCap);
    var overBilled = over * v.overageRate, billed = v.retainerPrice + overBilled;
    var subHours = v.hoursUsed * v.subSharePct / 100, subCost = subHours * v.subRate, admin = v.hoursUsed * v.adminPct / 100;
    var own = v.hoursUsed - subHours, yours = own + admin, profit = billed - subCost;
    var priceNeeded = Math.max(0, v.targetRate * yours + subCost - overBilled);
    return { valid: true, errors: [], inputs: v, rolloverUsed: h(rollUsed), hoursAvailable: h(avail), overageHours: h(over), unusedHours: h(unused),
      rolloverOut: h(rollOut), forfeitHours: h(unused - rollOut), overageBilled: c(overBilled), billed: c(billed),
      subHours: h(subHours), subCost: c(subCost), ownHours: h(own), adminHours: h(admin), yourHours: h(yours), profit: c(profit),
      effectiveRate: yours > 0 ? c(profit / yours) : null, billedPerHourUsed: v.hoursUsed > 0 ? c(billed / v.hoursUsed) : null,
      pricePerIncludedHour: c(v.retainerPrice / v.hoursIncluded), priceNeeded: yours > 0 ? c(priceNeeded) : null,
      priceGap: yours > 0 ? c(priceNeeded - v.retainerPrice) : null, meetsTarget: yours > 0 && profit / yours >= v.targetRate - 1e-9, isLoss: profit < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VaRetainerCalc = api;
})(this);
