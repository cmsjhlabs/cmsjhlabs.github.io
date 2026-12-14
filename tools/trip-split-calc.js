(function (root) {
  // Trip expense split: net balance per person and the fewest-step greedy settle-up. All maths in whole cents.
  var MAX_PEOPLE = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/,/g, '').trim()); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100); }
  // Split c cents among k people: everyone gets floor(c / k); the leftover cents go one each to the first people in the split.
  function splitCents(c, k) { var base = Math.floor(c / k), rem = c - base * k, out = []; for (var i = 0; i < k; i++) out.push(base + (i < rem ? 1 : 0)); return out; }
  // Greedy settle-up: largest debtor pays largest creditor until everyone is square. Ties go to the earlier person.
  function settleUp(net) {
    var bal = net.slice(), out = [];
    for (var guard = 0; guard < 100; guard++) {
      var d = -1, c = -1;
      for (var i = 0; i < bal.length; i++) {
        if (bal[i] < 0 && (d < 0 || bal[i] < bal[d])) d = i;
        if (bal[i] > 0 && (c < 0 || bal[i] > bal[c])) c = i;
      }
      if (d < 0 || c < 0) break;
      var amt = Math.min(-bal[d], bal[c]);
      out.push({ from: d, to: c, cents: amt, amount: amt / 100 });
      bal[d] += amt; bal[c] -= amt;
    }
    return out;
  }
  // people: array of names (1-8; blank -> "Person N"). expenses: [{ payer: index, amount, among: [indices] (missing = everyone, empty = row error), label }]
  // Rows with a blank amount are skipped. Returns per-person paid, share and net (paid - share), plus transfers.
  function calculate(people, expenses) {
    people = (people || []).slice(0, MAX_PEOPLE + 1);
    var errors = [], n = people.length;
    if (n < 1 || n > MAX_PEOPLE) return { valid: false, errors: ['people'], rowErrors: [] };
    var names = people.map(function (p, i) { return blank(p) ? 'Person ' + (i + 1) : String(p).trim(); });
    var paid = names.map(function () { return 0; }), share = paid.slice(), rowErrors = [], used = 0;
    (expenses || []).forEach(function (e, row) {
      var a = num(e.amount);
      if (a === null) return;
      var among = (e.among == null ? names.map(function (_, i) { return i; }) : e.among).filter(function (i, k, arr) { return i >= 0 && i < n && arr.indexOf(i) === k; });
      var payer = Number(e.payer);
      if (!(a >= 0) || !(payer >= 0 && payer < n && Math.floor(payer) === payer) || !among.length) { rowErrors.push(row); return; }
      var c = cents(a), parts = splitCents(c, among.length);
      paid[payer] += c; among.forEach(function (i, k) { share[i] += parts[k]; }); used++;
    });
    if (rowErrors.length) errors.push('rows');
    if (errors.length) return { valid: false, errors: errors, rowErrors: rowErrors };
    var net = paid.map(function (p, i) { return p - share[i]; });
    var total = paid.reduce(function (s, x) { return s + x; }, 0);
    var transfers = settleUp(net).map(function (t) { t.fromName = names[t.from]; t.toName = names[t.to]; return t; });
    return { valid: true, errors: [], rowErrors: [], names: names, count: used, total: total / 100, totalCents: total,
      people: names.map(function (nm, i) { return { name: nm, paid: paid[i] / 100, share: share[i] / 100, net: net[i] / 100, netCents: net[i] }; }),
      transfers: transfers };
  }
  var api = { MAX_PEOPLE: MAX_PEOPLE, num: num, cents: cents, splitCents: splitCents, settleUp: settleUp, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TripSplit = api;
})(this);
