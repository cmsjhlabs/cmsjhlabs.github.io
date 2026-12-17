(function (root) {
  // Auto repair job quote (one job):
  //   labour = hours x labour rate;  parts charge = parts cost x (1 + parts markup %);  sublet charge = sublet cost x (1 + sublet markup %)
  //   shop supplies = labour x supplies %;  subtotal = labour + parts charge + sublet charge + supplies - discount (a fixed amount, before tax)
  //   tax = subtotal x tax %;  total = subtotal + tax
  //   gross profit (before wages) = subtotal - parts cost - sublet cost;  margin = gross profit / subtotal
  //   effective labour rate = (labour - discount) / hours  (the discount is treated as coming off labour)
  //   wages = hours x mechanic wage per hour (optional);  profit after wages = gross profit - wages
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function inR(v, lo, hi) { return v >= lo && v <= hi; }
  var DEFAULTS = { hours: 3.5, rate: 120, parts: 280, partsMarkup: 40, sublet: 150, subletMarkup: 20, suppliesPct: 5, discount: 20, taxPct: 10, wage: 35 };
  var LIMITS = { hours: [0, 1000], rate: [0, 1e5], parts: [0, 1e7], partsMarkup: [0, 1000], sublet: [0, 1e7], subletMarkup: [0, 1000], suppliesPct: [0, 100], discount: [0, 1e7], taxPct: [0, 100], wage: [0, 1e5] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    Object.keys(LIMITS).forEach(function (k) {
      var n = num(input[k]); if (n === null) { v[k] = k === 'wage' ? null : 0; return; }
      if (!inR(n, LIMITS[k][0], LIMITS[k][1])) errors.push(k); v[k] = n;
    });
    if (errors.length) return { valid: false, errors: errors };
    var labour = c(v.hours * v.rate), partsCharge = c(v.parts * (1 + v.partsMarkup / 100)), subletCharge = c(v.sublet * (1 + v.subletMarkup / 100));
    var supplies = c(labour * v.suppliesPct / 100), before = c(labour + partsCharge + subletCharge + supplies);
    if (v.discount > before) return { valid: false, errors: ['discount'] };
    if (before <= 0) return { valid: false, errors: ['job'] };
    var subtotal = c(before - v.discount), tax = c(subtotal * v.taxPct / 100), total = c(subtotal + tax);
    var partsProfit = c(partsCharge - v.parts), subletProfit = c(subletCharge - v.sublet), gp = c(subtotal - v.parts - v.sublet);
    var wages = v.wage === null ? null : c(v.hours * v.wage), afterWages = wages === null ? null : c(gp - wages);
    var lines = [
      { key: 'labour', name: 'Labour', cost: wages, charge: labour, profit: wages === null ? null : c(labour - wages) },
      { key: 'parts', name: 'Parts', cost: c(v.parts), charge: partsCharge, profit: partsProfit },
      { key: 'sublet', name: 'Sublet', cost: c(v.sublet), charge: subletCharge, profit: subletProfit },
      { key: 'supplies', name: 'Shop supplies', cost: null, charge: supplies, profit: supplies },
      { key: 'discount', name: 'Discount', cost: null, charge: -c(v.discount), profit: -c(v.discount) }];
    return { valid: true, errors: [], hours: v.hours, rate: v.rate, labour: labour, partsCost: c(v.parts), partsCharge: partsCharge, partsProfit: partsProfit,
      partsMargin: partsCharge > 0 ? r1(partsProfit / partsCharge * 100) : null, subletCost: c(v.sublet), subletCharge: subletCharge, subletProfit: subletProfit,
      supplies: supplies, discount: c(v.discount), subtotal: subtotal, taxPct: v.taxPct, tax: tax, total: total,
      grossProfit: gp, margin: subtotal > 0 ? r1(gp / subtotal * 100) : null, loss: gp < 0,
      effectiveRate: v.hours > 0 ? c((labour - v.discount) / v.hours) : null, gpPerHour: v.hours > 0 ? c(gp / v.hours) : null,
      wage: v.wage, wages: wages, afterWages: afterWages, afterWagesMargin: afterWages === null || subtotal <= 0 ? null : r1(afterWages / subtotal * 100),
      labourShare: subtotal > 0 ? r1((labour - v.discount) / subtotal * 100) : null, lines: lines };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AutoRepairCalc = api;
})(this);
