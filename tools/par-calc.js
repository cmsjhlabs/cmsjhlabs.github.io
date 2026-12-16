(function (root) {
  // Par levels and an order sheet for a restaurant, cafe or bar (up to 25 items):
  //   cover days = delivery lead days + days between deliveries
  //   par level = average daily usage x cover days x (1 + safety stock %), rounded UP to a whole unit
  //   short = par level - on hand (never below 0)
  //   packs to order = short / pack size, rounded UP; order quantity = packs x pack size
  //   order cost = order quantity x unit cost, when a unit cost is given
  // Lead days, days between deliveries and safety % are set once and can be overridden for an item.
  var MAX = 25;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function up(x) { return Math.ceil(x - 1e-9) + 0; } // + 0 turns -0 into 0
  var DEFAULTS = { lead: 2, between: 3, safety: 20, items: [
    { name: 'Chicken breast (kg)', usage: 6, pack: 5, onHand: 12, cost: 9.5 },
    { name: 'Burger buns (each)', usage: 80, pack: 24, onHand: 150, cost: 0.6 },
    { name: 'Lemons (each)', usage: 30, lead: 1, between: 2, safety: 25, pack: 12, onHand: 40, cost: 0.3 },
    { name: 'House red (bottles)', usage: 4, lead: 3, between: 7, safety: 10, pack: 6, onHand: 20, cost: 11 },
    { name: 'Coffee beans (kg)', usage: 2.5, pack: 2, onHand: 16, cost: 18 },
    { name: 'Cleaning spray (each)', usage: 0.5, pack: 6, onHand: 1, cost: '' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var lead = num(input.lead), btw = num(input.between), sf = num(input.safety);
    if (lead === null) lead = 0; if (sf === null) sf = 0;
    if (!(lead >= 0 && lead <= 60)) errors.push('lead');
    if (btw === null || !(btw >= 0 && btw <= 60)) errors.push('between');
    if (!(sf >= 0 && sf <= 300)) errors.push('safety');
    if (!errors.length && !(lead + btw > 0)) errors.push('cover');
    if (errors.length) return { valid: false, errors: errors };
    (input.items || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), u = num(x.usage), oh = num(x.onHand), c = num(x.cost);
      if (!name && u === null && oh === null && c === null) return; // an empty row
      var l = num(x.lead), b = num(x.between), s = num(x.safety), p = num(x.pack);
      if (u === null) u = 0; if (oh === null) oh = 0; if (l === null) l = lead; if (b === null) b = btw; if (s === null) s = sf; if (p === null) p = 1;
      if (!(u >= 0 && u <= 1e7) || !(oh >= 0 && oh <= 1e9) || !(l >= 0 && l <= 60) || !(b >= 0 && b <= 60) || !(s >= 0 && s <= 300) || !(p > 0 && p <= 1e6) || !(c === null || (c >= 0 && c <= 1e7)) || !(l + b > 0)) { errors.push('item' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Item ' + (i + 1), usage: u, lead: l, between: b, safety: s, pack: p, onHand: oh, unitCost: c });
    });
    if (!errors.length && !rows.length) errors.push('items');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var T = { items: rows.length, toOrder: 0, packs: 0, costC: 0, noCost: 0 };
    rows.forEach(function (r) {
      r.cover = r.lead + r.between;
      r.par = up(Math.round(r.usage * r.cover * (1 + r.safety / 100) * 1e6) / 1e6);
      r.short = Math.max(0, Math.round((r.par - r.onHand) * 1e6) / 1e6);
      r.packs = up(Math.round(r.short / r.pack * 1e6) / 1e6);
      r.orderQty = Math.round(r.packs * r.pack * 1e6) / 1e6;
      r.cost = r.unitCost === null ? null : Math.round(r.orderQty * cents(r.unitCost)) / 100;
      r.status = r.packs > 0 ? 'Order' : 'OK';
      if (r.packs > 0) T.toOrder++;
      if (r.unitCost === null) T.noCost++;
      T.packs += r.packs; if (r.cost !== null) T.costC += Math.round(r.cost * 100);
    });
    return { valid: true, errors: [], lead: lead, between: btw, safety: sf, items: rows, count: rows.length,
      totals: { items: T.items, toOrder: T.toOrder, packs: T.packs, cost: T.costC / 100, noCost: T.noCost } };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ParCalc = api;
})(this);
