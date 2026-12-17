(function (root) {
  // Bookkeeping fixed monthly fee (one client):
  //   transaction hours = transactions per month / 100 x minutes per 100 transactions / 60
  //   payroll hours = employees x minutes per employee per month / 60;  reconciliation hours = bank accounts x minutes per account / 60
  //   quarterly return hours per month = hours per return x 4 / 12;  year-end hours per month = year-end hours / 12
  //   hours per month = (sum of the above) x (1 + complexity uplift %)
  //   fee = hours x target hourly rate + software passed on;  recommended fee = fee rounded UP to the chosen step;  annual = recommended x 12
  //   effective hourly rate at a quoted fee = (quoted fee - software) / hours;  % of target = effective rate / target rate
  var ROUNDS = [0, 1, 5, 10, 50, 100];
  var DEFAULTS = { transactions: 250, minPer100: 90, employees: 6, payrollMin: 10, banks: 3, recMin: 20, returnHours: 3, yearEndHours: 12,
    uplift: 12, rate: 75, software: 40, roundTo: 5, quote: 600 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function inR(v, lo, hi) { return v >= lo && v <= hi; }
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var LIM = { transactions: 1e6, minPer100: 10000, employees: 10000, payrollMin: 1000, banks: 1000, recMin: 1000, returnHours: 1000, yearEndHours: 10000, uplift: 200, software: 1e6 };
    Object.keys(LIM).forEach(function (k) { var n = num(input[k]); if (n === null) n = 0; if (!inR(n, 0, LIM[k])) errors.push(k); v[k] = n; });
    var rate = num(input.rate); if (rate === null || !inR(rate, 0.01, 1e5)) errors.push('rate');
    var step = num(input.roundTo); if (step === null) step = 0; if (ROUNDS.indexOf(step) < 0) errors.push('roundTo');
    var quote = num(input.quote); if (quote !== null && !inR(quote, 0, 1e7)) errors.push('quote');
    var parts = [
      { key: 'transactions', name: 'Transactions', hours: v.transactions / 100 * v.minPer100 / 60 },
      { key: 'payroll', name: 'Payroll', hours: v.employees * v.payrollMin / 60 },
      { key: 'reconciliation', name: 'Bank reconciliations', hours: v.banks * v.recMin / 60 },
      { key: 'returns', name: 'Quarterly tax returns', hours: v.returnHours * 4 / 12 },
      { key: 'yearEnd', name: 'Year-end', hours: v.yearEndHours / 12 }];
    var base = parts.reduce(function (s, p) { return s + p.hours; }, 0);
    if (!errors.length && !(base > 0)) errors.push('work');
    if (errors.length) return { valid: false, errors: errors };
    var upliftHours = base * v.uplift / 100, hours = base + upliftHours;
    parts.push({ key: 'uplift', name: 'Complexity uplift', hours: upliftHours });
    var lines = parts.map(function (p) { return { key: p.key, name: p.name, hours: c(p.hours), fee: c(p.hours * rate), share: r1(p.hours / hours * 100) }; });
    var labourFee = c(hours * rate), fee = c(labourFee + v.software);
    var monthly = step > 0 ? c(Math.ceil(fee / step - 1e-9) * step) : fee;
    var out = { valid: true, errors: [], lines: lines, baseHours: c(base), upliftHours: c(upliftHours), hours: c(hours), annualHours: c(hours * 12),
      rate: rate, software: c(v.software), uplift: v.uplift, labourFee: labourFee, fee: fee, roundTo: step, monthly: monthly, annual: c(monthly * 12),
      rateAtMonthly: c((monthly - v.software) / hours), quote: quote };
    if (quote !== null) {
      var eff = (quote - v.software) / hours;
      out.atQuote = { rate: c(eff), pctOfTarget: r1(eff / rate * 100), gap: c(quote - monthly), annualGap: c((quote - monthly) * 12), hoursCovered: c((quote - v.software) / rate), below: quote < monthly };
    } else out.atQuote = null;
    var top = lines[0]; lines.forEach(function (l) { if (l.key !== 'uplift' && l.hours > top.hours) top = l; });
    out.top = { name: top.name, hours: top.hours, share: top.share };
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, ROUNDS: ROUNDS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BookkeepingFeeCalc = api;
})(this);
