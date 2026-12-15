(function (root) {
  // Simple profit and loss statement for one period, with an optional prior period to compare:
  //   gross profit     = revenue - cost of sales                      gross margin     = gross profit / revenue
  //   operating profit = gross profit - operating expenses            operating margin = operating profit / revenue
  //   net profit       = operating profit + other income - other expenses   net margin = net profit / revenue
  // Amounts are entered as positive numbers; the line type says whether it adds to or takes away from profit.
  // Variance = this period - prior period; % = variance / |prior|. For cost lines an increase lowers profit (unfavourable).
  var MAX = 15, TYPES = ['revenue', 'cos', 'opex', 'otherIncome', 'otherExpense'];
  var SIGN = { revenue: 1, cos: -1, opex: -1, otherIncome: 1, otherExpense: -1 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { lines: [
    { name: 'Product sales', type: 'revenue', amount: 42000, prior: 38000 },
    { name: 'Service income', type: 'revenue', amount: 8000, prior: 7000 },
    { name: 'Cost of goods sold', type: 'cos', amount: 21000, prior: 19500 },
    { name: 'Shipping and packaging', type: 'cos', amount: 2500, prior: 2200 },
    { name: 'Wages', type: 'opex', amount: 9000, prior: 8500 },
    { name: 'Rent', type: 'opex', amount: 3000, prior: 3000 },
    { name: 'Marketing', type: 'opex', amount: 2200, prior: 1500 },
    { name: 'Software and subscriptions', type: 'opex', amount: 600, prior: 550 },
    { name: 'Other operating expenses', type: 'opex', amount: 1200, prior: 1100 },
    { name: 'Interest received', type: 'otherIncome', amount: 50, prior: 40 },
    { name: 'Loan interest', type: 'otherExpense', amount: 400, prior: 420 }] };
  function pct(a, b) { return b ? a / b * 100 : null; }
  function totals(lines, key) {
    var t = {}; TYPES.forEach(function (k) { t[k] = 0; });
    lines.forEach(function (l) { t[l.type] += l[key]; });
    var gp = t.revenue - t.cos, op = gp - t.opex, np = op + t.otherIncome - t.otherExpense;
    return { revenue: t.revenue, cos: t.cos, grossProfit: gp, grossMargin: pct(gp, t.revenue), opex: t.opex, operatingProfit: op, operatingMargin: pct(op, t.revenue),
      otherIncome: t.otherIncome, otherExpense: t.otherExpense, netProfit: np, netMargin: pct(np, t.revenue), cosPct: pct(t.cos, t.revenue), opexPct: pct(t.opex, t.revenue) };
  }
  function calculate(input) {
    input = input || {};
    var errors = [], lines = [], hasPrior = false;
    (input.lines || []).slice(0, MAX).forEach(function (l, i) {
      l = l || {}; var a = num(l.amount), p = num(l.prior);
      if (a === null && p === null) return; // empty row
      var type = TYPES.indexOf(l.type) >= 0 ? l.type : 'opex';
      if ((a !== null && !(a >= 0)) || (p !== null && !(p >= 0))) { errors.push('line' + (i + 1)); return; }
      if (p !== null) hasPrior = true;
      lines.push({ row: i + 1, name: String(l.name || '').trim() || 'Line ' + (i + 1), type: type, amount: a === null ? 0 : a, prior: p === null ? 0 : p });
    });
    if (!errors.length && !lines.length) errors.push('lines');
    if (errors.length) return { valid: false, errors: errors };
    var cur = totals(lines, 'amount'), prev = hasPrior ? totals(lines, 'prior') : null;
    var variance = null;
    if (prev) {
      variance = {};
      Object.keys(cur).forEach(function (k) {
        if (/Margin$|Pct$/.test(k)) variance[k] = cur[k] === null || prev[k] === null ? null : cur[k] - prev[k]; // percentage points
        else variance[k] = { change: cur[k] - prev[k], pct: prev[k] ? (cur[k] - prev[k]) / Math.abs(prev[k]) * 100 : null };
      });
    }
    lines.forEach(function (l) {
      l.share = pct(l.amount, cur.revenue);
      if (prev) { l.change = l.amount - l.prior; l.changePct = l.prior ? l.change / l.prior * 100 : null; l.favourable = l.change === 0 ? null : l.change * SIGN[l.type] > 0; }
    });
    // statement layout: section lines followed by their subtotal
    var st = [], sub = function (label, key, sign) {
      st.push({ kind: 'subtotal', key: key, label: label, current: cur[key], prior: prev ? prev[key] : null, sign: sign }); };
    var sec = function (type) { lines.filter(function (l) { return l.type === type; }).forEach(function (l) {
      st.push({ kind: 'line', type: type, label: l.name, current: l.amount, prior: prev ? l.prior : null, sign: SIGN[type] }); }); };
    sec('revenue'); sub('Total revenue', 'revenue', 1);
    sec('cos'); sub('Total cost of sales', 'cos', -1); sub('Gross profit', 'grossProfit', 1);
    sec('opex'); sub('Total operating expenses', 'opex', -1); sub('Operating profit', 'operatingProfit', 1);
    sec('otherIncome'); sec('otherExpense'); sub('Net profit', 'netProfit', 1);
    st.forEach(function (x) { if (prev) { x.change = x.current - x.prior; x.favourable = x.change === 0 ? null : x.change * x.sign > 0; } });
    return { valid: true, errors: [], lines: lines, hasPrior: hasPrior, current: cur, prior: prev, variance: variance, statement: st };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, TYPES: TYPES, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PnlCalc = api;
})(this);
