(function (root) {
  // Picture frame price (an estimate). Sizes in cm.
  //   frame opening = artwork + 2 x mat border (each way)
  //   moulding length = perimeter of the opening + 8 x moulding width (mitre allowance), plus waste %
  //   moulding cost = metres x price per metre
  //   mat, glazing and backing = opening area (m2) x price per m2 (no mat when the border is 0)
  //   materials = moulding + mat + glazing + backing + fittings; labour = minutes / 60 x hourly rate
  //   cost = materials + labour
  //   price: target margin -> cost / (1 - margin %); markup -> cost x (1 + markup %)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  // Typical glazing price per m2 by type (edit the price field to your supplier's).
  var GLAZING = { none: { name: 'No glazing', price: 0 }, glass: { name: 'Standard glass', price: 40 }, acrylic: { name: 'Acrylic', price: 60 },
    nonreflective: { name: 'Non-reflective glass', price: 90 }, uv: { name: 'UV-filtering conservation glass', price: 120 } };
  var DEFAULTS = { artWidth: 40, artHeight: 50, matBorder: 6, mouldingWidth: 4, mouldingPrice: 18, wastePct: 10, matPrice: 30,
    glazingType: 'glass', glazingPrice: 40, backingPrice: 12, fittings: 5, labourMinutes: 45, hourlyRate: 60, priceMode: 'margin', pricePct: 50 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, cm = function (x) { return x > 0 && x <= 1000; }, cm0 = function (x) { return x >= 0 && x <= 200; };
    v.glazingType = GLAZING[input.glazingType] ? input.glazingType : 'glass'; v.priceMode = input.priceMode === 'markup' ? 'markup' : 'margin';
    get('artWidth', cm, true); get('artHeight', cm, true); get('matBorder', cm0); get('mouldingWidth', cm0); get('mouldingPrice', money);
    get('wastePct', function (x) { return x >= 0 && x <= 100; }); get('matPrice', money); get('glazingPrice', money); get('backingPrice', money); get('fittings', money);
    get('labourMinutes', function (x) { return x >= 0 && x <= 6000; }); get('hourlyRate', money);
    get('pricePct', v.priceMode === 'margin' ? function (x) { return x >= 0 && x < 100; } : function (x) { return x >= 0 && x <= 1000; });
    if (errors.length) return { valid: false, errors: errors };
    var w = v.artWidth + 2 * v.matBorder, h = v.artHeight + 2 * v.matBorder, perim = 2 * (w + h), allowance = 8 * v.mouldingWidth;
    var metresNet = (perim + allowance) / 100, metres = metresNet * (1 + v.wastePct / 100), area = w * h / 10000;
    var moulding = metres * v.mouldingPrice, mat = v.matBorder > 0 ? area * v.matPrice : 0, glazing = v.glazingType === 'none' ? 0 : area * v.glazingPrice, backing = area * v.backingPrice;
    var materials = moulding + mat + glazing + backing + v.fittings, labour = v.labourMinutes / 60 * v.hourlyRate, cost = materials + labour;
    var price = v.priceMode === 'margin' ? cost / (1 - v.pricePct / 100) : cost * (1 + v.pricePct / 100), margin = price - cost;
    return { valid: true, errors: [], inputs: v, glazingName: GLAZING[v.glazingType].name, openWidth: c(w), openHeight: c(h), perimeterCm: c(perim), allowanceCm: c(allowance),
      metresNet: Math.round(metresNet * 1000) / 1000, metres: Math.round(metres * 1000) / 1000, area: Math.round(area * 10000) / 10000,
      moulding: c(moulding), mat: c(mat), glazing: c(glazing), backing: c(backing), materials: c(materials), labour: c(labour), cost: c(cost),
      price: c(price), margin: c(margin), marginPct: price > 0 ? c(margin / price * 100) : 0, markupPct: cost > 0 ? c(margin / cost * 100) : 0 };
  }
  var api = { DEFAULTS: DEFAULTS, GLAZING: GLAZING, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FramingCalc = api;
})(this);
