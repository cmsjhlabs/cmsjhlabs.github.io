(function (root) {
  function val(v) { if (v === null || v === undefined || String(v).trim() === '') return null; var n = parseFloat(v); return isFinite(n) ? n : null; }
  // A category's score in %: points earned / points possible x 100 when points possible > 0, otherwise the score % field.
  // Returns null when the category has no score yet (it is then left out of the average).
  function scorePct(c) {
    var e = val(c.earned), p = val(c.possible);
    if (p !== null && p > 0 && e !== null) return e / p * 100;
    return val(c.score);
  }
  // cats: [{name, weight, score, earned, possible}]
  // Weighted average = sum(weight x score) / sum(weight) over graded categories with weight > 0,
  // so weights that do not add up to 100 are normalised. totalWeight (all categories) is reported for the warning.
  function weighted(cats) {
    var rows = [], sw = 0, sws = 0, total = 0, ungraded = [];
    (cats || []).forEach(function (c, i) {
      var name = c.name || 'Category ' + (i + 1), w = val(c.weight), s = scorePct(c);
      w = w === null ? 0 : w; total += w;
      if (s === null) { ungraded.push(name); rows.push({ name: name, weight: w, score: null, contribution: null }); return; }
      if (w > 0) { sw += w; sws += w * s; }
      rows.push({ name: name, weight: w, score: s, contribution: null });
    });
    rows.forEach(function (r) { if (r.score !== null && r.weight > 0 && sw > 0) r.contribution = r.weight * r.score / sw; else if (r.score !== null) r.contribution = 0; });
    return { average: sw > 0 ? sws / sw : null, gradedWeight: sw, weightedSum: sws, totalWeight: total,
      sumsTo100: Math.abs(total - 100) < 1e-6, ungraded: ungraded, rows: rows,
      negative: rows.some(function (r) { return r.weight < 0; }) };
  }
  // Score needed on the final (weight finalWeight %) to finish on target %:
  // overall = (sum(w x s) + finalWeight x x) / (gradedWeight + finalWeight)  =>  x = (target x (Wg + Wf) - sum(w x s)) / Wf
  function neededOnFinal(cats, finalWeight, target) {
    var r = weighted(cats), wf = val(finalWeight), t = val(target);
    if (wf === null || !(wf > 0) || t === null) return { valid: false };
    var W = r.gradedWeight + wf, needed = (t * W - r.weightedSum) / wf;
    return { valid: true, needed: needed, achievable: needed <= 100 + 1e-9, secured: needed <= 0,
      ifZero: r.weightedSum / W, ifHundred: (r.weightedSum + wf * 100) / W, totalWeight: r.totalWeight + wf, current: r.average };
  }
  var api = { scorePct: scorePct, weighted: weighted, neededOnFinal: neededOnFinal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WeightedGradeCalc = api;
})(this);
