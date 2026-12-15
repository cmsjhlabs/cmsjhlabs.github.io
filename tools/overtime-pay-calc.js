(function (root) {
  // Overtime pay for one week (or any pay period): hours up to the overtime threshold are paid at the regular rate,
  // hours above it at the overtime multiple (1.5 by default), and, if a double-time threshold is set, hours above
  // that at the double-time multiple (2 by default). Thresholds are total hours in the period, so "first 2 overtime
  // hours at 1.5x, then 2x" on a 38-hour week is otAfter 38, dtAfter 40.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { rate: 24, hours: 52, otAfter: 40, otMult: 1.5, dtAfter: 50, dtMult: 2 };
  // input: { rate, hours, otAfter (blank = no overtime), otMult (default 1.5), dtAfter (blank = no double time), dtMult (default 2) }
  function calculate(input) {
    input = input || {};
    var rate = num(input.rate), hours = num(input.hours), otAfter = num(input.otAfter), dtAfter = num(input.dtAfter);
    var otMult = blank(input.otMult) ? 1.5 : num(input.otMult), dtMult = blank(input.dtMult) ? 2 : num(input.dtMult), errors = [];
    if (rate === null || !(rate >= 0)) errors.push('rate');
    if (hours === null || !(hours >= 0) || hours > 168) errors.push('hours');
    if (otAfter !== null && !(otAfter >= 0)) errors.push('otAfter');
    if (!(otMult >= 1)) errors.push('otMult');
    if (dtAfter !== null && (!(dtAfter >= 0) || (otAfter !== null && otAfter >= 0 && dtAfter < otAfter))) errors.push('dtAfter');
    if (dtAfter !== null && !(dtMult >= 1)) errors.push('dtMult');
    if (errors.length) return { valid: false, errors: errors };
    var regEnd = otAfter === null ? (dtAfter === null ? Infinity : dtAfter) : otAfter, dtStart = dtAfter === null ? Infinity : dtAfter;
    var regular = Math.min(hours, regEnd), dt = Math.max(0, hours - dtStart), ot = hours - regular - dt;
    var regularPay = regular * rate, otRate = rate * otMult, dtRate = rate * dtMult, otPay = ot * otRate, dtPay = dt * dtRate;
    var total = regularPay + otPay + dtPay;
    return { valid: true, errors: [], rate: rate, hours: hours, otAfter: otAfter, dtAfter: dtAfter, otMult: otMult, dtMult: dtMult,
      regularHours: regular, otHours: ot, dtHours: dt, otRate: otRate, dtRate: dtRate,
      regularPay: regularPay, otPay: otPay, dtPay: dtPay, extraPay: otPay + dtPay, total: total,
      straightTimePay: hours * rate, premium: total - hours * rate, effectiveRate: hours > 0 ? total / hours : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OvertimePayCalc = api;
})(this);
