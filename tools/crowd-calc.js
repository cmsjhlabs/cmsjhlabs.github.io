(function (root) {
  // Crowdfunding campaign net funds and reward tier profit (an estimate from the figures entered).
  //   pledges total = sum of tier pledge x backers (mode "tiers"), an entered total (mode "total") or backers x average pledge (mode "avg")
  //   platform fee = pledges x platform %;  processing = pledges x processing % + fixed fee x number of pledges (backers)
  //   tax = pledges x tax % / (100 + tax %)  (sales tax or VAT included in pledges; 0 if none)
  //   net funds = pledges - platform fee - processing - tax
  //   fulfilment per backer = unit cost + packaging + shipping;  tier fulfilment = backers x fulfilment per backer
  //   tier margin per backer = pledge - fees on that pledge - tax in that pledge - fulfilment per backer
  //   profit = net funds - total fulfilment - other campaign costs
  //   contribution per backer = (net funds - fulfilment) / backers;  break-even backers = other costs / contribution, rounded up
  //   % of goal = pledges / goal;  backers to reach goal = goal / average pledge, rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var MAX = 6;
  var DEFAULTS = { goal: 20000, pledgeMode: 'tiers', pledgeTotal: 30000, backers: 600, avgPledge: 50,
    platformPct: 5, processingPct: 3, fixedFee: 0.2, taxPct: 0, otherCosts: 2500,
    tiers: [
      { name: 'Thank-you and digital reward', pledge: 10, backers: 150, unit: 0, packaging: 0, shipping: 0 },
      { name: 'Standard edition', pledge: 45, backers: 300, unit: 12, packaging: 1.5, shipping: 8 },
      { name: 'Deluxe edition', pledge: 85, backers: 120, unit: 22, packaging: 2.5, shipping: 10 },
      { name: 'Collector bundle', pledge: 150, backers: 25, unit: 45, packaging: 4, shipping: 14 }
    ] };
  // [min, max, value used when blank]
  var RULES = { platformPct: [0, 50, 0], processingPct: [0, 50, 0], fixedFee: [0, 1000, 0], taxPct: [0, 50, 0], otherCosts: [0, 1e9, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var mode = blank(input.pledgeMode) ? 'tiers' : String(input.pledgeMode); if (['tiers', 'total', 'avg'].indexOf(mode) < 0) errors.push('pledgeMode');
    var goal = num(input.goal); if (!(goal !== null && goal > 0 && goal <= 1e10)) errors.push('goal');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    var tiers = [], tierErr = false;
    (input.tiers || []).slice(0, MAX).forEach(function (t, i) {
      t = t || {};
      if (blank(t.pledge) && blank(t.backers) && blank(t.unit) && blank(t.packaging) && blank(t.shipping)) return;
      var pl = num(t.pledge), b = num(t.backers), u = num(t.unit), k = num(t.packaging), s = num(t.shipping);
      if (u === null) u = 0; if (k === null) k = 0; if (s === null) s = 0;
      if (!(pl > 0 && pl <= 1e7) || !(b !== null && b >= 0 && b <= 1e7 && Math.floor(b) === b) || !(u >= 0 && u <= 1e7) || !(k >= 0 && k <= 1e7) || !(s >= 0 && s <= 1e7)) { errors.push('tier' + (i + 1)); tierErr = true; return; }
      tiers.push({ row: i + 1, name: blank(t.name) ? 'Tier ' + (i + 1) : String(t.name).trim(), pledge: pl, backers: b, unit: u, packaging: k, shipping: s });
    });
    var pledges, backers;
    if (mode === 'tiers') { if (!tierErr && !tiers.some(function (t) { return t.backers > 0; })) errors.push('tiers'); }
    else {
      backers = num(input.backers); if (!(backers !== null && backers > 0 && backers <= 1e7 && Math.floor(backers) === backers)) errors.push('backers');
      if (mode === 'total') { pledges = num(input.pledgeTotal); if (!(pledges !== null && pledges > 0 && pledges <= 1e10)) errors.push('pledgeTotal'); }
      else { var avg = num(input.avgPledge); if (!(avg !== null && avg > 0 && avg <= 1e7)) errors.push('avgPledge'); else pledges = c(backers * avg); }
    }
    if (errors.length) return { valid: false, errors: errors };
    var fees = (v.platformPct + v.processingPct) / 100, taxShare = v.taxPct / (100 + v.taxPct);
    var tierPledges = 0, tierBackers = 0, fulfil = 0;
    tiers.forEach(function (t) {
      t.pledges = c(t.pledge * t.backers); t.perBacker = c(t.unit + t.packaging + t.shipping); t.fulfil = c(t.perBacker * t.backers);
      t.feesPerBacker = c(t.pledge * fees + v.fixedFee); t.taxPerBacker = c(t.pledge * taxShare);
      t.netPerBacker = c(t.pledge - t.feesPerBacker - t.taxPerBacker); t.marginPerBacker = c(t.netPerBacker - t.perBacker);
      t.marginPct = p2(t.marginPerBacker / t.pledge * 100); t.margin = c(t.marginPerBacker * t.backers);
      tierPledges += t.pledges; tierBackers += t.backers; fulfil += t.fulfil;
    });
    tierPledges = c(tierPledges); fulfil = c(fulfil);
    if (mode === 'tiers') { pledges = tierPledges; backers = tierBackers; }
    var platform = c(pledges * v.platformPct / 100), processing = c(pledges * v.processingPct / 100 + v.fixedFee * backers);
    var tax = c(pledges * taxShare), feeTotal = c(platform + processing), net = c(pledges - feeTotal - tax);
    var contribution = c(net - fulfil), profit = c(contribution - v.otherCosts), perBacker = contribution / backers;
    var avgPledge = pledges / backers;
    var breakEven = v.otherCosts === 0 ? 0 : perBacker > 0 ? Math.ceil(v.otherCosts / perBacker - 1e-9) : null;
    tiers.forEach(function (t) { t.pctOfPledges = pledges > 0 ? p2(t.pledges / pledges * 100) : null; });
    var worst = tiers.filter(function (t) { return t.backers > 0; }).sort(function (a, b) { return a.marginPct - b.marginPct; })[0] || null;
    return { valid: true, errors: [], pledgeMode: mode, goal: goal, pledges: pledges, backers: backers, avgPledge: c(avgPledge),
      pctOfGoal: p2(pledges / goal * 100), funded: pledges >= goal, backersForGoal: Math.ceil(goal / avgPledge - 1e-9),
      platform: platform, processing: processing, fees: feeTotal, tax: tax, net: net, netPct: p2(net / pledges * 100),
      fulfil: fulfil, fulfilPct: p2(fulfil / pledges * 100), otherCosts: c(v.otherCosts), contribution: contribution,
      contributionPerBacker: c(perBacker), profit: profit, isLoss: profit < 0, profitPct: p2(profit / pledges * 100),
      breakEvenBackers: breakEven, tierPledges: tierPledges, tierBackers: tierBackers,
      unrewarded: c(pledges - tierPledges), unrewardedBackers: backers - tierBackers, tiers: tiers, worst: worst };
  }
  var api = { MAX: MAX, DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CrowdCalc = api;
})(this);
