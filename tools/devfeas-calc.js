(function (root) {
  // Property development feasibility, quick version (an estimate for a first look, not a valuation):
  //   gross revenue = dwellings x average sale price;  selling costs = gross x selling %
  //   tax on sales (optional, when sale prices include it) = gross x tax % / (100 + tax %)
  //   net revenue = gross - selling costs - tax on sales
  //   land costs = land price x (1 + acquisition %)
  //   construction = cost per dwelling x dwellings, or rate per m2 x total floor area
  //   building costs = construction + contingency % of construction + professional fees % of construction + authority fees
  //   finance (straight-line drawdown approximation): k = loan to cost % x interest % x months / 12;
  //     land is drawn on day one (whole term), building costs are drawn evenly (half outstanding on average)
  //     finance = k x land costs + k / 2 x building costs
  //   total development cost (TDC) = land costs + building costs + finance;  profit = net revenue - TDC
  //   margin on cost = profit / TDC;  margin on revenue = profit / net revenue
  //   residual land value at target margin m (algebraic): net revenue = (1 + m) x TDC, so
  //     land = (net revenue / (1 + m) - building costs x (1 + k / 2)) / ((1 + acquisition %) x (1 + k))
  //   break-even sale price per dwelling = TDC / (dwellings x (1 - selling % - tax % / (100 + tax %)))
  // Money is rounded to the cent (residual land value down, break-even and target prices up) and percentages to 2 decimal places.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function up(x) { return Math.ceil(x * 100 - 1e-6) / 100; }
  function down(x) { return Math.floor(x * 100 + 1e-6) / 100; }
  function p2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { dwellings: 4, salePrice: 1000000, sellingPct: 3, taxPct: 0, land: 1200000, acqPct: 5.5, buildMode: 'm2', perDwelling: 390000, ratePerM2: 2600, areaM2: 600,
    contingencyPct: 5, feesPct: 8, authority: 60000, ltcPct: 70, interestPct: 8, months: 18, targetPct: 20 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, lo, hi, opt, intOnly) {
      var x = num(input[k]); if (x === null && opt) x = 0;
      if (x === null || !(x >= lo && x <= hi) || (intOnly && x !== Math.floor(x))) { errors.push(k); x = NaN; } v[k] = x;
    }
    var mode = input.buildMode === 'dwelling' ? 'dwelling' : 'm2';
    get('dwellings', 1, 1000, false, true); get('salePrice', 0.01, 1e10); get('sellingPct', 0, 20, true); get('taxPct', 0, 30, true);
    get('land', 0, 1e11, false); get('acqPct', 0, 20, true);
    if (mode === 'dwelling') get('perDwelling', 0.01, 1e10); else { get('ratePerM2', 0.01, 1e6); get('areaM2', 0.01, 1e7); }
    get('contingencyPct', 0, 50, true); get('feesPct', 0, 50, true); get('authority', 0, 1e10, true);
    get('ltcPct', 0, 100, true);
    if (v.ltcPct > 0) { get('interestPct', 0, 30, false); get('months', 1, 120, false); } else { get('interestPct', 0, 30, true); get('months', 0, 120, true); }
    get('targetPct', 0, 100, false);
    if (errors.length) return { valid: false, errors: errors };
    var taxShare = v.taxPct / (100 + v.taxPct), keep = 1 - v.sellingPct / 100 - taxShare;
    var gross = c(v.dwellings * v.salePrice), selling = c(gross * v.sellingPct / 100), tax = c(gross * taxShare), net = c(gross - selling - tax);
    var acq = c(v.land * v.acqPct / 100), landCosts = c(v.land + acq);
    var construction = c(mode === 'dwelling' ? v.perDwelling * v.dwellings : v.ratePerM2 * v.areaM2);
    var contingency = c(construction * v.contingencyPct / 100), fees = c(construction * v.feesPct / 100), authority = c(v.authority);
    var building = c(construction + contingency + fees + authority);
    var k = v.ltcPct / 100 * v.interestPct / 100 * v.months / 12;
    var financeLand = c(landCosts * k), financeBuild = c(building * k / 2), finance = c(financeLand + financeBuild);
    var tdc = c(landCosts + building + finance), profit = c(net - tdc), m = v.targetPct / 100;
    var loanPeak = c((landCosts + building) * v.ltcPct / 100), equity = c(landCosts + building - loanPeak);
    var residual = down((net / (1 + m) - building * (1 + k / 2)) / ((1 + v.acqPct / 100) * (1 + k)));
    var breakEven = up(tdc / (v.dwellings * keep)), targetPrice = up(tdc * (1 + m) / (v.dwellings * keep));
    var costRows = [['Land price', c(v.land)], ['Acquisition costs', acq], ['Construction', construction], ['Contingency', contingency], ['Professional fees', fees],
      ['Authority fees', authority], ['Finance interest', finance]].map(function (x) { return { name: x[0], amount: x[1], pct: tdc > 0 ? p2(x[1] / tdc * 100) : 0, perDwelling: c(x[1] / v.dwellings) }; });
    return { valid: true, errors: [], buildMode: mode, dwellings: v.dwellings, salePrice: v.salePrice, gross: gross, selling: selling, tax: tax, net: net,
      landCosts: landCosts, acquisition: acq, construction: construction, constructionPerDwelling: c(construction / v.dwellings), contingency: contingency, fees: fees, authority: authority,
      building: building, financeFactor: k, financeLand: financeLand, financeBuild: financeBuild, finance: finance, loanPeak: loanPeak, equity: equity,
      tdc: tdc, tdcPerDwelling: c(tdc / v.dwellings), profit: profit, isLoss: profit < 0,
      marginOnCost: tdc > 0 ? p2(profit / tdc * 100) : null, marginOnRevenue: p2(profit / net * 100), targetPct: v.targetPct, meetsTarget: tdc > 0 && profit / tdc >= m - 1e-12,
      residual: residual, residualGap: c(residual - v.land), breakEven: breakEven, targetPrice: targetPrice, costRows: costRows };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DevFeasCalc = api;
})(this);
