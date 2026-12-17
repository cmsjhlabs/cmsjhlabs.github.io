(function (root) {
  // Market garden revenue per square metre (up to 12 crops for one season):
  //   sellable yield = bed area m2 x yield per m2 per succession x successions x (1 - loss %)   (in the crop's unit: kg, bunch or each)
  //   revenue = sellable yield x price per unit;  seed and input cost = bed area x cost per m2 per succession x successions
  //   net = revenue - seed and input cost  (before labour and overheads);  margin = net / revenue
  //   revenue per m2 = revenue / area;  net per m2 = net / area;  per bed = per m2 x standard bed size m2
  //   crops are ranked by net per m2 (ties keep their row order);  garden totals add the crops, and per m2 figures divide by the total area
  // Money is rounded to the cent per crop; garden totals add the rounded crop figures.
  var MAX = 12, UNITS = ['kg', 'bunch', 'each'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { bedSize: 10, crops: [
    { name: 'Salad mix', area: 20, yield: 1.5, unit: 'kg', price: 20, successions: 4, loss: 10, cost: 1.5 },
    { name: 'Radishes', area: 10, yield: 12, unit: 'bunch', price: 2.5, successions: 3, loss: 15, cost: 0.8 },
    { name: 'Tomatoes', area: 30, yield: 8, unit: 'kg', price: 6, successions: 1, loss: 20, cost: 4 },
    { name: 'Carrots', area: 15, yield: 5, unit: 'kg', price: 4, successions: 2, loss: 10, cost: 1.2 },
    { name: 'Garlic', area: 12, yield: 40, unit: 'each', price: 1.5, successions: 1, loss: 5, cost: 6 },
    { name: 'Winter squash', area: 25, yield: 3, unit: 'kg', price: 3, successions: 1, loss: 10, cost: 2 }] };
  function calculate(input) {
    input = input || {}; var errors = [], rows = [];
    var bed = num(input.bedSize); if (bed !== null && !(bed >= 0.1 && bed <= 1e4)) errors.push('bedSize');
    (input.crops || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim();
      var area = num(a.area), y = num(a.yield), p = num(a.price), s = num(a.successions), l = num(a.loss), k = num(a.cost);
      if (!name && area === null && y === null && p === null && s === null && l === null && k === null) return;
      var unit = blank(a.unit) ? 'kg' : String(a.unit).trim().toLowerCase();
      if (y === null) y = 0; if (p === null) p = 0; if (s === null) s = 1; if (l === null) l = 0; if (k === null) k = 0;
      if (!(area > 0 && area <= 1e6) || !(y >= 0 && y <= 1e5) || !(p >= 0 && p <= 1e5) || !(s >= 1 && s <= 20 && s === Math.floor(s)) ||
        !(l >= 0 && l <= 99) || !(k >= 0 && k <= 1e5) || UNITS.indexOf(unit) < 0) { errors.push('crop' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Crop ' + (i + 1), area: area, yield: y, unit: unit, price: p, successions: s, loss: l, cost: k });
    });
    if (!errors.length && !rows.length) errors.push('crops');
    if (errors.length) return { valid: false, errors: errors };
    var T = { area: 0, revenue: 0, cost: 0, net: 0 }, units = { kg: 0, bunch: 0, each: 0 };
    var list = rows.map(function (r) {
      var sell = r.area * r.yield * r.successions * (1 - r.loss / 100), revenue = c(sell * r.price), cost = c(r.area * r.cost * r.successions), net = c(revenue - cost);
      T.area += r.area; T.revenue = c(T.revenue + revenue); T.cost = c(T.cost + cost); T.net = c(T.net + net); units[r.unit] = c(units[r.unit] + sell);
      return { row: r.row, name: r.name, unit: r.unit, area: r.area, successions: r.successions, loss: r.loss, price: r.price,
        sellable: c(sell), lost: c(r.area * r.yield * r.successions - sell), revenue: revenue, cost: cost, net: net,
        margin: revenue > 0 ? r1(net / revenue * 100) : null, revPerM2: c(revenue / r.area), netPerM2: c(net / r.area),
        revPerBed: bed === null ? null : c(revenue / r.area * bed), netPerBed: bed === null ? null : c(net / r.area * bed), negative: net < 0 };
    });
    var ranked = list.slice().sort(function (a, b) { return (b.net / b.area) - (a.net / a.area) || a.row - b.row; });
    ranked.forEach(function (o, i) { o.rank = i + 1; });
    list.forEach(function (o) { o.share = T.net > 0 && o.net > 0 ? r1(o.net / T.net * 100) : 0; });
    var area = Math.round(T.area * 100) / 100;
    return { valid: true, errors: [], crops: list, ranking: ranked.map(function (o) { return o.name; }), count: list.length, area: area,
      bedSize: bed, beds: bed === null ? null : Math.round(area / bed * 100) / 100, units: units,
      revenue: T.revenue, cost: T.cost, net: T.net, margin: T.revenue > 0 ? r1(T.net / T.revenue * 100) : null,
      revPerM2: c(T.revenue / area), netPerM2: c(T.net / area), revPerBed: bed === null ? null : c(T.revenue / area * bed), netPerBed: bed === null ? null : c(T.net / area * bed),
      best: ranked[0].name, bestNetPerM2: ranked[0].netPerM2, worst: ranked[ranked.length - 1].name, worstNetPerM2: ranked[ranked.length - 1].netPerM2,
      negatives: list.filter(function (o) { return o.negative; }).length };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, UNITS: UNITS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GardenCalc = api;
})(this);
