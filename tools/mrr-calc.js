(function (root) {
  // MRR and churn calculator (an estimate for planning):
  //   ending MRR = starting MRR + new + expansion - contraction - churned MRR; net new MRR = ending - starting
  //   ending customers = starting + new - churned customers
  //   customer churn % = churned customers / starting customers
  //   gross revenue churn % = (contraction + churned MRR) / starting MRR
  //   net revenue churn % = (contraction + churned MRR - expansion) / starting MRR (negative = expansion beats losses)
  //   ARPU = ending MRR / ending customers; simple LTV = ARPU / customer churn rate (monthly); ARR = ending MRR x 12
  //   12-month projection at constant rates: each month starts from the last month's ending MRR,
  //     new MRR = this month's new MRR (same amount every month), expansion, contraction and churn = this month's % of starting MRR;
  //     customers = start x (1 - customer churn %) + new customers
  var DEFAULTS = { startMrr: 20000, startCustomers: 400, newMrr: 1500, expansion: 600, contraction: 200, churnedMrr: 800, newCustomers: 30, churnedCustomers: 16, months: 12 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    ['startMrr', 'startCustomers', 'newMrr', 'expansion', 'contraction', 'churnedMrr', 'newCustomers', 'churnedCustomers'].forEach(function (k) {
      var n = num(input[k]); if (n === null) n = (k === 'startMrr' || k === 'startCustomers') ? NaN : 0; v[k] = n;
      var whole = /Customers$/.test(k);
      if (!(n >= 0 && n <= 1e10) || (whole && Math.floor(n) !== n)) errors.push(k);
    });
    var months = num(input.months); if (months === null) months = 12;
    if (!(months >= 1 && months <= 36 && Math.floor(months) === months)) errors.push('months');
    if (!errors.length) {
      if (!(v.startMrr > 0)) errors.push('startMrr');
      if (!(v.startCustomers > 0)) errors.push('startCustomers');
      if (v.contraction + v.churnedMrr > v.startMrr) errors.push('churnedMrr');
      if (v.churnedCustomers > v.startCustomers) errors.push('churnedCustomers');
    }
    if (errors.length) return { valid: false, errors: errors };
    var S = v.startMrr, end = r2(S + v.newMrr + v.expansion - v.contraction - v.churnedMrr), netNew = r2(end - S);
    var endC = v.startCustomers + v.newCustomers - v.churnedCustomers;
    var custChurn = v.churnedCustomers / v.startCustomers, grossChurn = (v.contraction + v.churnedMrr) / S, netChurn = (v.contraction + v.churnedMrr - v.expansion) / S;
    var arpuRaw = endC > 0 ? end / endC : null;
    var ltv = arpuRaw !== null && custChurn > 0 ? r2(arpuRaw / custChurn) : null;
    var eR = v.expansion / S, cR = v.contraction / S, chR = v.churnedMrr / S, rows = [], m = end, c = endC;
    for (var i = 1; i <= months; i++) {
      var ex = m * eR, co = m * cR, ch = m * chR, nm = m + v.newMrr + ex - co - ch, nc = c * (1 - custChurn) + v.newCustomers;
      rows.push({ month: i, start: r2(m), newMrr: r2(v.newMrr), expansion: r2(ex), contraction: r2(co), churned: r2(ch), end: r2(nm), customers: Math.round(nc), arr: r2(nm * 12) });
      m = nm; c = nc;
    }
    var nc = netChurn;
    return { valid: true, errors: [], startMrr: S, endMrr: end, netNew: netNew, growthPct: r2(netNew / S * 100), startCustomers: v.startCustomers, endCustomers: endC,
      newMrr: v.newMrr, expansion: v.expansion, contraction: v.contraction, churnedMrr: v.churnedMrr, newCustomers: v.newCustomers, churnedCustomers: v.churnedCustomers,
      customerChurnPct: r2(custChurn * 100), grossChurnPct: r2(grossChurn * 100), netChurnPct: r2(nc * 100),
      arpu: arpuRaw === null ? null : r2(arpuRaw), ltv: ltv, arr: r2(end * 12), lifetimeMonths: custChurn > 0 ? r1(1 / custChurn) : null,
      steadyMrr: nc > 0 ? r2(v.newMrr / nc) : null, projection: rows, months: months,
      finalMrr: rows[rows.length - 1].end, finalArr: rows[rows.length - 1].arr, finalCustomers: rows[rows.length - 1].customers };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MrrCalc = api;
})(this);
