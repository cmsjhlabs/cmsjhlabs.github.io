(function (root) {
  // Equipment rental utilisation and payback for one asset (an estimate from the figures entered).
  //   revenue per day on hire = day rate x (1 - weekly share) + weekly rate / 7 x weekly share   (a week = 7 days on hire)
  //   hire revenue a month = days on hire x revenue per day;  damage waiver = hire revenue x waiver %
  //   time utilisation = days on hire / days available in a month
  //   net a month = hire + waiver - repairs and maintenance - other costs
  //   dollar utilisation = annual hire revenue (waiver excluded) / purchase cost
  //   payback months = purchase cost / net a month
  //   depreciation a year = (purchase cost - resale value) / life;  profit after depreciation a year = net x 12 - depreciation
  //   profit over life = net x 12 x life + resale value - purchase cost
  //   break-even days on hire a month = (cost - resale + monthly costs x 12 x life) / (revenue per day x (1 + waiver %) x 12 x life)
  // Money is rounded to the cent; percentages and months to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { cost: 42000, dayRate: 320, weekRate: 1260, weeklyPct: 50, daysOnHire: 12, daysAvailable: 30,
    maintenance: 450, otherCosts: 300, waiverPct: 10, lifeYears: 7, resale: 14000 };
  // [min, max, value used when blank]
  var RULES = { dayRate: [0, 1e7, 0], weekRate: [0, 1e8, 0], weeklyPct: [0, 100, 0], maintenance: [0, 1e8, 0], otherCosts: [0, 1e8, 0], waiverPct: [0, 50, 0], resale: [0, 1e10, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var cost = num(input.cost); if (!(cost !== null && cost > 0 && cost <= 1e10)) errors.push('cost');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    if (errors.indexOf('dayRate') < 0 && errors.indexOf('weekRate') < 0 && errors.indexOf('weeklyPct') < 0) {
      if (v.weeklyPct < 100 && !(v.dayRate > 0)) errors.push('dayRate');
      if (v.weeklyPct > 0 && !(v.weekRate > 0)) errors.push('weekRate');
    }
    var avail = num(input.daysAvailable); if (avail === null) avail = 30; if (!(avail > 0 && avail <= 31)) errors.push('daysAvailable');
    var days = num(input.daysOnHire); if (!(days !== null && days >= 0 && days <= 31 && (isNaN(avail) || days <= avail))) errors.push('daysOnHire');
    var life = num(input.lifeYears); if (!(life !== null && life > 0 && life <= 50)) errors.push('lifeYears');
    if (!errors.length && v.resale > cost) errors.push('resale');
    if (errors.length) return { valid: false, errors: errors };
    var w = v.weeklyPct / 100, perDay = v.dayRate * (1 - w) + v.weekRate / 7 * w;
    var hire = c(days * perDay), waiver = c(hire * v.waiverPct / 100), revenue = c(hire + waiver);
    var costs = c(v.maintenance + v.otherCosts), net = c(revenue - costs), months = life * 12;
    var depreciation = c((cost - v.resale) / life), netYear = c(net * 12);
    var dayGross = perDay * (1 + v.waiverPct / 100);
    var breakEven = dayGross > 0 ? Math.round((cost - v.resale + costs * months) / (dayGross * months) * 100 + 1e-7) / 100 : null;
    return { valid: true, errors: [], cost: cost, perDay: c(perDay), dayGross: c(dayGross), days: days, daysAvailable: avail,
      timeUtil: p2(days / avail * 100), hire: hire, waiver: waiver, revenue: revenue, costs: costs, net: net,
      hireYear: c(hire * 12), revenueYear: c(revenue * 12), costsYear: c(costs * 12), netYear: netYear,
      dollarUtil: p2(hire * 12 / cost * 100), payback: net > 0 ? p2(cost / net) : null,
      depreciation: depreciation, profitYear: c(netYear - depreciation), lifeYears: life, resale: v.resale,
      lifeProfit: c(net * months + v.resale - cost), lifeRevenue: c(revenue * months),
      breakEvenDays: breakEven, breakEvenUtil: breakEven === null ? null : p2(breakEven / avail * 100),
      paybackWithinLife: net > 0 && cost / net <= months };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EquipRentalCalc = api;
})(this);
