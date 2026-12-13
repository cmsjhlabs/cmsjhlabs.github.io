(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // Example split only: users are expected to change it.
  var DEFAULTS = [
    ['Reception venue & catering', 40], ['Photography & videography', 12], ['Attire & accessories', 7], ['Hair & makeup', 2],
    ['Flowers & decor', 8], ['Music & entertainment', 6], ['Ceremony venue & officiant', 3], ['Rings', 3],
    ['Stationery & invitations', 2], ['Cake & desserts', 2], ['Transport', 2], ['Favours & gifts', 2],
    ['Planner / coordinator', 3], ['Contingency buffer', 8]
  ].map(function (c) { return { name: c[0], pct: c[1] }; });
  // o: {total, guests, categories: [{name, pct}]}
  function split(o) {
    var total = Math.max(0, num(o.total)), guests = Math.max(0, Math.floor(num(o.guests)));
    var rows = (o.categories || DEFAULTS).map(function (c, i) {
      var pct = num(c.pct), amount = total * pct / 100;
      return { name: c.name || 'Category ' + (i + 1), pct: pct, amount: amount, perGuest: guests > 0 ? amount / guests : null };
    });
    var sumPct = rows.reduce(function (a, r) { return a + r.pct; }, 0);
    sumPct = Math.round(sumPct * 1e6) / 1e6;
    return { valid: total > 0, rows: rows, sumPct: sumPct, balanced: Math.abs(sumPct - 100) < 0.005, allocated: total * sumPct / 100,
      unallocated: total - total * sumPct / 100, perGuest: guests > 0 ? total / guests : null, guests: guests,
      negative: rows.some(function (r) { return r.pct < 0; }) };
  }
  var api = { split: split, DEFAULTS: DEFAULTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WeddingBudgetCalc = api;
})(this);
