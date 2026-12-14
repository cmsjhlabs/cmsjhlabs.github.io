(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function parse(d) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(d || '')); return m ? { y: +m[1], m: +m[2] } : null; }
  // Whole calendar months from this month to the target month (day ignored); null if a date is missing.
  function monthsBetween(today, target) {
    var a = parse(today), b = parse(target);
    return a && b ? (b.y - a.y) * 12 + (b.m - a.m) : null;
  }
  // Deposits are made at the end of each month and interest compounds monthly at r = annual rate / 12.
  // Balance after n months: B = S(1+r)^n + D((1+r)^n - 1) / r   (with r = 0: B = S + D n).
  function balance(start, deposit, r, n) {
    if (r === 0) return start + deposit * n;
    var g = Math.pow(1 + r, n);
    return start * g + deposit * (g - 1) / r;
  }
  function base(o) {
    var r = Math.max(0, num(o.ratePct)) / 1200;
    return { goal: Math.max(0, num(o.goal)), start: Math.max(0, num(o.start)), r: r };
  }
  function summary(b, deposit, n) {
    var end = balance(b.start, deposit, b.r, n), deposits = deposit * n;
    return { months: n, deposit: deposit, finalBalance: end, totalDeposits: deposits, interest: end - b.start - deposits };
  }
  // Months to reach the goal: n = ln((G r + D) / (S r + D)) / ln(1 + r), rounded up (r = 0: n = (G - S) / D).
  // reachable: false when the balance never grows (no deposit and no interest on a positive balance).
  function monthsToGoal(o) {
    o = o || {};
    var b = base(o), d = Math.max(0, num(o.deposit));
    if (!(b.goal > 0)) return { valid: false, error: 'goal' };
    if (b.start >= b.goal) return Object.assign({ valid: true, reachable: true, exact: 0 }, summary(b, d, 0));
    var exact;
    if (b.r === 0) exact = d > 0 ? (b.goal - b.start) / d : null;
    else exact = (d > 0 || b.start > 0) ? Math.log((b.goal * b.r + d) / (b.start * b.r + d)) / Math.log(1 + b.r) : null;
    if (exact === null) return { valid: true, reachable: false };
    var n = Math.max(1, Math.ceil(exact - 1e-9));
    return Object.assign({ valid: true, reachable: true, exact: exact }, summary(b, d, n));
  }
  // Monthly deposit needed to reach the goal in n months: D = (G - S(1+r)^n) r / ((1+r)^n - 1)  (r = 0: (G - S) / n), never below 0.
  function depositForMonths(o) {
    o = o || {};
    var b = base(o), n = Math.floor(num(o.months));
    if (!(b.goal > 0)) return { valid: false, error: 'goal' };
    if (!(n >= 1)) return { valid: false, error: 'months' };
    var d = b.r === 0 ? (b.goal - b.start) / n : (b.goal - b.start * Math.pow(1 + b.r, n)) * b.r / (Math.pow(1 + b.r, n) - 1);
    return Object.assign({ valid: true }, summary(b, Math.max(0, d), n));
  }
  var api = { monthsBetween: monthsBetween, balance: balance, monthsToGoal: monthsToGoal, depositForMonths: depositForMonths };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SavingsGoalCalc = api;
})(this);
