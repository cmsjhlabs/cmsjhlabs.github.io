(function (root) {
  // Copywriting rate converter (an estimate).
  //   pages = words delivered / words per page
  //   hours = writing + research + revision hours per round x revision rounds used
  //   extra rounds = max(0, rounds used - rounds included); extra round fees = extra rounds x extra round fee
  //   fee by basis: per word = words x word rate + extra round fees; per page = pages x page rate + extra round fees;
  //     per hour = hours x hourly rate (revisions are billed in the hours, so no extra round fee); flat = flat fee + extra round fees
  //   for each basis: per word = fee / words, per page = fee / pages, effective hourly rate = fee / hours
  //   flat fee needed = target hourly rate x hours - extra round fees (never below 0); word rate needed = flat fee needed / words;
  //   page rate needed = flat fee needed / pages
  // Money is rounded to the cent; per-word rates to 3 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function w3(x) { return x == null ? null : Math.round(x * 1000 + (x >= 0 ? 1e-7 : -1e-7)) / 1000; }
  function h(x) { return Math.round(x * 100) / 100; }
  var BASES = { word: 'Per word', page: 'Per page', hour: 'Per hour', flat: 'Flat fee' };
  var DEFAULTS = { basis: 'flat', wordRate: 0.2, pageRate: 110, hourlyRate: 60, flatFee: 450, words: 2000, wordsPerPage: 500,
    writingHours: 5, researchHours: 2, revisionHours: 1, roundsIncluded: 2, roundsUsed: 3, extraRoundFee: 40, targetRate: 75 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 1e4; }, rounds = function (x) { return x >= 0 && x <= 100; };
    v.basis = BASES[input.basis] ? input.basis : 'flat';
    get('wordRate', money); get('pageRate', money); get('hourlyRate', money); get('flatFee', money);
    get('words', function (x) { return x > 0 && x <= 1e7; }, true); get('wordsPerPage', function (x) { return x > 0 && x <= 1e5; }, true);
    get('writingHours', hrs); get('researchHours', hrs); get('revisionHours', hrs); get('roundsIncluded', rounds); get('roundsUsed', rounds);
    get('extraRoundFee', money); get('targetRate', money);
    if (['writingHours', 'researchHours', 'revisionHours', 'roundsUsed'].every(function (k) { return errors.indexOf(k) < 0; }) &&
      v.writingHours + v.researchHours + v.revisionHours * v.roundsUsed <= 0) errors.push('writingHours');
    if (errors.length) return { valid: false, errors: errors };
    var pages = v.words / v.wordsPerPage, revH = v.revisionHours * v.roundsUsed, hours = v.writingHours + v.researchHours + revH;
    var extra = Math.max(0, v.roundsUsed - v.roundsIncluded), extraFees = extra * v.extraRoundFee;
    var fees = { word: v.words * v.wordRate + extraFees, page: pages * v.pageRate + extraFees, hour: hours * v.hourlyRate, flat: v.flatFee + extraFees };
    var rows = ['word', 'page', 'hour', 'flat'].map(function (k) {
      return { basis: k, name: BASES[k], fee: c(fees[k]), perWord: w3(fees[k] / v.words), perPage: c(fees[k] / pages), perHour: c(fees[k] / hours) }; });
    var pick = rows.filter(function (r) { return r.basis === v.basis; })[0], need = Math.max(0, v.targetRate * hours - extraFees);
    var best = rows.reduce(function (a, b) { return b.perHour > a.perHour ? b : a; });
    return { valid: true, errors: [], inputs: v, pages: h(pages), revisionHoursTotal: h(revH), hours: h(hours), extraRounds: extra, extraFees: c(extraFees),
      rows: rows, total: pick.fee, perWord: pick.perWord, perPage: pick.perPage, perHour: pick.perHour, basisName: pick.name,
      flatNeeded: c(need), wordRateNeeded: w3(need / v.words), pageRateNeeded: c(need / pages), bestBasis: best.basis, bestName: best.name,
      belowTarget: pick.perHour < v.targetRate };
  }
  var api = { DEFAULTS: DEFAULTS, BASES: BASES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CopywritingRateCalc = api;
})(this);
