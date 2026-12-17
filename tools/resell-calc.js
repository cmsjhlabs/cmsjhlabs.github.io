(function (root) {
  // Reseller flip profit calculator (an estimate for planning):
  //   fee % and fixed fee per item default to the sheet values when the item's own fee cells are blank
  //   sale total = sold price + shipping charged to the buyer
  //   platform fees = sale total x fee % + fixed fee (fees are charged on the item price and the shipping the buyer pays)
  //   net profit = sale total - platform fees - item cost - shipping paid - packaging
  //   ROI % = net profit / item cost x 100 (blank when the item cost nothing)
  //   days to sell = sold date - sourced date (when both dates are given)
  //   an item with no sold price is unsold stock: its cost is counted as money tied up, not as a loss
  //   profit per hour = total net profit / (sourcing hours + listing hours)
  var MAX = 20, DAY = 86400000;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  function date(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v == null ? '' : v).trim()); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; }
  var DEFAULTS = { feePct: 13, feeFixed: 0.30, sourcingHours: 6, listingHours: 4,
    items: [
      { name: 'Denim jacket', cost: 8, sold: 45, shipCharged: 6, shipPaid: 7.5, packaging: 1, sourced: '2026-10-04', soldOn: '2026-10-19' },
      { name: 'Board game', cost: 5, sold: 32, shipCharged: 8, shipPaid: 8.2, packaging: 1.5, sourced: '2026-10-04', soldOn: '2026-11-12' },
      { name: 'Ceramic vase', cost: 3, sold: 28, shipCharged: 0, shipPaid: 6.5, packaging: 2, sourced: '2026-10-11', soldOn: '2026-10-25' },
      { name: 'Running shoes', cost: 15, sold: 60, shipCharged: 9, shipPaid: 9, packaging: 1, sourced: '2026-10-18', soldOn: '2026-11-02' },
      { name: 'Vintage camera', cost: 20, sold: 95, shipCharged: 12, shipPaid: 11.5, packaging: 2.5, sourced: '2026-11-01', soldOn: '2026-12-06' },
      { name: 'Book bundle', cost: 4, sold: 18, shipCharged: 5, shipPaid: 6, packaging: 0.5, sourced: '2026-11-08', soldOn: '2026-12-10' },
      { name: 'Desk lamp', cost: 6, sold: '', shipCharged: '', shipPaid: '', packaging: '', sourced: '2026-11-15', soldOn: '' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], items = [];
    var feePct = num(input.feePct), feeFixed = num(input.feeFixed), sh = num(input.sourcingHours), lh = num(input.listingHours);
    if (feePct === null) feePct = 0; if (feeFixed === null) feeFixed = 0; if (sh === null) sh = 0; if (lh === null) lh = 0;
    if (!(feePct >= 0 && feePct < 100)) errors.push('feePct');
    if (!(feeFixed >= 0 && feeFixed <= 1e6)) errors.push('feeFixed');
    if (!(sh >= 0 && sh <= 10000)) errors.push('sourcingHours');
    if (!(lh >= 0 && lh <= 10000)) errors.push('listingHours');
    (input.items || []).slice(0, MAX).forEach(function (s, i) {
      s = s || {};
      var name = blank(s.name) ? '' : String(s.name).trim(), cost = num(s.cost), sold = num(s.sold), sc = num(s.shipCharged), sp = num(s.shipPaid), pk = num(s.packaging),
        fp = num(s.feePct), ff = num(s.feeFixed);
      if (!name && cost === null && sold === null && sc === null && sp === null && pk === null && fp === null && ff === null && blank(s.sourced) && blank(s.soldOn)) return;
      var src = blank(s.sourced) ? null : date(s.sourced), so = blank(s.soldOn) ? null : date(s.soldOn);
      var ok = cost !== null && cost >= 0 && cost <= 1e7 && (sold === null || (sold >= 0 && sold <= 1e7)) && [sc, sp, pk].every(function (x) { return x === null || (x >= 0 && x <= 1e6); }) &&
        (fp === null || (fp >= 0 && fp < 100)) && (ff === null || (ff >= 0 && ff <= 1e6)) && (blank(s.sourced) || src !== null) && (blank(s.soldOn) || so !== null) &&
        (src === null || so === null || so >= src);
      if (!ok) { errors.push('item' + (i + 1)); return; }
      items.push({ row: i + 1, name: name || 'Item ' + (i + 1), cost: cost, sold: sold, shipCharged: sc || 0, shipPaid: sp || 0, packaging: pk || 0,
        feePct: fp === null ? null : fp, feeFixed: ff === null ? null : ff, src: src, so: so });
    });
    if (!errors.length && !items.length) errors.push('items');
    if (errors.length) return { valid: false, errors: errors };
    var soldItems = [], unsold = [], T = { revenue: 0, fees: 0, cost: 0, shipPaid: 0, packaging: 0, net: 0 }, daysSum = 0, daysN = 0;
    items.forEach(function (it) {
      if (it.sold === null) { it.isSold = false; unsold.push(it); return; }
      it.isSold = true;
      var pct = it.feePct === null ? feePct : it.feePct, fix = it.feeFixed === null ? feeFixed : it.feeFixed;
      it.pct = pct; it.fixed = fix;
      it.revenue = r2(it.sold + it.shipCharged);
      it.fees = r2(it.revenue * pct / 100 + fix);
      it.net = r2(it.revenue - it.fees - it.cost - it.shipPaid - it.packaging);
      it.roi = it.cost > 0 ? r1(it.net / it.cost * 100) : null;
      it.days = it.src !== null && it.so !== null ? Math.round((it.so - it.src) / DAY) : null;
      if (it.days !== null) { daysSum += it.days; daysN++; }
      T.revenue += it.revenue; T.fees += it.fees; T.cost += it.cost; T.shipPaid += it.shipPaid; T.packaging += it.packaging; T.net += it.net;
      soldItems.push(it);
    });
    Object.keys(T).forEach(function (k) { T[k] = r2(T[k]); });
    var hours = sh + lh, best = null, worst = null;
    soldItems.forEach(function (it) { if (!best || it.net > best.net) best = it; if (!worst || it.net < worst.net) worst = it; });
    var stockCost = r2(unsold.reduce(function (a, x) { return a + x.cost; }, 0));
    return { valid: true, errors: [], items: items, sold: soldItems, unsold: unsold, count: items.length, soldCount: soldItems.length, unsoldCount: unsold.length,
      feePct: feePct, feeFixed: feeFixed, revenue: T.revenue, fees: T.fees, cost: T.cost, shipPaid: T.shipPaid, packaging: T.packaging, net: T.net,
      avgProfit: soldItems.length ? r2(T.net / soldItems.length) : null, roi: T.cost > 0 ? r1(T.net / T.cost * 100) : null,
      margin: T.revenue > 0 ? r1(T.net / T.revenue * 100) : null, avgDays: daysN ? r1(daysSum / daysN) : null,
      hours: hours, perHour: hours > 0 && soldItems.length ? r2(T.net / hours) : null, stockCost: stockCost,
      best: best, worst: worst, lossCount: soldItems.filter(function (x) { return x.net < 0; }).length };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, date: date, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ResellCalc = api;
})(this);
