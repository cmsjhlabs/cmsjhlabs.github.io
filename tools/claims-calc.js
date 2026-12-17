(function (root) {
  // Construction progress claim and retention (an estimate from the figures entered, not legal or contract advice):
  //   revised contract sum = contract sum + approved variations
  //   value to date of each schedule-of-values line = line value x % complete to date
  //   gross value to date = sum of the line values to date + approved variations x variations % complete
  //   this claim (gross) = gross value to date - previous claims total (gross, before retention)
  //   retention cap = revised contract sum x cap %
  //   retention held to date = MIN(gross value to date x retention %, cap);  held before = MIN(previous claims x retention %, cap)
  //   retention this claim = held to date - held before;  net this claim = this claim - retention this claim
  //   tax = net this claim x tax %;  total due = net this claim + tax
  //   remaining to claim = revised contract sum - gross value to date
  //   retention at completion = MIN(revised contract sum x retention %, cap):
  //     released at practical completion = retention at completion x release %, the rest at the end of the defects period
  // Money is rounded to the cent at each step.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var MAX = 15;
  var DEFAULTS = { contractSum: 500000, variations: 20000, variationsPct: 50, previous: 180000, retentionPct: 10, capPct: 5, taxPct: 10, releasePct: 50,
    lines: [['Preliminaries and site setup', 40000, 100], ['Demolition and earthworks', 35000, 100], ['Footings and slab', 60000, 100], ['Frame', 75000, 80],
      ['Roof', 45000, 50], ['Windows and external doors', 30000, 40], ['Plumbing and electrical rough-in', 50000, 30], ['Cladding and external finishes', 40000, 0],
      ['Internal linings', 35000, 0], ['Joinery and fit-out', 50000, 0], ['Painting and finishes', 25000, 0], ['External works and landscaping', 15000, 0]]
      .map(function (x) { return { desc: x[0], value: x[1], pct: x[2] }; }) };
  // [min, max, value used when blank]
  var RULES = { variations: [-1e10, 1e10, 0], variationsPct: [0, 100, 100], previous: [0, 1e10, 0], retentionPct: [0, 100, 0], capPct: [0, 100, 100], taxPct: [0, 100, 0], releasePct: [0, 100, 50] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, lines = [];
    var cs = num(input.contractSum); if (!(cs > 0 && cs <= 1e10)) errors.push('contractSum');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    (input.lines || []).slice(0, MAX).forEach(function (l, i) {
      l = l || {}; var val = num(l.value), pct = num(l.pct), desc = blank(l.desc) ? '' : String(l.desc).trim();
      if (val === null && pct === null) return;
      if (val === null || !(val >= 0 && val <= 1e10) || pct !== null && !(pct >= 0 && pct <= 100)) { errors.push('line' + (i + 1)); return; }
      lines.push({ row: i + 1, desc: desc || 'Line ' + (i + 1), value: val, pct: pct === null ? 0 : pct, toDate: c(val * (pct === null ? 0 : pct) / 100) });
    });
    if (errors.length) return { valid: false, errors: errors };
    var revised = c(cs + v.variations);
    if (!(revised > 0)) return { valid: false, errors: ['variations'] };
    var linesTotal = c(lines.reduce(function (s, l) { return s + l.value; }, 0)), linesToDate = c(lines.reduce(function (s, l) { return s + l.toDate; }, 0));
    var varToDate = c(v.variations * v.variationsPct / 100), grossToDate = c(linesToDate + varToDate), thisGross = c(grossToDate - v.previous);
    var cap = c(revised * v.capPct / 100), heldToDate = Math.min(c(grossToDate * v.retentionPct / 100), cap), heldBefore = Math.min(c(v.previous * v.retentionPct / 100), cap);
    var retThis = c(heldToDate - heldBefore), net = c(thisGross - retThis), tax = c(net * v.taxPct / 100), atCompletion = Math.min(c(revised * v.retentionPct / 100), cap);
    var atPC = c(atCompletion * v.releasePct / 100);
    return { valid: true, errors: [], contractSum: cs, variations: v.variations, revised: revised, lines: lines, linesTotal: linesTotal, linesMismatch: c(linesTotal - cs),
      linesToDate: linesToDate, variationsToDate: varToDate, grossToDate: grossToDate, pctComplete: r2(grossToDate / revised * 100), previous: v.previous,
      thisGross: thisGross, negativeClaim: thisGross < 0, cap: cap, capReached: v.retentionPct > 0 && c(grossToDate * v.retentionPct / 100) >= cap,
      heldToDate: heldToDate, heldBefore: heldBefore, retentionThis: retThis, net: net, tax: tax, totalDue: c(net + tax),
      remaining: c(revised - grossToDate), overClaimed: grossToDate > revised, retentionAtCompletion: atCompletion, releasePC: atPC, releaseDefects: c(atCompletion - atPC),
      paidToDate: c(grossToDate - heldToDate) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ClaimsCalc = api;
})(this);
