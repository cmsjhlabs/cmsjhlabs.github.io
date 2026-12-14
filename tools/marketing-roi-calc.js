(function (root) {
  // Marketing ROI: cost per lead, CAC, conversion rate, ROAS, ROI on revenue and on gross profit, break-even ROAS.
  // Blank inputs are allowed: any metric that needs a blank or zero denominator is returned as null (shown as "-").
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function div(a, b) { return a === null || b === null || b === 0 ? null : a / b; }
  // input: { spend, leads, customers, revenue, margin (gross margin %, optional) }
  function calculate(input) {
    input = input || {};
    var spend = num(input.spend), leads = num(input.leads), customers = num(input.customers), revenue = num(input.revenue), mPct = num(input.margin), errors = [], notes = [];
    [['spend', spend], ['leads', leads], ['customers', customers], ['revenue', revenue]].forEach(function (p) { if (p[1] !== null && !(p[1] >= 0)) errors.push(p[0]); });
    if (mPct !== null && !(mPct >= 0 && mPct <= 100)) errors.push('margin');
    if (errors.length) return { valid: false, errors: errors };
    var margin = mPct === null ? null : mPct / 100;
    if (leads !== null && customers !== null && customers > leads) notes.push('customers>leads');
    var grossProfit = revenue === null || margin === null ? null : revenue * margin;
    var roas = div(revenue, spend);
    return {
      valid: true, errors: [], notes: notes,
      spend: spend, leads: leads, customers: customers, revenue: revenue, margin: margin,
      cpl: div(spend, leads),
      cac: div(spend, customers),
      conversion: div(customers, leads),
      revenuePerCustomer: div(revenue, customers),
      roas: roas,
      roiRevenue: revenue === null ? null : div(revenue - spend, spend),
      grossProfit: grossProfit,
      profitAfterMarketing: grossProfit === null || spend === null ? null : grossProfit - spend,
      roiProfit: grossProfit === null ? null : div(grossProfit - spend, spend),
      breakEvenRoas: margin === null || margin === 0 ? null : 1 / margin,
      profitable: grossProfit === null || spend === null ? null : grossProfit - spend >= 0
    };
  }
  var api = { num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MarketingROI = api;
})(this);
