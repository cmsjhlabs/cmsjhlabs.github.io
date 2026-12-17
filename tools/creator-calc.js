(function (root) {
  // Content creator income calculator (an estimate for planning, one month at a time):
  //   net per income line = gross x (1 - fee %)   (platform, agency, payment or production fees)
  //   income mix % = line net / total net x 100
  //   profit = total net income - monthly expenses
  //   tax set-aside = profit x set-aside % (0 when there is no profit): money put aside, not a tax calculation
  //   take-home = profit - tax set-aside; effective hourly rate = take-home / hours worked in the month
  //   yearly projection = monthly figures x 12 (assumes every month looks like this one)
  var MAXI = 12, MAXE = 10;
  var TYPES = ['Ad revenue', 'Sponsorships', 'Affiliate', 'Memberships', 'Tips', 'Merch', 'Digital products', 'Other'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { taxPct: 25, hours: 80,
    income: [
      { type: 'Ad revenue', label: 'Video channel ads', gross: 620, fee: 0 },
      { type: 'Sponsorships', label: 'Two brand videos', gross: 1500, fee: 10 },
      { type: 'Affiliate', label: 'Gear links', gross: 340, fee: 0 },
      { type: 'Memberships', label: 'Members community', gross: 480, fee: 8 },
      { type: 'Tips', label: 'Live stream tips', gross: 95, fee: 5 },
      { type: 'Merch', label: 'Print-on-demand shirts', gross: 400, fee: 30 },
      { type: 'Digital products', label: 'Editing presets', gross: 260, fee: 10 }],
    expenses: [{ name: 'Editing help', amount: 400 }, { name: 'Software and subscriptions', amount: 85 }, { name: 'Equipment fund', amount: 120 }, { name: 'Internet and phone share', amount: 60 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], lines = [], exps = [];
    var tax = num(input.taxPct), hours = num(input.hours);
    if (tax === null) tax = 0;
    if (!(tax >= 0 && tax < 100)) errors.push('taxPct');
    if (!(hours === null || (hours >= 0 && hours <= 744))) errors.push('hours');
    (input.income || []).slice(0, MAXI).forEach(function (s, i) {
      s = s || {}; var label = blank(s.label) ? '' : String(s.label).trim(), g = num(s.gross), f = num(s.fee);
      if (!label && g === null && f === null) return;
      if (!(g !== null && g >= 0 && g <= 1e8) || !(f === null || (f >= 0 && f <= 100))) { errors.push('income' + (i + 1)); return; }
      var type = TYPES.indexOf(String(s.type)) >= 0 ? String(s.type) : 'Other';
      lines.push({ row: i + 1, type: type, label: label || type, gross: g, fee: f || 0 });
    });
    (input.expenses || []).slice(0, MAXE).forEach(function (s, i) {
      s = s || {}; var name = blank(s.name) ? '' : String(s.name).trim(), a = num(s.amount);
      if (!name && a === null) return;
      if (!(a !== null && a >= 0 && a <= 1e8)) { errors.push('expense' + (i + 1)); return; }
      exps.push({ row: i + 1, name: name || 'Expense ' + (i + 1), amount: a });
    });
    if (!errors.length && !lines.length) errors.push('income');
    if (errors.length) return { valid: false, errors: errors };
    var gross = 0, fees = 0, net = 0, expenses = 0, byType = {};
    lines.forEach(function (l) { l.fees = r2(l.gross * l.fee / 100); l.net = r2(l.gross - l.fees); gross += l.gross; fees += l.fees; net += l.net;
      byType[l.type] = (byType[l.type] || 0) + l.net; });
    exps.forEach(function (x) { expenses += x.amount; });
    gross = r2(gross); fees = r2(fees); net = r2(net); expenses = r2(expenses);
    lines.forEach(function (l) { l.mix = net > 0 ? r1(l.net / net * 100) : null; });
    var mix = TYPES.filter(function (t) { return byType[t] !== undefined; }).map(function (t) { return { type: t, net: r2(byType[t]), pct: net > 0 ? r1(byType[t] / net * 100) : null }; });
    var top = mix.slice().sort(function (a, b) { return b.net - a.net; })[0];
    var profit = r2(net - expenses), setAside = profit > 0 ? r2(profit * tax / 100) : 0, takeHome = r2(profit - setAside);
    return { valid: true, errors: [], lines: lines, expenses: exps, count: lines.length, taxPct: tax, hours: hours,
      gross: gross, fees: fees, net: net, expenseTotal: expenses, profit: profit, setAside: setAside, takeHome: takeHome,
      margin: gross > 0 ? r1(profit / gross * 100) : null, hourly: hours ? r2(takeHome / hours) : null,
      mix: mix, top: top, topShare: top ? top.pct : null,
      yearGross: r2(gross * 12), yearNet: r2(net * 12), yearProfit: r2(profit * 12), yearSetAside: r2(setAside * 12), yearTakeHome: r2(takeHome * 12) };
  }
  var api = { DEFAULTS: DEFAULTS, TYPES: TYPES, MAXI: MAXI, MAXE: MAXE, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CreatorCalc = api;
})(this);
