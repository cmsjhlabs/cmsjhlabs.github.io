(function (root) {
  // Community garden plot fees and running costs (an estimate). Figures are per year.
  //   fees at full occupancy = full plots x full fee + half plots x half fee + raised beds x bed fee
  //   fees let = fees at full occupancy x occupancy %; concession discount = fees let x concession share % x concession discount %
  //   plot income = fees let - concession discount; income = plot income + grants
  //   costs = water + insurance + tools and shed upkeep + seed and compost; surplus (or deficit) = income - costs
  //   area = full plots x full size + half plots x half size + beds x bed size; fee per square metre = fees at full occupancy / area
  //   break-even scale = (costs - grants) / (occupancy x (1 - concession share x discount)) / fees at full occupancy;
  //   each fee to break even = its fee x break-even scale (all fees move by the same share)
  //   months of reserve = reserve held / (costs / 12); reserve target = target months x costs / 12
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { fullPlots: 20, fullSize: 125, fullFee: 80, halfPlots: 16, halfSize: 60, halfFee: 45, beds: 10, bedSize: 4, bedFee: 20,
    concessionPct: 25, concessionDiscPct: 50, occupancyPct: 90, water: 900, insurance: 450, toolsUpkeep: 300, seedCompost: 400, grants: 500,
    reserveTargetMonths: 6, reserveHeld: 1000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, count = function (x) { return x >= 0 && x <= 1e4 && Math.abs(x - Math.round(x)) < 1e-9; },
      size = function (x) { return x >= 0 && x <= 1e5; };
    get('fullPlots', count); get('fullSize', size); get('fullFee', money); get('halfPlots', count); get('halfSize', size); get('halfFee', money);
    get('beds', count); get('bedSize', size); get('bedFee', money); get('concessionPct', pct); get('concessionDiscPct', pct); get('occupancyPct', pct, true);
    get('water', money); get('insurance', money); get('toolsUpkeep', money); get('seedCompost', money); get('grants', money);
    get('reserveTargetMonths', function (x) { return x >= 0 && x <= 120; }); get('reserveHeld', money);
    if (errors.length === 0 && v.fullPlots + v.halfPlots + v.beds === 0) errors.push('fullPlots');
    if (errors.length) return { valid: false, errors: errors };
    var plots = v.fullPlots + v.halfPlots + v.beds, listFees = v.fullPlots * v.fullFee + v.halfPlots * v.halfFee + v.beds * v.bedFee;
    var occ = v.occupancyPct / 100, cd = (v.concessionPct / 100) * (v.concessionDiscPct / 100);
    var let_ = listFees * occ, concession = let_ * cd, plotIncome = let_ - concession, income = plotIncome + v.grants;
    var costs = v.water + v.insurance + v.toolsUpkeep + v.seedCompost, surplus = income - costs;
    var area = v.fullPlots * v.fullSize + v.halfPlots * v.halfSize + v.beds * v.bedSize;
    var factor = listFees > 0 && occ * (1 - cd) > 0 ? Math.max(0, (costs - v.grants) / (occ * (1 - cd)) / listFees) : null;
    var monthly = costs / 12, target = v.reserveTargetMonths * monthly;
    function per(f, s) { return s > 0 ? c(f / s) : null; }
    return { valid: true, errors: [], inputs: v, plots: plots, plotsLet: Math.round(plots * occ * 10) / 10, listFees: c(listFees), feesLet: c(let_),
      concessionDiscount: c(concession), plotIncome: c(plotIncome), income: c(income), costs: c(costs), surplus: c(surplus), area: Math.round(area * 100) / 100,
      feePerM2: area > 0 ? Math.round(listFees / area * 10000 + 1e-7) / 10000 : null, fullPerM2: per(v.fullFee, v.fullSize), halfPerM2: per(v.halfFee, v.halfSize), bedPerM2: per(v.bedFee, v.bedSize),
      breakEvenScale: factor == null ? null : Math.round(factor * 10000 + 1e-7) / 10000,
      fullFeeNeeded: factor == null ? null : c(v.fullFee * factor), halfFeeNeeded: factor == null ? null : c(v.halfFee * factor), bedFeeNeeded: factor == null ? null : c(v.bedFee * factor),
      monthlyCosts: c(monthly), monthsReserve: costs > 0 ? Math.round(v.reserveHeld / monthly * 100 + 1e-7) / 100 : null,
      reserveTarget: c(target), reserveGap: c(Math.max(0, target - v.reserveHeld)) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CommunityGardenCalc = api;
})(this);
