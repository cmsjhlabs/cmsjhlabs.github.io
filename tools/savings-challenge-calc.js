(function (root) {
  // 52-week savings challenge: classic (week n x base), reverse, fixed, or a custom target spread like the classic
  // pattern with week 52 adjusted so the total equals the target exactly. Amounts are worked in whole cents.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  var TYPES = ['classic', 'reverse', 'fixed', 'custom'], WEEKS = 52, TRI = WEEKS * (WEEKS + 1) / 2; // 1378
  function parseDate(s) {
    if (blank(s)) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  // input: { type, base, target (custom only), roundTo (0/blank, 1, 5, 10), start (YYYY-MM-DD, optional) }
  function calculate(input) {
    input = input || {};
    var type = TYPES.indexOf(input.type) >= 0 ? input.type : 'classic';
    var base = num(input.base), target = num(input.target), roundTo = num(input.roundTo), start = parseDate(input.start), errors = [];
    if (type !== 'custom' && base !== null && !(base >= 0)) errors.push('base');
    if (type === 'custom' && target !== null && !(target >= 0)) errors.push('target');
    if (roundTo !== null && [0, 1, 5, 10].indexOf(roundTo) < 0) errors.push('roundTo');
    if (start !== null && isNaN(start)) errors.push('start');
    if (errors.length) return { valid: false, errors: errors };
    var step = roundTo ? roundTo * 100 : 1, amount = type === 'custom' ? target : base, rows = [], cents = [];
    if (amount === null) return { valid: true, errors: [], type: type, roundTo: roundTo || 0, rows: [], total: null, average: null };
    var bc = Math.round(amount * 100), n;
    if (type === 'custom') {
      var sum = 0;
      for (n = 1; n < WEEKS; n++) { var c = Math.round(n * bc / TRI / step) * step; cents.push(c); sum += c; }
      if (bc - sum < 0) return { valid: false, errors: ['tooSmall'] };
      cents.push(bc - sum);
    } else {
      for (n = 1; n <= WEEKS; n++) {
        var raw = type === 'classic' ? n * bc : type === 'reverse' ? (WEEKS + 1 - n) * bc : bc;
        cents.push(Math.ceil(raw / step) * step);
      }
    }
    var run = 0;
    cents.forEach(function (c, i) { run += c; rows.push({ week: i + 1, date: start === null ? null : iso(start + i * 7 * 864e5), deposit: c / 100, total: run / 100 }); });
    return { valid: true, errors: [], type: type, roundTo: roundTo || 0, rows: rows, total: run / 100, average: run / 100 / WEEKS,
      halfway: rows[25].total, endDate: rows[51].date };
  }
  var api = { num: num, calculate: calculate, TRI: TRI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SavingsChallenge = api;
})(this);
