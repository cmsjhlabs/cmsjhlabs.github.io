(function (root) {
  // Event ticket sales and break-even (up to 8 ticket types):
  //   paid on sale = allocation - comps;  sold includes the early-bird tickets
  //   gross = early-bird count x early-bird price + (sold - early-bird count) x price
  //   net = gross x (1 - booking/card fee %);  sell-through = sold / (allocation - comps)
  //   profit now = total net - fixed costs;  average net price = total net / paid tickets sold
  //   break-even paid tickets = fixed costs / average net price, rounded up (still needed = break-even - sold, not below 0)
  //   if all allocation sells: each unsold paid ticket adds price x (1 - fee %) at the full price
  //   capacity left = venue capacity - tickets sold - comps
  // When nothing is sold yet, the average net price uses the full prices of the paid allocation.
  // Money is rounded to the cent at each step.
  var MAX = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function whole(x) { return Math.floor(x) === x; }
  var DEFAULTS = { fee: 4, fixed: 11000, capacity: 400, types: [
    { name: 'General admission', price: 45, allocation: 250, sold: 150, comps: 0, ebPrice: 35, ebCount: 60 },
    { name: 'VIP', price: 95, allocation: 50, sold: 22, comps: 4, ebPrice: 80, ebCount: 10 },
    { name: 'Student', price: 25, allocation: 60, sold: 31, comps: 0, ebPrice: '', ebCount: '' }] };
  var RULES = { fee: [0, 99, 0], fixed: [0, 1e9, 0], capacity: [0, 1e7, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, rows = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) x = r[2];
      if (!(x >= r[0] && x <= r[1]) || (k === 'capacity' && !whole(x))) errors.push(k); else v[k] = x;
    });
    (input.types || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim(), p = num(a.price), al = num(a.allocation), s = num(a.sold), cm = num(a.comps), ep = num(a.ebPrice), ec = num(a.ebCount);
      if (!name && p === null && al === null && s === null && cm === null && ep === null && ec === null) return;
      if (p === null) p = 0; if (s === null) s = 0; if (cm === null) cm = 0; if (ec === null) ec = 0; if (ep === null) ep = p;
      if (!(p >= 0 && p <= 1e6) || !(al >= 0 && al <= 1e7 && whole(al)) || !(s >= 0 && whole(s)) || !(cm >= 0 && whole(cm)) || !(ep >= 0 && ep <= 1e6) || !(ec >= 0 && whole(ec)) || ec > s || s + cm > al) { errors.push('type' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Ticket type ' + (i + 1), price: c(p), allocation: al, sold: s, comps: cm, ebPrice: c(ep), ebCount: ec });
    });
    if (!errors.length && !rows.length) errors.push('types');
    if (errors.length) return { valid: false, errors: errors };
    var k = 1 - v.fee / 100, T = { allocation: 0, sold: 0, comps: 0, paid: 0, left: 0, gross: 0, net: 0, fullNet: 0, fullAllocNet: 0 };
    var list = rows.map(function (r) {
      var paid = r.allocation - r.comps, left = paid - r.sold, gross = c(r.ebCount * r.ebPrice + (r.sold - r.ebCount) * r.price), net = c(gross * k);
      var addNet = c(left * r.price * k), fullNet = c(net + addNet);
      T.allocation += r.allocation; T.sold += r.sold; T.comps += r.comps; T.paid += paid; T.left += left;
      T.gross = c(T.gross + gross); T.net = c(T.net + net); T.fullNet = c(T.fullNet + fullNet); T.fullAllocNet = c(T.fullAllocNet + c(paid * r.price * k));
      return { row: r.row, name: r.name, price: r.price, ebPrice: r.ebPrice, ebCount: r.ebCount, allocation: r.allocation, sold: r.sold, comps: r.comps, paid: paid, left: left,
        gross: gross, fees: c(gross - net), net: net, sellThrough: paid > 0 ? Math.round(r.sold / paid * 1000) / 10 : null, fullNet: fullNet };
    });
    var avg = T.sold > 0 ? T.net / T.sold : T.paid > 0 ? T.fullAllocNet / T.paid : 0;
    var be = v.fixed === 0 ? 0 : avg > 0 ? Math.ceil(v.fixed / avg - 1e-9) : null;
    return { valid: true, errors: [], types: list, count: list.length, fee: v.fee, fixed: c(v.fixed), capacity: v.capacity,
      allocation: T.allocation, sold: T.sold, comps: T.comps, attendees: T.sold + T.comps, paidOnSale: T.paid, left: T.left,
      gross: T.gross, fees: c(T.gross - T.net), net: T.net, sellThrough: T.paid > 0 ? Math.round(T.sold / T.paid * 1000) / 10 : null,
      capacityLeft: v.capacity - T.sold - T.comps, overCapacity: v.capacity > 0 && T.allocation > v.capacity, overBy: Math.max(T.allocation - v.capacity, 0),
      profitNow: c(T.net - v.fixed), averageNet: c(avg), averageFromAllocation: T.sold === 0, breakEven: be,
      stillNeeded: be === null ? null : Math.max(be - T.sold, 0), reachable: be !== null && be <= T.paid,
      fullNet: T.fullNet, profitIfSoldOut: c(T.fullNet - v.fixed) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EventTicketCalc = api;
})(this);
