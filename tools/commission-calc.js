(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  var MAX_TIERS = 5;
  // Example plan only (same as the tutorial): tier starts are % of quota, rates are %.
  var DEFAULT_TIERS = [{ start: 0, rate: 4 }, { start: 60, rate: 6 }, { start: 100, rate: 9 }, { start: 130, rate: 12 }];
  // drop empty rows, keep at most 5, sort by start
  function cleanTiers(tiers) {
    var out = [];
    (tiers || []).forEach(function (t) {
      if (!t || (blank(t.start) && blank(t.rate)) || out.length >= MAX_TIERS) return;
      out.push({ start: num(t.start), rate: num(t.rate) });
    });
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
  }
  // o: {sales, quota, flatRate (%), tiers: [{start (% of quota), rate (%)}], baseSalary (optional)}
  function commission(o) {
    var sales = num(o.sales), quota = num(o.quota), flatRate = num(o.flatRate), base = Math.max(0, num(o.baseSalary));
    var tiers = cleanTiers(o.tiers || DEFAULT_TIERS);
    var negative = sales < 0 || flatRate < 0 || tiers.some(function (t) { return t.start < 0 || t.rate < 0; });
    var duplicate = tiers.some(function (t, i) { return i > 0 && t.start === tiers[i - 1].start; });
    var flat = Math.max(0, sales) * flatRate / 100;
    if (!(quota > 0) || !tiers.length || negative || sales < 0) {
      return { valid: false, flat: flat, negative: negative, duplicate: duplicate, noTiers: !tiers.length, noQuota: !(quota > 0) };
    }
    var attainment = sales / quota * 100, marginal = 0, reached = -1;
    var bands = tiers.map(function (t, i) {
      var from = quota * t.start / 100, to = i + 1 < tiers.length ? quota * tiers[i + 1].start / 100 : null;
      var inBand = Math.max(0, (to === null ? sales : Math.min(sales, to)) - from), amount = inBand * t.rate / 100;
      marginal += amount;
      if (attainment >= t.start - 1e-9) reached = i;
      return { start: t.start, end: to === null ? null : tiers[i + 1].start, rate: t.rate, from: from, to: to, salesInBand: inBand, amount: amount };
    });
    var retroRate = reached >= 0 ? tiers[reached].rate : 0, retro = sales * retroRate / 100;
    return { valid: true, sales: sales, quota: quota, attainment: attainment, flat: flat, marginal: marginal, retroactive: retro,
      retroRate: retroRate, tierReached: reached, difference: retro - marginal, bands: bands, tiers: tiers, base: base,
      totalFlat: base + flat, totalMarginal: base + marginal, totalRetroactive: base + retro,
      effectiveMarginalRate: sales > 0 ? marginal / sales * 100 : 0, firstTierAboveZero: tiers[0].start > 0,
      negative: false, duplicate: duplicate };
  }
  var api = { commission: commission, cleanTiers: cleanTiers, DEFAULT_TIERS: DEFAULT_TIERS, MAX_TIERS: MAX_TIERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CommissionCalc = api;
})(this);
