(function (root) {
  // Translation rate and CAT match discount calculator (an estimate of one job's value):
  //   weighted words = sum over match bands of words x % of the full rate paid for that band
  //   job value = max(weighted words x full rate per word, minimum fee);  full-rate value = all words x full rate
  //   discount given = full-rate value - job value;  value in home currency = job value x conversion rate
  //   effective rate per word = job value / all words;  per hour = job value / hours (and both again in the home currency)
  var BANDS = [
    { key: 'rep', label: '100% matches and repetitions' },
    { key: 'high', label: '95-99% fuzzy matches' },
    { key: 'mid', label: '75-94% fuzzy matches' },
    { key: 'none', label: 'No match (new words)' }];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function r4(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10000) / 10000; }
  var DEFAULTS = { wRep: 800, wHigh: 400, wMid: 600, wNone: 2200, pRep: 30, pHigh: 60, pMid: 80, pNone: 100, rate: 0.10, minFee: 40, fx: 1.10, hours: 6 };
  // [min, max, value when blank, whole number]
  var RULES = { wRep: [0, 1e7, 0, true], wHigh: [0, 1e7, 0, true], wMid: [0, 1e7, 0, true], wNone: [0, 1e7, 0, true],
    pRep: [0, 100, 0], pHigh: [0, 100, 0], pMid: [0, 100, 0], pNone: [0, 100, 100], rate: [0, 1e3, null], minFee: [0, 1e7, 0], fx: [0, 1e6, 1], hours: [0, 1e4, null] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    if (errors.indexOf('rate') < 0 && !(v.rate > 0)) errors.push('rate');
    if (errors.indexOf('fx') < 0 && !(v.fx > 0)) errors.push('fx');
    if (errors.indexOf('hours') < 0 && v.hours === 0) errors.push('hours');
    if (errors.length) return { valid: false, errors: errors };
    var keys = ['Rep', 'High', 'Mid', 'None'], words = 0, weighted = 0;
    var bands = BANDS.map(function (b, i) {
      var w = v['w' + keys[i]], p = v['p' + keys[i]], ww = w * p / 100;
      words += w; weighted += ww;
      return { key: b.key, label: b.label, words: w, pct: p, weighted: r1(ww), value: r2(ww * v.rate), full: r2(w * v.rate), discount: r2(w * v.rate - ww * v.rate) };
    });
    if (!(words > 0)) return { valid: false, errors: ['words'] };
    var calcValue = r2(weighted * v.rate), minApplied = v.minFee > calcValue, value = minApplied ? r2(v.minFee) : calcValue;
    var full = r2(words * v.rate), discount = r2(full - value), home = r2(value * v.fx);
    bands.forEach(function (b) { b.share = r1(b.words / words * 100); });
    return { valid: true, errors: [], bands: bands, words: words, weighted: r1(weighted), weightedPct: r1(weighted / words * 100), rate: v.rate,
      calcValue: calcValue, minFee: r2(v.minFee), minApplied: minApplied, value: value, full: full, discount: discount,
      discountPct: full > 0 ? r1(discount / full * 100) : 0, fx: v.fx, home: home, perWord: r4(value / words), perWordHome: r4(value * v.fx / words),
      hours: v.hours, perHour: v.hours ? r2(value / v.hours) : null, perHourHome: v.hours ? r2(value * v.fx / v.hours) : null,
      wordsPerHour: v.hours ? Math.round(words / v.hours) : null };
  }
  var api = { DEFAULTS: DEFAULTS, BANDS: BANDS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TranslationCalc = api;
})(this);
