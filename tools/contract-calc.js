(function (root) {
  // Maintenance service contract pricing:
  //   labour per visit = labour minutes / 60 x technician cost per hour;  travel per visit = travel minutes / 60 x technician cost per hour
  //   direct cost per visit = labour + travel + parts and consumables;  overhead per visit = direct cost x overhead %
  //   cost per visit = direct cost + overhead;  annual cost = cost per visit x visits per year
  //   annual price for the target margin = annual cost / (1 - target margin %), rounded UP to the cent (margin is profit / price)
  //   price per visit = annual price / visits;  billing amount = annual price / billing periods (12 monthly, 4 quarterly, 1 annual)
  //   margin at a quoted annual price = (quote - annual cost) / quote
  //   year n price = year 1 price x (1 + annual increase %)^(n - 1), rounded to the cent; total contract value = sum of the yearly prices
  // Money is rounded to the cent at each step. Costs are held at today's figures in later years.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function up(x) { return x > 0 ? Math.ceil(x * 100 - 1e-7) / 100 : 0; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var BILLING = { monthly: { label: 'Monthly', periods: 12, per: 'month' }, quarterly: { label: 'Quarterly', periods: 4, per: 'quarter' }, annual: { label: 'Annual', periods: 1, per: 'year' } };
  var DEFAULTS = { visits: 4, labourMin: 120, rate: 60, travelMin: 30, parts: 30, overheadPct: 25, marginPct: 25, years: 3, increasePct: 4, billing: 'monthly', quote: 1100 };
  // [min, max, value used when blank]
  var RULES = { labourMin: [0, 6000, 0], rate: [0, 1e5, 0], travelMin: [0, 6000, 0], parts: [0, 1e7, 0], overheadPct: [0, 500, 0], marginPct: [0, 95, 0], increasePct: [0, 50, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var visits = num(input.visits); if (!(visits >= 1 && visits <= 365 && visits === Math.floor(visits))) errors.push('visits');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    var years = num(input.years); if (years === null) years = 1; if (!(years >= 1 && years <= 20 && years === Math.floor(years))) errors.push('years');
    var billing = blank(input.billing) ? 'monthly' : String(input.billing); if (!BILLING[billing]) errors.push('billing');
    var quote = num(input.quote); if (quote !== null && !(quote > 0 && quote <= 1e8)) errors.push('quote');
    if (errors.length) return { valid: false, errors: errors };
    var labour = c(v.labourMin / 60 * v.rate), travel = c(v.travelMin / 60 * v.rate), parts = c(v.parts), direct = c(labour + travel + parts);
    var overhead = c(direct * v.overheadPct / 100), perVisit = c(direct + overhead);
    if (!(perVisit > 0)) return { valid: false, errors: ['cost'] };
    var annualCost = c(perVisit * visits), price = up(annualCost / (1 - v.marginPct / 100)), profit = c(price - annualCost), b = BILLING[billing];
    var lines = [{ key: 'labour', name: 'Labour (' + v.labourMin + ' min)', perVisit: labour }, { key: 'travel', name: 'Travel (' + v.travelMin + ' min)', perVisit: travel },
      { key: 'parts', name: 'Parts and consumables', perVisit: parts }, { key: 'overhead', name: 'Overhead (' + v.overheadPct + '%)', perVisit: overhead }];
    lines.forEach(function (l) { l.perYear = c(l.perVisit * visits); });
    var yearRows = [], total = 0;
    for (var y = 1; y <= years; y++) {
      var p = y === 1 ? price : c(price * Math.pow(1 + v.increasePct / 100, y - 1)); total = c(total + p);
      yearRows.push({ year: y, price: p, billing: c(p / b.periods), perVisit: c(p / visits), cost: annualCost, profit: c(p - annualCost), cumulative: total });
    }
    var res = { valid: true, errors: [], visits: visits, years: years, billing: billing, periods: b.periods, per: b.per, billingLabel: b.label, marginPct: v.marginPct, increasePct: v.increasePct,
      hoursPerVisit: Math.round((v.labourMin + v.travelMin) / 60 * 100) / 100, labour: labour, travel: travel, parts: parts, direct: direct, overhead: overhead, perVisit: perVisit,
      lines: lines, annualCost: annualCost, price: price, profit: profit, pricePerVisit: c(price / visits), billingAmount: c(price / b.periods), monthly: c(price / 12),
      yearRows: yearRows, totalValue: total, totalProfit: c(total - annualCost * years), quote: quote === null ? null : c(quote) };
    if (quote !== null) {
      var qp = c(quote - annualCost);
      Object.assign(res, { quoteProfit: qp, quoteMargin: r1(qp / quote * 100), quoteBelowCost: qp < 0, quotePerVisit: c(quote / visits), quoteGap: c(quote - price) });
    } else Object.assign(res, { quoteProfit: null, quoteMargin: null, quoteBelowCost: false, quotePerVisit: null, quoteGap: null });
    return res;
  }
  var api = { DEFAULTS: DEFAULTS, BILLING: BILLING, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ContractCalc = api;
})(this);
