(function (root) {
  // Personal trainer package price calculator (an estimate for planning):
  //   package price = session price x sessions per package x (1 - package discount %)
  //   effective rate per session = package price / sessions;  per hour = per session / hours per session (incl. travel)
  //   sessions per week = clients x sessions per week per client;  sessions per month = per week x 52 / 12
  //   monthly revenue = sessions per month x effective rate;  gym rent = per month, or per session x sessions per month
  //   net profit = revenue - gym rent - other monthly costs;  net per hour = net profit / (sessions x hours per session)
  //   sessions per week for a target = (target + monthly fixed costs) / ((rate - rent per session) x 52 / 12), rounded up
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function up(x) { return Math.ceil(x - 1e-9); }
  var WPM = 52 / 12;
  var DEFAULTS = { sessionPrice: 70, sessionsPerPackage: 10, discountPct: 10, perWeek: 2, clients: 12, rentMode: 'month', gymRent: 600,
    otherMonthly: 250, hoursPerSession: 1.25, targetIncome: 5000 };
  // [min, max, value when blank, whole number]
  var RULES = { sessionPrice: [0, 1e5, 0], sessionsPerPackage: [1, 1000, 1, true], discountPct: [0, 99, 0], perWeek: [0, 14, 0], clients: [0, 1000, 0, true],
    gymRent: [0, 1e6, 0], otherMonthly: [0, 1e7, 0], hoursPerSession: [0, 24, 0], targetIncome: [0, 1e7, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    var rentMode = blank(input.rentMode) ? 'month' : String(input.rentMode).trim().toLowerCase();
    if (rentMode !== 'month' && rentMode !== 'session') errors.push('rentMode');
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    if (!errors.length && !(v.sessionPrice > 0)) errors.push('sessionPrice');
    if (errors.length) return { valid: false, errors: errors };
    var n = v.sessionsPerPackage, full = r2(v.sessionPrice * n), packagePrice = r2(full * (1 - v.discountPct / 100)), rate = packagePrice / n;
    var weekly = r2(v.clients * v.perWeek), monthly = r2(weekly * WPM), revenue = r2(monthly * rate);
    var rentPerSession = rentMode === 'session' ? v.gymRent : 0, rent = rentMode === 'session' ? r2(monthly * v.gymRent) : r2(v.gymRent);
    var costs = r2(rent + v.otherMonthly), profit = r2(revenue - costs), hours = r2(monthly * v.hoursPerSession);
    var fixedMonthly = (rentMode === 'month' ? v.gymRent : 0) + v.otherMonthly, margin = rate - rentPerSession;
    var need = margin > 1e-9 ? up((v.targetIncome + fixedMonthly) / (margin * WPM)) : null;
    return { valid: true, errors: [], rentMode: rentMode, sessionPrice: v.sessionPrice, sessionsPerPackage: n, discountPct: v.discountPct,
      fullPrice: full, packagePrice: packagePrice, savings: r2(full - packagePrice), perSession: r2(rate),
      perHour: v.hoursPerSession > 0 ? r2(rate / v.hoursPerSession) : null, hoursPerSession: v.hoursPerSession,
      clients: v.clients, perWeek: v.perWeek, weeklySessions: weekly, monthlySessions: monthly, packagesPerMonth: r2(monthly / n),
      revenue: revenue, rent: rent, otherMonthly: r2(v.otherMonthly), costs: costs, profit: profit, loss: profit < 0,
      monthlyHours: hours, weeklyHours: r2(weekly * v.hoursPerSession), netPerHour: hours > 0 ? r2(profit / hours) : null,
      yearlyProfit: r2(profit * 12), targetIncome: v.targetIncome, sessionsNeeded: need,
      clientsNeeded: need !== null && v.perWeek > 0 ? up(need / v.perWeek) : null, hoursNeeded: need === null ? null : r2(need * v.hoursPerSession),
      onTrack: need === null ? false : weekly >= need };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PTCalc = api;
})(this);
