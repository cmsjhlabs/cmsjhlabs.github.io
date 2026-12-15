(function (root) {
  // Depreciation schedule for one asset. Years are the asset's years of use: year 1 may be part of a year (months held in it),
  // in which case the schedule runs life + 1 rows and the last row is the rest of that final year.
  //   straight-line: (cost - salvage) / life per full year, x months / 12 in a part year
  //   declining balance: book value at the start of the year x rate (x months / 12 in a part year); rate blank = 2 / life
  //   (double declining balance). With "switch to straight-line" on, each year takes the larger of that and the straight-line
  //   charge on what is left: (book value - salvage) / remaining life x the year fraction, like Excel's VDB, so the asset
  //   reaches salvage by the end of its life. Depreciation never takes book value below salvage.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { cost: 10000, salvage: 1000, life: 5, method: 'sl', rate: '', months: 12, switchSL: true };
  function calculate(input) {
    input = input || {};
    var errors = [], cost = num(input.cost), salvage = num(input.salvage), life = num(input.life), rate = num(input.rate), months = num(input.months);
    var method = input.method === 'db' ? 'db' : 'sl', sw = !(input.switchSL === false || input.switchSL === 'false' || input.switchSL === 0);
    if (salvage === null) salvage = 0;
    if (months === null) months = 12;
    if (cost === null || !(cost > 0)) errors.push('cost');
    if (!(salvage >= 0) || (cost > 0 && salvage >= cost)) errors.push('salvage');
    if (life === null || !(life >= 1 && life <= 100) || Math.floor(life) !== life) errors.push('life');
    if (!(months >= 1 && months <= 12) || Math.floor(months) !== months) errors.push('months');
    if (method === 'db' && rate !== null && !(rate > 0 && rate <= 100)) errors.push('rate');
    if (errors.length) return { valid: false, errors: errors };
    var r = method === 'db' ? (rate === null ? 2 / life : rate / 100) : null, base = cost - salvage, sl = base / life;
    var n = months === 12 ? life : life + 1, bv = cost, acc = 0, elapsed = 0, rows = [], eps = 1e-9;
    for (var y = 1; y <= n; y++) {
      var fr = y === 1 ? months / 12 : (y === n && months < 12 ? 1 - months / 12 : 1), dep, left = bv - salvage, slPart = false;
      if (method === 'sl') dep = y === n ? left : sl * fr;
      else {
        var db = bv * r * fr, rem = life - elapsed, slc = rem > eps ? left * fr / rem : left;
        dep = db;
        if (sw && slc > db + eps) { dep = slc; slPart = true; }
      }
      if (dep > left) dep = left;
      if (dep < 0) dep = 0;
      bv -= dep; acc += dep; elapsed += fr;
      if (Math.abs(bv - salvage) < 1e-7) bv = salvage;
      rows.push({ year: y, fraction: fr, start: bv + dep, depreciation: dep, accumulated: acc, bookValue: bv, straightLine: slPart });
    }
    return { valid: true, errors: [], method: method, rate: r, switchSL: sw, cost: cost, salvage: salvage, life: life, months: months, depreciable: base,
      annualSL: sl, firstYear: rows[0].depreciation, rows: rows, totalDepreciation: acc, endBookValue: bv,
      switchYear: (rows.filter(function (x) { return x.straightLine; })[0] || {}).year || null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DepreciationCalc = api;
})(this);
