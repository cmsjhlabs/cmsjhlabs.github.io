(function (root) {
  // Used car flip profit per vehicle (an estimate from the figures entered):
  //   reconditioning = mechanical + bodywork + detailing + tyres;  holding cost = days to sell x holding cost per day
  //   total cost = purchase + auction/buyer fees + transport + reconditioning + inspection/registration + advertising + holding
  //   tax in the sale price: none = 0;  included = sale x tax % / (100 + tax %);  margin = MAX(0, sale - purchase) x tax % / (100 + tax %)
  //   net sale = sale price - tax;  gross profit = net sale - total cost
  //   commission = MAX(0, gross profit) x commission %;  net profit = gross profit - commission
  //   margin % = net profit / net sale;  ROI % = net profit / total cost
  //   maximum purchase price for a target profit P (other costs O, commission share k, tax share t = tax % / (100 + tax %)):
  //     none or included: net sale - O - P / (1 - k);  margin: sale - (O + P / (1 - k)) / (1 - t)
  // Money is rounded to the cent at each step.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 10000 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { purchase: 8000, fees: 400, transport: 150, mechanical: 650, bodywork: 300, detailing: 150, tyres: 400, inspection: 200, advertising: 100,
    days: 30, holdingPerDay: 5, sale: 12500, taxMode: 'none', taxPct: 10, commissionPct: 10, targetProfit: 1500 };
  var COSTS = ['fees', 'transport', 'mechanical', 'bodywork', 'detailing', 'tyres', 'inspection', 'advertising', 'holdingPerDay'];
  var SCENARIO_DAYS = [15, 30, 60, 90, 120];
  function core(o, days) {
    var recon = c(o.mechanical + o.bodywork + o.detailing + o.tyres), holding = c(days * o.holdingPerDay);
    var others = c(o.fees + o.transport + recon + o.inspection + o.advertising + holding), total = c(o.purchase + others);
    var share = o.taxPct / (100 + o.taxPct);
    var tax = o.taxMode === 'included' ? c(o.sale * share) : o.taxMode === 'margin' ? c(Math.max(0, o.sale - o.purchase) * share) : 0;
    var netSale = c(o.sale - tax), gross = c(netSale - total), commission = c(Math.max(0, gross) * o.commissionPct / 100), net = c(gross - commission);
    return { recon: recon, holding: holding, others: others, total: total, tax: tax, netSale: netSale, gross: gross, commission: commission, net: net,
      marginPct: netSale > 0 ? p2(net / netSale) : null, roiPct: total > 0 ? p2(net / total) : null };
  }
  function calculate(input) {
    input = input || {}; var errors = [], o = {};
    var purchase = num(input.purchase); if (!(purchase !== null && purchase >= 0 && purchase <= 1e8)) errors.push('purchase'); else o.purchase = purchase;
    COSTS.forEach(function (k) { var x = num(input[k]); if (x === null) x = 0; if (!(x >= 0 && x <= 1e8)) errors.push(k); else o[k] = x; });
    var days = num(input.days); if (days === null) days = 0; if (!(days >= 0 && days <= 3650 && days === Math.floor(days))) errors.push('days');
    var sale = num(input.sale); if (!(sale !== null && sale >= 0 && sale <= 1e8)) errors.push('sale'); else o.sale = sale;
    var mode = blank(input.taxMode) ? 'none' : String(input.taxMode); if (['none', 'included', 'margin'].indexOf(mode) < 0) errors.push('taxMode'); o.taxMode = mode;
    var tax = num(input.taxPct); if (tax === null) tax = 0; if (!(tax >= 0 && tax <= 100)) errors.push('taxPct'); o.taxPct = mode === 'none' ? 0 : tax;
    var com = num(input.commissionPct); if (com === null) com = 0; if (!(com >= 0 && com < 100)) errors.push('commissionPct'); o.commissionPct = com;
    var target = num(input.targetProfit); if (target !== null && !(target >= 0 && target <= 1e8)) errors.push('targetProfit');
    if (errors.length) return { valid: false, errors: errors };
    var r = core(o, days), share = o.taxPct / (100 + o.taxPct), maxPurchase = null;
    if (target !== null) {
      var need = (r.others) + target / (1 - com / 100);
      var x = mode === 'margin' ? o.sale - need / (1 - share) : r.netSale - need;
      maxPurchase = x >= 0 ? c(x) : 0;
    }
    var scenarios = SCENARIO_DAYS.concat(SCENARIO_DAYS.indexOf(days) < 0 ? [days] : []).sort(function (a, b) { return a - b; })
      .map(function (d) { var s = core(o, d); return { days: d, holding: s.holding, total: s.total, net: s.net, roiPct: s.roiPct, current: d === days }; });
    return { valid: true, errors: [], purchase: c(o.purchase), fees: c(o.fees), transport: c(o.transport), mechanical: c(o.mechanical), bodywork: c(o.bodywork), detailing: c(o.detailing),
      tyres: c(o.tyres), inspection: c(o.inspection), advertising: c(o.advertising), days: days, holdingPerDay: o.holdingPerDay, sale: c(o.sale), taxMode: mode, taxPct: o.taxPct,
      commissionPct: com, recon: r.recon, holding: r.holding, others: r.others, total: r.total, tax: r.tax, netSale: r.netSale, gross: r.gross, commission: r.commission, net: r.net,
      marginPct: r.marginPct, roiPct: r.roiPct, target: target, maxPurchase: maxPurchase, scenarios: scenarios };
  }
  var api = { DEFAULTS: DEFAULTS, SCENARIO_DAYS: SCENARIO_DAYS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UsedCarCalc = api;
})(this);
