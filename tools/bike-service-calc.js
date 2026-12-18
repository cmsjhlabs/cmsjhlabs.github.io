(function (root) {
  // Bike shop service pricing and mechanic efficiency (an estimate from the figures entered).
  //   up to 4 service packages, each with a labour price (blank = standard minutes x labour rate), standard minutes,
  //   actual minutes per job (blank = standard), jobs per week and parts cost per job
  //   labour revenue = sum of jobs x price;  parts sales = parts cost x (1 + markup %);  parts margin = parts sales - parts cost
  //   revenue per job = (labour revenue + parts sales) / jobs
  //   standard hours = sum of jobs x standard minutes / 60;  actual hours = sum of jobs x actual minutes / 60
  //   efficiency = standard / actual;  utilisation = actual hours / paid hours;  productivity = standard hours / paid hours
  //   mechanic cost = paid hours x cost per hour;  labour margin = (labour revenue - mechanic cost) / labour revenue
  //   weekly gross profit = labour revenue + parts margin - mechanic cost
  //   monthly profit = weekly gross profit x 52 / 12 - rent and fixed costs per month
  //   break-even jobs per week = (fixed costs per week + mechanic cost) / (labour revenue + parts margin per job), at the same mix
  //   prices for a target labour margin = each price x (mechanic cost / (1 - target %)) / labour revenue
  // Money is rounded to the cent.
  var MAX_PACKAGES = 4, WEEKS_PER_MONTH = 52 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = {
    packages: [{ name: 'Basic service', price: 80, std: 45, actual: 50, jobs: 12, parts: 10 },
      { name: 'Full service', price: 160, std: 90, actual: 100, jobs: 6, parts: 30 },
      { name: 'Puncture repair', price: 20, std: 15, actual: 15, jobs: 15, parts: 6 },
      { name: 'Brake bleed', price: '', std: 40, actual: 50, jobs: 4, parts: 15 }],
    labourRate: 90, partsMarkupPct: 40, mechCost: 32, paidHours: 38, fixedMonthly: 3000, targetMarginPct: 60 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; };
    get('labourRate', money); get('partsMarkupPct', function (x) { return x >= 0 && x <= 1000; });
    get('mechCost', money); get('paidHours', function (x) { return x > 0 && x <= 2000; }, true);
    get('fixedMonthly', money); get('targetMarginPct', function (x) { return x >= 0 && x < 100; });
    var pk = [];
    (input.packages || []).slice(0, MAX_PACKAGES).forEach(function (s, i) {
      s = s || {}; var nm = String(s.name == null ? '' : s.name).trim(), f = {}, any = false, bad = false;
      ['price', 'std', 'actual', 'jobs', 'parts'].forEach(function (k) { f[k] = num(s[k]); if (f[k] !== null) any = true; });
      if (!any) { if (nm) errors.push('package' + (i + 1)); return; }
      if (f.std === null || !(f.std > 0 && f.std <= 10000)) bad = true;
      if (f.jobs === null || !(f.jobs >= 0 && f.jobs <= 1e5)) bad = true;
      if (f.actual === null) f.actual = f.std; else if (!(f.actual > 0 && f.actual <= 10000)) bad = true;
      if (f.parts === null) f.parts = 0; else if (!(f.parts >= 0 && f.parts <= 1e6)) bad = true;
      if (f.price !== null && !(f.price >= 0 && f.price <= 1e6)) bad = true;
      if (bad) { errors.push('package' + (i + 1)); return; }
      pk.push({ name: nm || 'Package ' + (i + 1), priceAtRate: f.price === null, price: f.price, std: f.std, actual: f.actual, jobs: f.jobs, parts: f.parts });
    });
    if (!errors.length) {
      var anyJobs = pk.some(function (p) { return p.jobs > 0; });
      if (!anyJobs) errors.push('packages');
    }
    if (errors.length) return { valid: false, errors: errors };
    var jobs = 0, labour = 0, partsCost = 0, stdMin = 0, actMin = 0;
    pk.forEach(function (p) {
      if (p.priceAtRate) p.price = c(p.std / 60 * v.labourRate);
      jobs += p.jobs; labour += p.jobs * p.price; partsCost += p.jobs * p.parts; stdMin += p.jobs * p.std; actMin += p.jobs * p.actual;
    });
    var partsSales = partsCost * (1 + v.partsMarkupPct / 100), partsMargin = partsSales - partsCost;
    var stdH = stdMin / 60, actH = actMin / 60, mech = v.paidHours * v.mechCost;
    var gross = labour + partsMargin - mech, fixedWeek = v.fixedMonthly / WEEKS_PER_MONTH, monthly = gross * WEEKS_PER_MONTH - v.fixedMonthly;
    var contrib = (labour + partsMargin) / jobs, be = contrib > 0 ? (fixedWeek + mech) / contrib : null;
    var factor = labour > 0 ? mech / (1 - v.targetMarginPct / 100) / labour : null;
    var rows = pk.map(function (p) {
      var sales = p.parts * (1 + v.partsMarkupPct / 100);
      return { name: p.name, priceAtRate: p.priceAtRate, price: c(p.price), std: p.std, actual: p.actual, jobs: p.jobs, parts: c(p.parts),
        partsSales: c(sales), revenuePerJob: c(p.price + sales), labour: c(p.jobs * p.price),
        ratePerStdHour: c(p.price / (p.std / 60)), ratePerActualHour: c(p.price / (p.actual / 60)), efficiencyPct: c(p.std / p.actual * 100),
        targetPrice: factor === null ? null : c(p.price * factor) };
    });
    return { valid: true, errors: [], inputs: v, rows: rows, jobs: c(jobs), labourRevenue: c(labour), partsCost: c(partsCost), partsSales: c(partsSales),
      partsMargin: c(partsMargin), partsMarginPct: partsSales > 0 ? c(partsMargin / partsSales * 100) : null, revenue: c(labour + partsSales),
      revenuePerJob: jobs > 0 ? c((labour + partsSales) / jobs) : null, stdHours: c(stdH), actualHours: c(actH),
      efficiencyPct: actH > 0 ? c(stdH / actH * 100) : null, utilisationPct: c(actH / v.paidHours * 100), productivityPct: c(stdH / v.paidHours * 100),
      overbooked: actH > v.paidHours + 1e-9, mechanicCost: c(mech), labourMarginPct: labour > 0 ? c((labour - mech) / labour * 100) : null,
      labourPerSoldHour: stdH > 0 ? c(labour / stdH) : null, labourPerPaidHour: c(labour / v.paidHours),
      weeklyGross: c(gross), fixedWeekly: c(fixedWeek), monthlyGross: c(gross * WEEKS_PER_MONTH), monthlyProfit: c(monthly), isLoss: monthly < -0.005,
      contributionPerJob: c(contrib), breakEvenJobs: be === null ? null : c(be), breakEvenJobsWhole: be === null ? null : Math.ceil(be - 1e-9),
      targetFactor: factor, targetLabourRevenue: factor === null ? null : c(labour * factor) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_PACKAGES: MAX_PACKAGES, WEEKS_PER_MONTH: WEEKS_PER_MONTH, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BikeServiceCalc = api;
})(this);
