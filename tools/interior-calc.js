(function (root) {
  // Interior design budget and markup calculator (an estimate for planning):
  //   trade cost = quantity x unit cost;  markup % = the item's override, or the default markup %
  //   client price = trade cost x (1 + markup %);  tax = client price x tax %;  client total = client price + tax
  //   designer margin = client price - trade cost (before tax);  margin % = margin / client price
  //   by room: client totals (with tax) against the client's budget -> remaining (positive) or over (negative)
  //   deposit = grand client total x deposit %;  balance = total - deposit
  var MAX = 25, MAXROOMS = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { markupPct: 25, taxPct: 10, depositPct: 50,
    rooms: [{ room: 'Living room', budget: 9000 }, { room: 'Main bedroom', budget: 4500 }, { room: 'Home office', budget: 2500 }],
    items: [
      { room: 'Living room', item: 'Sofa', qty: 1, unitCost: 2400 },
      { room: 'Living room', item: 'Armchair', qty: 2, unitCost: 650 },
      { room: 'Living room', item: 'Rug', qty: 1, unitCost: 900 },
      { room: 'Living room', item: 'Floor lamp', qty: 2, unitCost: 180 },
      { room: 'Living room', item: 'Coffee table', qty: 1, unitCost: 700, markupPct: 15 },
      { room: 'Main bedroom', item: 'Bed frame', qty: 1, unitCost: 1500 },
      { room: 'Main bedroom', item: 'Bedside table', qty: 2, unitCost: 320 },
      { room: 'Main bedroom', item: 'Custom curtains', qty: 1, unitCost: 850, markupPct: 30 },
      { room: 'Home office', item: 'Desk', qty: 1, unitCost: 1100 },
      { room: 'Home office', item: 'Task chair', qty: 1, unitCost: 600, markupPct: 15 },
      { room: 'Home office', item: 'Shelving', qty: 1, unitCost: 450 }] };
  var RULES = { markupPct: [0, 1000, 0], taxPct: [0, 100, 0], depositPct: [0, 100, 0] };
  function key(s) { return String(s).trim().toLowerCase().replace(/\s+/g, ' '); }
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, items = [], rooms = {}, order = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    (input.rooms || []).slice(0, MAXROOMS).forEach(function (b, i) {
      b = b || {};
      var name = blank(b.room) ? '' : String(b.room).trim(), bd = num(b.budget);
      if (!name && bd === null) return;
      if (!name || !(bd === null || (bd >= 0 && bd <= 1e9))) { errors.push('room' + (i + 1)); return; }
      if (rooms[key(name)]) { errors.push('room' + (i + 1)); return; }
      rooms[key(name)] = { room: name, budget: bd === null ? null : r2(bd) }; order.push(key(name));
    });
    (input.items || []).slice(0, MAX).forEach(function (it, i) {
      it = it || {};
      var room = blank(it.room) ? '' : String(it.room).trim(), name = blank(it.item) ? '' : String(it.item).trim(), q = num(it.qty), c = num(it.unitCost), m = num(it.markupPct);
      if (!room && !name && q === null && c === null && m === null) return;
      if (q === null) q = 1;
      if (!(q > 0 && q <= 1e5 && c !== null && c >= 0 && c <= 1e8 && (m === null || (m >= 0 && m <= 1000)))) { errors.push('item' + (i + 1)); return; }
      room = room || 'Unassigned';
      var mk = m === null ? v.markupPct : m, cost = r2(q * c), price = r2(cost * (1 + mk / 100)), tax = r2(price * v.taxPct / 100);
      items.push({ row: i + 1, room: room, item: name || 'Item ' + (i + 1), qty: q, unitCost: c, markupPct: mk, override: m !== null, cost: cost,
        unitPrice: r2(c * (1 + mk / 100)), price: price, margin: r2(price - cost), tax: tax, total: r2(price + tax) });
    });
    if (errors.length) return { valid: false, errors: errors };
    if (!items.length) return { valid: false, errors: ['items'] };
    var groups = {};
    items.forEach(function (it) {
      var k = key(it.room);
      if (!groups[k]) { groups[k] = { room: rooms[k] ? rooms[k].room : it.room, budget: rooms[k] ? rooms[k].budget : null, count: 0, cost: 0, price: 0, tax: 0, total: 0 }; if (order.indexOf(k) < 0) order.push(k); }
      var g = groups[k]; g.count++; g.cost += it.cost; g.price += it.price; g.tax += it.tax; g.total += it.total;
    });
    var list = order.map(function (k) {
      var g = groups[k] || { room: rooms[k].room, budget: rooms[k].budget, count: 0, cost: 0, price: 0, tax: 0, total: 0 };
      g.cost = r2(g.cost); g.price = r2(g.price); g.tax = r2(g.tax); g.total = r2(g.total); g.margin = r2(g.price - g.cost);
      g.remaining = g.budget === null ? null : r2(g.budget - g.total);
      g.used = g.budget ? r1(g.total / g.budget * 100) : null;
      g.status = g.budget === null ? 'No budget' : g.remaining < 0 ? 'Over' : 'Within';
      return g;
    });
    var sum = function (k) { return r2(items.reduce(function (a, x) { return a + x[k]; }, 0)); };
    var cost = sum('cost'), price = sum('price'), tax = sum('tax'), total = sum('total'), margin = r2(price - cost);
    var budgeted = list.filter(function (g) { return g.budget !== null; });
    var budget = budgeted.length ? r2(budgeted.reduce(function (a, g) { return a + g.budget; }, 0)) : null;
    var budgetSpend = r2(budgeted.reduce(function (a, g) { return a + g.total; }, 0));
    var deposit = r2(total * v.depositPct / 100);
    return { valid: true, errors: [], markupPct: v.markupPct, taxPct: v.taxPct, depositPct: v.depositPct, items: items, rooms: list, count: items.length,
      cost: cost, price: price, tax: tax, total: total, margin: margin, marginPct: price > 0 ? r1(margin / price * 100) : null,
      markupAvg: cost > 0 ? r1(margin / cost * 100) : null, budget: budget, remaining: budget === null ? null : r2(budget - budgetSpend),
      overRooms: list.filter(function (g) { return g.status === 'Over'; }).map(function (g) { return g.room; }),
      deposit: deposit, balance: r2(total - deposit) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, MAXROOMS: MAXROOMS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.InteriorCalc = api;
})(this);
