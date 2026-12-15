(function (root) {
  // Handmade product pricing: unit cost from material lines (pack cost / pack qty x qty used), labour minutes x hourly rate,
  // packaging and overhead; price at a target margin (cost / (1 - margin)); wholesale = cost x multiplier, retail = wholesale x
  // retail multiplier; net profit per sale after a channel's % fee, fixed fee and payment %.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$\s%]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  var CHANNELS = { // generic example rates only; users should enter their own
    market: { name: 'Online marketplace (example rates)', feePct: 6.5, fixedFee: 0.2, paymentPct: 3 },
    website: { name: 'Own website shop (example rates)', feePct: 0, fixedFee: 0.3, paymentPct: 2.9 },
    stall: { name: 'Craft fair or market stall (card reader)', feePct: 0, fixedFee: 0, paymentPct: 1.9 },
    none: { name: 'No fees (cash or direct)', feePct: 0, fixedFee: 0, paymentPct: 0 }
  };
  var DEFAULTS = [
    { name: 'Soy wax', packCost: 32, packQty: 2500, qtyUsed: 200 },
    { name: 'Fragrance oil', packCost: 24, packQty: 500, qtyUsed: 15 },
    { name: 'Wicks', packCost: 9, packQty: 100, qtyUsed: 1 },
    { name: 'Jar with lid', packCost: 30, packQty: 12, qtyUsed: 1 },
    { name: 'Label', packCost: 7.5, packQty: 50, qtyUsed: 1 }
  ];
  // input: { materials:[{packCost,packQty,qtyUsed}], minutes, hourlyRate, packaging, overhead, marginPct,
  //          multiplier (default 2), retailMultiplier (default 2), salePrice (blank = retail), feePct, fixedFee, paymentPct }
  function calculate(input) {
    input = input || {};
    var errors = [], lines = [], bad = 0, materials = 0, any = false;
    (input.materials || []).forEach(function (m, i) {
      var c = num(m.packCost), q = num(m.packQty), u = num(m.qtyUsed);
      if (c === null && q === null && u === null) return;
      if (!(c >= 0) || !(q > 0) || !(u >= 0)) { bad++; lines.push({ index: i, ok: false, cost: null }); return; }
      var cost = c / q * u; materials += cost; any = true; lines.push({ index: i, ok: true, cost: cost });
    });
    if (bad) errors.push('materials');
    var minutes = num(input.minutes), rate = num(input.hourlyRate), packaging = num(input.packaging), overhead = num(input.overhead);
    [['minutes', minutes], ['hourlyRate', rate], ['packaging', packaging], ['overhead', overhead]].forEach(function (p) { if (p[1] !== null && !(p[1] >= 0)) errors.push(p[0]); });
    var margin = num(input.marginPct), mult = num(input.multiplier), rmult = num(input.retailMultiplier), sale = num(input.salePrice);
    var feePct = num(input.feePct), fixedFee = num(input.fixedFee), payPct = num(input.paymentPct);
    if (margin !== null && !(margin >= 0 && margin < 100)) errors.push('margin');
    if (mult !== null && !(mult > 0)) errors.push('multiplier');
    if (rmult !== null && !(rmult > 0)) errors.push('retailMultiplier');
    if (sale !== null && !(sale >= 0)) errors.push('salePrice');
    if (feePct !== null && !(feePct >= 0 && feePct < 100)) errors.push('feePct');
    if (fixedFee !== null && !(fixedFee >= 0)) errors.push('fixedFee');
    if (payPct !== null && !(payPct >= 0 && payPct < 100)) errors.push('paymentPct');
    if (feePct !== null && payPct !== null && feePct >= 0 && payPct >= 0 && feePct + payPct >= 100) errors.push('fees');
    var labour = (minutes || 0) / 60 * (rate || 0);
    if (!isFinite(labour)) labour = 0;
    any = any || [minutes, packaging, overhead].some(function (v) { return v !== null && v > 0; });
    if (errors.length) return { valid: false, errors: errors, lines: lines };
    if (!any) return { valid: true, errors: [], empty: true, lines: lines, cost: null };
    var cost = materials + labour + (packaging || 0) + (overhead || 0);
    mult = mult === null ? 2 : mult; rmult = rmult === null ? 2 : rmult;
    var wholesale = cost * mult, retail = wholesale * rmult;
    var marginPrice = margin === null ? null : cost / (1 - margin / 100);
    var price = sale === null ? retail : sale, f = ((feePct || 0) + (payPct || 0)) / 100, fx = fixedFee || 0;
    var fees = price * f + fx, net = price - fees - cost;
    var breakEven = (cost + fx) / (1 - f);
    var mt = margin === null ? null : 1 - f - margin / 100, marginAfterFees = mt === null || mt <= 0 ? null : (cost + fx) / mt;
    return { valid: true, errors: [], empty: false, lines: lines, materials: materials, labour: labour, packaging: packaging || 0, overhead: overhead || 0,
      cost: cost, marginPrice: marginPrice, wholesale: wholesale, retail: retail, salePrice: price, fees: fees, net: net,
      netMarginPct: price > 0 ? net / price * 100 : null, markupPct: cost > 0 ? (price - cost) / cost * 100 : null,
      breakEvenPrice: breakEven, priceForMarginAfterFees: marginAfterFees, marginUnreachable: mt !== null && mt <= 0 };
  }
  var api = { num: num, r2: r2, calculate: calculate, CHANNELS: CHANNELS, DEFAULTS: DEFAULTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HandmadePricing = api;
})(this);
