(function (root) {
  // Estimated one-rep max (1RM) from a set of 1-12 reps. Estimates only.
  var KG_PER_LB = 0.45359237, MAX_REPS = 12;
  var STEP = { kg: 2.5, lb: 5 }; // smallest practical load jump (rounding of the % table)
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/,/g, '').trim()); return isFinite(n) ? n : NaN; }
  // The three formulas. A single rep is the 1RM itself, so every formula returns w when r = 1.
  function epley(w, r) { return r === 1 ? w : w * (1 + r / 30); }
  function brzycki(w, r) { return w * 36 / (37 - r); }
  function lombardi(w, r) { return w * Math.pow(r, 0.10); }
  function roundTo(x, step) { return Math.round(x / step) * step; }
  // Approximate reps possible at a % of 1RM (inverse Brzycki: r = 37 - 36 x pct / 100), at least 1.
  function repsAt(pct) { return Math.max(1, Math.round(37 - 36 * pct / 100)); }
  // o: { weight, reps, unit kg|lb }
  function estimate(o) {
    o = o || {};
    var errors = [], w = num(o.weight), r = num(o.reps), unit = o.unit === 'lb' ? 'lb' : 'kg';
    if (w === null || !(w > 0)) errors.push('weight');
    if (r === null || !(r >= 1 && r <= MAX_REPS && Math.floor(r) === r)) errors.push('reps');
    if (errors.length) return { valid: false, errors: errors };
    var e = epley(w, r), b = brzycki(w, r), l = lombardi(w, r), avg = (e + b + l) / 3, step = STEP[unit], table = [];
    for (var p = 100; p >= 50; p -= 5) table.push({ pct: p, load: avg * p / 100, rounded: roundTo(avg * p / 100, step), reps: repsAt(p) });
    var other = unit === 'kg' ? avg / KG_PER_LB : avg * KG_PER_LB;
    return { valid: true, errors: [], unit: unit, weight: w, reps: r, epley: e, brzycki: b, lombardi: l, average: avg,
      low: Math.min(e, b, l), high: Math.max(e, b, l), otherUnit: unit === 'kg' ? 'lb' : 'kg', averageOther: other, step: step, table: table };
  }
  var api = { KG_PER_LB: KG_PER_LB, MAX_REPS: MAX_REPS, STEP: STEP, num: num, epley: epley, brzycki: brzycki, lombardi: lombardi, roundTo: roundTo, repsAt: repsAt, estimate: estimate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OneRepMax = api;
})(this);
