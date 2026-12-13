(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  var PERIODS = { weekly: 52, fortnightly: 26, semimonthly: 24, monthly: 12 };
  // 'YYYY-MM-DD' -> UTC day number (no time zones involved)
  function day(s) {
    var p = String(s || '').split('-'), y = +p[0], m = +p[1], d = +p[2];
    if (!(y > 0 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    return Date.UTC(y, m - 1, d) / 864e5;
  }
  function ymd(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  // whole calendar months from day a to day b (anniversary based; 31 Jan -> 28/29 Feb counts as one month)
  function fullMonths(a, b) {
    var A = new Date(a * 864e5), B = new Date(b * 864e5);
    var m = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth();
    var lastB = new Date(Date.UTC(B.getUTCFullYear(), B.getUTCMonth() + 1, 0)).getUTCDate();
    if (B.getUTCDate() < A.getUTCDate() && B.getUTCDate() < lastB) m--;
    return Math.max(0, m);
  }
  // complete accrual periods between accrual start (day a) and the END of day b
  function periodsBetween(a, b, freq) {
    var e = b + 1; // count through the end of day b
    if (e <= a) return 0;
    if (freq === 'weekly') return Math.floor((e - a) / 7);
    if (freq === 'fortnightly') return Math.floor((e - a) / 14);
    var m = fullMonths(a, e);
    if (freq === 'monthly') return m;
    // semi-monthly: two per whole month, plus one if 15+ days into the current month
    var A = new Date(a * 864e5), anchor = Date.UTC(A.getUTCFullYear(), A.getUTCMonth() + m, Math.min(A.getUTCDate(), new Date(Date.UTC(A.getUTCFullYear(), A.getUTCMonth() + m + 1, 0)).getUTCDate())) / 864e5;
    return m * 2 + (e - anchor >= 15 ? 1 : 0);
  }
  // o: {entitlement, frequency, yearStart, startDate (optional, if you joined mid-year), asOf, taken, carryOver, cap (optional, 0/blank = none)}
  function accrual(o) {
    var ent = num(o.entitlement), P = PERIODS[o.frequency], ys = day(o.yearStart), asOf = day(o.asOf);
    if (!(ent > 0) || !P || ys === null || asOf === null) return { valid: false };
    var Y = new Date(ys * 864e5), yearEnd = Date.UTC(Y.getUTCFullYear() + 1, Y.getUTCMonth(), Y.getUTCDate()) / 864e5 - 1;
    var sd = day(o.startDate), start = sd !== null && sd > ys ? sd : ys;
    var perPeriod = ent / P, cap = num(o.cap) > 0 ? num(o.cap) : null, carry = num(o.carryOver), taken = num(o.taken);
    var upTo = Math.min(asOf, yearEnd);
    var nNow = Math.min(P, periodsBetween(start, upTo, o.frequency)), nYear = Math.min(P, periodsBetween(start, yearEnd, o.frequency));
    var accrued = nNow * perPeriod, yearAccrued = nYear * perPeriod;
    var balance = carry + accrued - taken, projected = carry + yearAccrued - taken;
    var capped = cap !== null && balance > cap, projCapped = cap !== null && projected > cap;
    return { valid: true, perPeriod: perPeriod, periodsPerYear: P, periodsSoFar: nNow, periodsByYearEnd: nYear,
      accrued: accrued, yearAccrued: yearAccrued, balance: capped ? cap : balance, projected: projCapped ? cap : projected,
      capped: capped, projectedCapped: projCapped, negative: balance < 0, yearEnd: ymd(yearEnd), accrualStart: ymd(start),
      beforeStart: asOf < start, afterYearEnd: asOf > yearEnd };
  }
  var api = { accrual: accrual, periodsBetween: periodsBetween, day: day, PERIODS: PERIODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PtoAccrualCalc = api;
})(this);
