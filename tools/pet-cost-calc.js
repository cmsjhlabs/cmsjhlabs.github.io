(function (root) {
  // Yearly and lifetime cost of a pet from your own figures. Each running cost has an amount and how often you pay it
  // (weekly, fortnightly, monthly, quarterly or yearly); it is converted to a yearly amount, then
  //   per month = yearly / 12, first year = one-off setup + yearly, lifetime = setup + yearly x expected years.
  // An optional yearly price rise grows the running costs each year after the first (year k costs yearly x (1 + rise)^(k-1)).
  var FREQ = { weekly: 52, fortnightly: 26, monthly: 12, quarterly: 4, yearly: 1 };
  var ITEMS = ['food', 'vet', 'insurance', 'grooming', 'boarding', 'toys', 'other'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  // Example inputs only (the page labels them as examples to replace with your own figures).
  var DEFAULTS = { food: 25, foodFreq: 'weekly', vet: 400, vetFreq: 'yearly', insurance: 45, insuranceFreq: 'monthly', grooming: 80, groomingFreq: 'quarterly',
    boarding: 600, boardingFreq: 'yearly', toys: 15, toysFreq: 'monthly', other: 0, otherFreq: 'yearly', setup: 800, years: 12, risePct: 0 };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], yearly = 0;
    ITEMS.forEach(function (k) {
      var a = num(input[k]), f = input[k + 'Freq'] || 'yearly';
      if (a === null) a = 0;
      if (!(a >= 0)) { errors.push(k); return; }
      if (!FREQ[f]) { errors.push(k + 'Freq'); return; }
      var y = a * FREQ[f]; yearly += y; rows.push({ key: k, amount: a, freq: f, yearly: y, monthly: y / 12 });
    });
    var setup = num(input.setup), years = num(input.years), rise = num(input.risePct);
    if (setup === null) setup = 0; if (rise === null) rise = 0;
    if (!(setup >= 0)) errors.push('setup');
    if (years === null || !(years > 0) || years > 40) errors.push('years');
    if (!(rise >= 0) || rise > 50) errors.push('risePct');
    if (errors.length) return { valid: false, errors: errors };
    // running cost over the lifetime: whole years at the growing rate, plus any part year at the next year's rate
    var running = 0, g = 1 + rise / 100, whole = Math.floor(years), frac = years - whole;
    for (var k = 0; k < whole; k++) running += yearly * Math.pow(g, k);
    running += frac * yearly * Math.pow(g, whole);
    rows.forEach(function (r) { r.share = yearly > 0 ? r.yearly / yearly * 100 : 0; });
    var biggest = rows.reduce(function (b, r) { return !b || r.yearly > b.yearly ? r : b; }, null);
    return { valid: true, errors: [], rows: rows, yearly: yearly, monthly: yearly / 12, weekly: yearly / 52, setup: setup, years: years, risePct: rise,
      firstYear: setup + yearly, running: running, lifetime: setup + running, lifetimePerMonth: (setup + running) / (years * 12),
      biggest: biggest && biggest.yearly > 0 ? biggest : null };
  }
  var api = { DEFAULTS: DEFAULTS, FREQ: FREQ, ITEMS: ITEMS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetCostCalc = api;
})(this);
