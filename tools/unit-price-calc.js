(function (root) {
  // Unit price comparison for up to 10 items or pack sizes:
  //   total size = pack size x packs (a multipack of 6 x 330 ml is 1,980 ml)
  //   size in the base unit: g and kg -> kg, ml and L -> L, each -> each
  //   unit price = price / size in the base unit (price per kg, per L or per item); per 100 g or 100 ml = per kg or L / 10
  //   % more than the cheapest = (unit price / cheapest unit price - 1) x 100
  // Weights can only be compared with weights, volumes with volumes and counts with counts.
  var MAX = 10;
  var UNITS = { g: { dim: 'weight', f: 0.001 }, kg: { dim: 'weight', f: 1 }, ml: { dim: 'volume', f: 0.001 }, L: { dim: 'volume', f: 1 }, each: { dim: 'count', f: 1 } };
  var BASE = { weight: 'kg', volume: 'L', count: 'each' };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { items: [{ name: '500 g bag', price: 2.5, qty: 500, unit: 'g' }, { name: '1 kg bag', price: 4.2, qty: 1, unit: 'kg' },
    { name: '2 kg bag', price: 7.6, qty: 2, unit: 'kg' }, { name: '5 kg sack', price: 20.5, qty: 5, unit: 'kg' }] };
  var EXAMPLE_DRINKS = { items: [{ name: '6 x 330 ml cans', price: 5.4, qty: 330, unit: 'ml', packs: 6 }, { name: '1.25 L bottle', price: 2.8, qty: 1.25, unit: 'L' },
    { name: '2 L bottle', price: 3.5, qty: 2, unit: 'L' }, { name: '24 x 375 ml cans', price: 19, qty: 375, unit: 'ml', packs: 24 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], items = [], dims = {};
    (input.items || []).slice(0, MAX).forEach(function (it, i) {
      it = it || {}; var p = num(it.price), q = num(it.qty), k = num(it.packs);
      if (p === null && q === null) return; // empty row
      if (k === null) k = 1;
      var u = UNITS[it.unit] ? it.unit : 'g';
      if (p === null || !(p > 0) || q === null || !(q > 0) || !(k >= 1) || k !== Math.floor(k)) { errors.push('item' + (i + 1)); return; }
      dims[UNITS[u].dim] = true;
      var size = q * k * UNITS[u].f;
      items.push({ row: i + 1, name: String(it.name || '').trim() || 'Item ' + (i + 1), price: p, qty: q, packs: k, unit: u, dim: UNITS[u].dim, size: size, unitPrice: p / size });
    });
    if (!errors.length && !items.length) errors.push('items');
    if (!errors.length && Object.keys(dims).length > 1) errors.push('mixed');
    if (errors.length) return { valid: false, errors: errors };
    var dim = items[0].dim, base = BASE[dim];
    var min = Math.min.apply(null, items.map(function (x) { return x.unitPrice; })), max = Math.max.apply(null, items.map(function (x) { return x.unitPrice; }));
    var eq = function (a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)); };
    items.forEach(function (x) {
      x.per100 = dim === 'count' ? null : x.unitPrice / 10; x.pctMore = (x.unitPrice / min - 1) * 100; x.cheapest = eq(x.unitPrice, min);
      x.extraPerBase = x.unitPrice - min;
    });
    var sorted = items.slice().sort(function (a, b) { return a.unitPrice - b.unitPrice || a.row - b.row; });
    sorted.forEach(function (x, i) { x.rank = i > 0 && eq(x.unitPrice, sorted[i - 1].unitPrice) ? sorted[i - 1].rank : i + 1; });
    var cheapest = items.filter(function (x) { return x.cheapest; }), dearest = sorted[sorted.length - 1];
    return { valid: true, errors: [], dim: dim, base: base, items: items, count: items.length, cheapest: cheapest, best: cheapest[0], dearest: dearest,
      minUnitPrice: min, maxUnitPrice: max, spreadPct: (max / min - 1) * 100, savingPct: (1 - min / max) * 100 };
  }
  var api = { DEFAULTS: DEFAULTS, EXAMPLE_DRINKS: EXAMPLE_DRINKS, MAX: MAX, UNITS: UNITS, BASE: BASE, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UnitPriceCalc = api;
})(this);
