(function (root) {
  // Landed cost of a shipment of up to 10 products (SKUs):
  //   goods value = sum of unit cost x quantity
  //   shared costs = freight + insurance + brokerage/customs fees + other, allocated to each SKU by its share of the
  //   goods value or by its share of the units shipped
  //   duty = duty % x the dutiable value of each SKU: its goods value, or (CIF) goods + its allocated freight and insurance
  //   landed cost = goods + shared costs + duty; per unit = landed cost / quantity; as % of product cost = landed / goods x 100
  // Duty rules, rates and the dutiable value differ by country and product: the user enters the rate and the basis.
  var MAX = 10;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var DEFAULTS = { lines: [{ name: 'Product A', cost: 12, qty: 500 }], freight: 1200, insurance: 60, dutyPct: 5, dutyBase: 'goods', brokerage: 250, other: 90, alloc: 'value' };
  var EXAMPLE3 = { lines: [{ name: 'Lamp', cost: 20, qty: 300 }, { name: 'Bulb', cost: 5, qty: 400 }, { name: 'Shade', cost: 50, qty: 40 }],
    freight: 1200, insurance: 60, dutyPct: 5, dutyBase: 'goods', brokerage: 250, other: 90, alloc: 'value' };
  var SHARED = ['freight', 'insurance', 'brokerage', 'other'];
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [], lines = [];
    SHARED.concat(['dutyPct']).forEach(function (k) { v[k] = num(input[k]); if (v[k] === null) v[k] = 0; });
    var dutyBase = input.dutyBase === 'cif' ? 'cif' : 'goods', alloc = input.alloc === 'qty' ? 'qty' : 'value';
    (input.lines || []).slice(0, MAX).forEach(function (l, i) {
      l = l || {}; var c = num(l.cost), q = num(l.qty);
      if (c === null && q === null) return; // empty row
      if (c === null || !(c >= 0) || q === null || !(q > 0)) { errors.push('line' + (i + 1)); return; }
      lines.push({ row: i + 1, name: String(l.name || '').trim() || 'Line ' + (i + 1), unitCost: c, qty: q, value: c * q });
    });
    SHARED.forEach(function (k) { if (!(v[k] >= 0)) errors.push(k); });
    if (!(v.dutyPct >= 0) || v.dutyPct > 1000) errors.push('dutyPct');
    if (!errors.length && !lines.length) errors.push('lines');
    var goods = lines.reduce(function (s, l) { return s + l.value; }, 0), qty = lines.reduce(function (s, l) { return s + l.qty; }, 0);
    if (!errors.length && alloc === 'value' && !(goods > 0)) errors.push('alloc'); // all zero-cost lines: nothing to allocate by
    if (errors.length) return { valid: false, errors: errors };
    var pool = SHARED.reduce(function (s, k) { return s + v[k]; }, 0), d = v.dutyPct / 100;
    var rows = lines.map(function (l) {
      var share = alloc === 'value' ? l.value / goods : l.qty / qty, a = {};
      SHARED.forEach(function (k) { a[k] = v[k] * share; });
      var dutiable = l.value + (dutyBase === 'cif' ? a.freight + a.insurance : 0), duty = dutiable * d;
      var landed = l.value + pool * share + duty;
      return { row: l.row, name: l.name, unitCost: l.unitCost, qty: l.qty, value: l.value, share: share, allocated: a, shared: pool * share, dutiable: dutiable, duty: duty,
        landed: landed, perUnit: landed / l.qty, extraPerUnit: (landed - l.value) / l.qty, upliftPct: l.value > 0 ? (landed / l.value - 1) * 100 : null };
    });
    var duty = rows.reduce(function (s, r) { return s + r.duty; }, 0), total = goods + pool + duty;
    var parts = { goods: goods, freight: v.freight, insurance: v.insurance, duty: duty, brokerage: v.brokerage, other: v.other };
    return { valid: true, errors: [], dutyBase: dutyBase, alloc: alloc, lines: rows, goods: goods, qty: qty, sharedCosts: pool, duty: duty,
      dutiable: goods + (dutyBase === 'cif' ? v.freight + v.insurance : 0), total: total, perUnit: total / qty, extraCosts: total - goods,
      pctOfProduct: goods > 0 ? total / goods * 100 : null, upliftPct: goods > 0 ? (total / goods - 1) * 100 : null, parts: parts };
  }
  var api = { DEFAULTS: DEFAULTS, EXAMPLE3: EXAMPLE3, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LandedCostCalc = api;
})(this);
