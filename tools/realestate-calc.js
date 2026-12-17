(function (root) {
  // Real estate commission split (an estimate from the figures entered):
  //   gross commission = sale price x commission %  (flat)
  //     or, tiered (marginal): each price band's rate applies only to the part of the price inside that band;
  //     a band with a blank "up to" covers everything above the previous band, and any price above the last limit uses the last band's rate
  //   tax on commission = gross commission x tax %;  total charged to the seller = gross commission + tax
  //   referral fee = gross commission x referral %;  franchise / office fee = gross commission x fee %
  //   commission pool to split = gross commission - referral - franchise / office fee - marketing costs recovered
  //   agent share = pool x agent split % (nothing when the pool is negative);  net to agency = pool - agent share
  //   agent take-home = agent share - the agent's own costs per sale (before income tax);  effective commission % = gross commission / sale price
  //   sales needed a year = target agent take-home / agent take-home on a sale at the average price (same settings), rounded up
  // Money is rounded to the cent at each step. Income tax on the agent's share is not included.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var MAX_TIERS = 3;
  var DEFAULTS = { price: 650000, mode: 'flat', ratePct: 2.5, tiers: [{ upTo: 500000, ratePct: 2.5 }, { upTo: 1000000, ratePct: 2 }, { upTo: '', ratePct: 1.5 }],
    taxPct: 10, marketing: 1325, referralPct: 10, franchisePct: 8, splitPct: 60, agentCosts: 200, target: 120000, avgPrice: 650000 };
  // [min, max, value used when blank]
  var RULES = { taxPct: [0, 100, 0], marketing: [0, 1e8, 0], referralPct: [0, 100, 0], franchisePct: [0, 100, 0], splitPct: [0, 100, 0], agentCosts: [0, 1e8, 0] };
  function tieredCommission(price, tiers) {
    var lower = 0, total = 0, rows = [];
    for (var i = 0; i < tiers.length; i++) {
      var t = tiers[i], upper = t.upTo === null || i === tiers.length - 1 && price > t.upTo ? Infinity : t.upTo;
      var part = Math.max(0, Math.min(price, upper) - lower), amt = c(part * t.ratePct / 100);
      rows.push({ band: i + 1, from: lower, upTo: upper === Infinity ? null : upper, ratePct: t.ratePct, amount: part, commission: amt });
      total += amt; lower = upper;
      if (upper === Infinity) break;
    }
    return { total: c(total), rows: rows };
  }
  function split(gross, v) {
    var referral = c(gross * v.referralPct / 100), franchise = c(gross * v.franchisePct / 100), marketing = c(v.marketing);
    var pool = c(gross - referral - franchise - marketing), agent = pool > 0 ? c(pool * v.splitPct / 100) : 0;
    return { referral: referral, franchise: franchise, marketing: marketing, pool: pool, agent: agent, agency: c(pool - agent), takeHome: c(agent - v.agentCosts) };
  }
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, tiers = [];
    var price = num(input.price); if (!(price > 0 && price <= 1e10)) errors.push('price');
    var mode = blank(input.mode) ? 'flat' : String(input.mode); if (mode !== 'flat' && mode !== 'tiered') errors.push('mode');
    var rate = null;
    if (mode === 'flat') { rate = num(input.ratePct); if (!(rate !== null && rate >= 0 && rate <= 50)) errors.push('ratePct'); }
    else if (mode === 'tiered') {
      var bad = false, open = false;
      (input.tiers || []).slice(0, MAX_TIERS).forEach(function (t) {
        t = t || {}; var u = num(t.upTo), r = num(t.ratePct);
        if (u === null && r === null) return;
        if (open || r === null || !(r >= 0 && r <= 50) || u !== null && !(u > 0 && u <= 1e10) || u !== null && tiers.length && tiers[tiers.length - 1].upTo !== null && u <= tiers[tiers.length - 1].upTo) bad = true;
        if (u === null) open = true;
        tiers.push({ upTo: u, ratePct: r });
      });
      if (bad || !tiers.length) errors.push('tiers');
    }
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    if (v.referralPct + v.franchisePct > 100) errors.push('fees');
    var target = num(input.target); if (target !== null && !(target > 0 && target <= 1e9)) errors.push('target');
    var avgPrice = num(input.avgPrice); if (avgPrice !== null && !(avgPrice > 0 && avgPrice <= 1e10)) errors.push('avgPrice');
    if (errors.length) return { valid: false, errors: errors };
    function gross(p) { return mode === 'flat' ? { total: c(p * rate / 100), rows: [] } : tieredCommission(p, tiers); }
    var g = gross(price), G = g.total, s = split(G, v), tax = c(G * v.taxPct / 100);
    var avg = avgPrice === null ? price : avgPrice, ga = gross(avg).total, sa = split(ga, v), sales = null;
    if (target !== null && sa.takeHome > 0) sales = Math.ceil(target / sa.takeHome - 1e-9);
    return { valid: true, errors: [], mode: mode, price: price, ratePct: rate, bands: g.rows, gross: G, tax: tax, chargedToSeller: c(G + tax),
      referral: s.referral, franchise: s.franchise, marketing: s.marketing, pool: s.pool, agent: s.agent, agency: s.agency, agentCosts: c(v.agentCosts), takeHome: s.takeHome, negativePool: s.pool < 0,
      effectivePct: r2(G / price * 100), agentPctOfPrice: r2(s.agent / price * 100), agentPctOfGross: G > 0 ? r2(s.agent / G * 100) : null,
      target: target, avgPrice: avg, avgGross: ga, agentPerAvgSale: sa.agent, takeHomePerAvgSale: sa.takeHome, salesNeeded: sales, volumeNeeded: sales === null ? null : c(sales * avg),
      monthlySales: sales === null ? null : r2(sales / 12) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_TIERS: MAX_TIERS, num: num, tieredCommission: tieredCommission, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RealEstateCalc = api;
})(this);
