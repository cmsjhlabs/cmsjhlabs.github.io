(function (root) {
  // Personal loan / IOU repayment schedule (record-keeping estimate):
  //   periods a year: weekly 52, fortnightly 26, monthly 12;  rate per repayment r = yearly % / 100 / periods a year
  //   repayment dates: start + 7 days x k (weekly), + 14 days x k (fortnightly), or the same day k months later (monthly, like EDATE)
  //   each repayment: interest = balance x r (simple interest on what is still owed, rounded to the cent);
  //   new balance = balance + interest - repayment; the last repayment is whatever is left (balance + interest)
  //   by target date: n = repayment dates on or before the target;  repayment = amount / n (no interest)
  //   or amount x r / (1 - (1 + r)^-n) with interest, rounded UP to the cent so the loan is cleared within n repayments
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var FREQ = { weekly: 52, fortnightly: 26, monthly: 12 }, MAX_REPAYMENTS = 1500, SHOW_ROWS = 120;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DEFAULTS = { role: 'lent', amount: 3000, start: '2027-01-15', ratePct: 5, frequency: 'monthly', mode: 'amount', repayment: 260, target: '2027-12-15' };
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim()); if (!m) return null;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function fmtDate(d) { if (typeof d === 'string') d = parseDate(d); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function dueDate(start, freq, k) {
    if (freq !== 'monthly') return new Date(start.getTime() + k * (freq === 'weekly' ? 7 : 14) * 86400000);
    var y = start.getUTCFullYear(), m = start.getUTCMonth() + k, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(start.getUTCDate(), last)));
  }
  function schedule(amount, r, pay, start, freq, limit) {
    var rows = [], bal = amount, interest = 0, k = 0;
    while (bal > 0.004 && k < limit) {
      k++; var i = c(bal * r), p = pay;
      if (c(bal + i) <= pay) { p = c(bal + i); bal = 0; } else bal = c(bal + i - pay);
      interest = c(interest + i);
      rows.push({ n: k, date: iso(dueDate(start, freq, k)), repayment: p, interest: i, principal: c(p - i), balance: bal });
    }
    return { rows: rows, done: bal <= 0.004, interest: interest };
  }
  function needed(amount, r, n, start, freq) {
    var pay = r > 0 ? amount * r / (1 - Math.pow(1 + r, -n)) : amount / n;
    pay = Math.ceil(c(pay * 100) - 1e-6) / 100;
    for (var tries = 0; tries < 100; tries++) { if (schedule(amount, r, pay, start, freq, n).done) return pay; pay = c(pay + 0.01); }
    return pay;
  }
  function calculate(input) {
    input = input || {}; var errors = [];
    var role = input.role === 'borrowed' ? 'borrowed' : 'lent', freq = FREQ[input.frequency] ? input.frequency : 'monthly', mode = input.mode === 'date' ? 'date' : 'amount';
    var amount = num(input.amount); if (!(amount > 0 && amount <= 1e9)) errors.push('amount');
    var start = parseDate(input.start); if (!start) errors.push('start');
    var rate = num(input.ratePct); if (rate === null) rate = 0; if (!(rate >= 0 && rate <= 100)) errors.push('ratePct');
    var pay = num(input.repayment), target = blank(input.target) ? null : parseDate(input.target);
    if (mode === 'amount' && !(pay > 0 && pay <= 1e9)) errors.push('repayment');
    if (!blank(input.target) && !target) errors.push('target');
    else if (mode === 'date' && !target) errors.push('target');
    if (errors.length) return { valid: false, errors: errors };
    var r = rate / 100 / FREQ[freq], n = null;
    if (target) { n = 0; while (n <= MAX_REPAYMENTS && dueDate(start, freq, n + 1) <= target) n++;
      if (n < 1 || n > MAX_REPAYMENTS) return { valid: false, errors: ['target'] }; }
    var need = n ? needed(amount, r, n, start, freq) : null;
    if (mode === 'date') pay = need;
    if (!(pay > c(amount * r))) return { valid: false, errors: ['repayment'], minRepayment: c(c(amount * r) + 0.01) };
    var s = schedule(amount, r, pay, start, freq, MAX_REPAYMENTS);
    if (!s.done) return { valid: false, errors: ['repayment'], tooLong: true };
    var last = s.rows[s.rows.length - 1];
    return { valid: true, errors: [], role: role, frequency: freq, mode: mode, periodsPerYear: FREQ[freq], ratePerRepayment: r, amount: c(amount), ratePct: rate,
      repayment: pay, count: s.rows.length, firstDate: s.rows[0].date, payoffDate: last.date, lastRepayment: last.repayment,
      totalInterest: s.interest, totalRepaid: c(amount + s.interest), firstInterest: s.rows[0].interest,
      target: target ? iso(target) : null, targetCount: n, needed: need, onTime: target ? last.date <= iso(target) : null,
      rows: s.rows.slice(0, SHOW_ROWS), truncated: s.rows.length > SHOW_ROWS };
  }
  var api = { DEFAULTS: DEFAULTS, FREQ: FREQ, MAX_REPAYMENTS: MAX_REPAYMENTS, SHOW_ROWS: SHOW_ROWS, num: num, parseDate: parseDate, fmtDate: fmtDate, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IouCalc = api;
})(this);
