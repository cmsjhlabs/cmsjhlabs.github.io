(function (root) {
  // Film and video production budget top sheet (an estimate from the figures entered):
  //   crew labour (optional) = crew size x average day rate x crew days (crew days = shoot days when blank); it is added to production
  //   fringes = fringe/payroll % x the fringe base (crew labour, or above-the-line + crew labour)
  //   subtotal = above-the-line + production + crew labour + post-production + other + fringes
  //   contingency, insurance and production fee/overhead = subtotal x their %;  total before tax = subtotal + the three
  //   tax = total before tax x tax %;  grand total = total before tax + tax
  //   cost per shoot day and per finished minute use the total before tax
  //   contingency left = contingency - overrun so far;  contingency used % = overrun / contingency
  // Money is rounded to the cent at each step.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 10000 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { atl: 12000, production: 30000, post: 9000, other: 3000, shootDays: 5, crewSize: 8, crewRate: 400, crewDays: '',
    fringeBase: 'crew', fringePct: 20, contingencyPct: 10, insurancePct: 2, feePct: 10, taxPct: 10, runtime: 12, overrun: 4500 };
  // [min, max, value used when blank]
  var RULES = { atl: [0, 1e10, 0], production: [0, 1e10, 0], post: [0, 1e10, 0], other: [0, 1e10, 0], crewSize: [0, 10000, 0], crewRate: [0, 1e7, 0],
    fringePct: [0, 100, 0], contingencyPct: [0, 100, 0], insurancePct: [0, 100, 0], feePct: [0, 100, 0], taxPct: [0, 100, 0], overrun: [0, 1e10, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    var days = num(input.shootDays); if (days !== null && !(days > 0 && days <= 1000)) errors.push('shootDays');
    var crewDays = num(input.crewDays); if (crewDays !== null && !(crewDays >= 0 && crewDays <= 1000)) errors.push('crewDays');
    var base = blank(input.fringeBase) ? 'crew' : String(input.fringeBase); if (base !== 'crew' && base !== 'atlcrew') errors.push('fringeBase');
    var runtime = num(input.runtime); if (runtime !== null && !(runtime > 0 && runtime <= 100000)) errors.push('runtime');
    if (v.crewSize !== undefined && v.crewSize !== Math.floor(v.crewSize)) errors.push('crewSize');
    if (!errors.length && v.crewSize > 0 && v.crewRate > 0 && crewDays === null && days === null) errors.push('crewDays');
    if (errors.length) return { valid: false, errors: errors };
    var cd = crewDays === null ? (days === null ? 0 : days) : crewDays, crew = c(v.crewSize * v.crewRate * cd);
    var fringeOn = c(crew + (base === 'atlcrew' ? v.atl : 0)), fringes = c(fringeOn * v.fringePct / 100);
    var sections = [['Above-the-line', c(v.atl)], ['Production', c(v.production)], ['Crew labour', crew], ['Post-production', c(v.post)], ['Other', c(v.other)], ['Fringes', fringes]];
    var subtotal = c(sections.reduce(function (s, x) { return s + x[1]; }, 0));
    var contingency = c(subtotal * v.contingencyPct / 100), insurance = c(subtotal * v.insurancePct / 100), fee = c(subtotal * v.feePct / 100);
    var beforeTax = c(subtotal + contingency + insurance + fee), tax = c(beforeTax * v.taxPct / 100), grand = c(beforeTax + tax);
    var top = sections.concat([['Subtotal', subtotal], ['Contingency', contingency], ['Insurance', insurance], ['Production fee / overhead', fee], ['Total before tax', beforeTax], ['Tax', tax], ['Grand total', grand]])
      .map(function (x) { return { name: x[0], amount: x[1], pct: beforeTax > 0 ? p2(x[1] / beforeTax) : null }; });
    return { valid: true, errors: [], atl: c(v.atl), production: c(v.production), post: c(v.post), other: c(v.other), crewSize: v.crewSize, crewRate: v.crewRate, crewDays: cd, crew: crew,
      productionWithCrew: c(v.production + crew), fringeBase: base, fringeOn: fringeOn, fringes: fringes, subtotal: subtotal, contingency: contingency, insurance: insurance, fee: fee,
      beforeTax: beforeTax, tax: tax, grand: grand, shootDays: days, perDay: days ? c(beforeTax / days) : null, runtime: runtime, perMinute: runtime ? c(beforeTax / runtime) : null,
      overrun: c(v.overrun), contingencyLeft: c(contingency - v.overrun), contingencyUsedPct: contingency > 0 ? p2(v.overrun / contingency) : null, overBudget: v.overrun > contingency,
      top: top };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FilmCalc = api;
})(this);
