(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  // Simple (max - average) safety stock: max daily usage x max lead time - average daily usage x average lead time, never below 0.
  function safetyStock(avgDaily, avgLead, maxDaily, maxLead) { return Math.max(0, maxDaily * maxLead - avgDaily * avgLead); }
  // Economic order quantity: sqrt(2 D S / H).
  function eoq(D, S, H) { return D > 0 && S > 0 && H > 0 ? Math.sqrt(2 * D * S / H) : null; }
  // o: { avgDaily, avgLead (days), ssMethod: 'maxavg'|'manual', maxDaily, maxLead, safety (manual units),
  //      annualDemand (blank = avgDaily x 365), orderCost, holdingCost (per unit per year) }
  function calc(o) {
    o = o || {};
    var avgDaily = num(o.avgDaily), avgLead = num(o.avgLead), method = o.ssMethod === 'manual' ? 'manual' : 'maxavg', errors = [];
    if (!(avgDaily >= 0)) errors.push('avgDaily');
    if (!(avgLead >= 0)) errors.push('avgLead');
    var ss = 0, maxDaily = NaN, maxLead = NaN;
    if (method === 'maxavg') {
      maxDaily = num(o.maxDaily); maxLead = num(o.maxLead);
      if (!(maxDaily >= 0) || (avgDaily >= 0 && maxDaily < avgDaily)) errors.push('maxDaily');
      if (!(maxLead >= 0) || (avgLead >= 0 && maxLead < avgLead)) errors.push('maxLead');
    } else {
      ss = blank(o.safety) ? 0 : num(o.safety);
      if (!(ss >= 0)) errors.push('safety');
    }
    if (errors.length) return { valid: false, errors: errors };
    if (method === 'maxavg') ss = safetyStock(avgDaily, avgLead, maxDaily, maxLead);
    var leadDemand = avgDaily * avgLead, res = { valid: true, errors: [], method: method, avgDaily: avgDaily, avgLead: avgLead,
      maxDaily: maxDaily, maxLead: maxLead, leadDemand: leadDemand, safetyStock: ss, reorderPoint: leadDemand + ss,
      eoq: null, annualDemand: null, ordersPerYear: null, daysBetween: null, annualCost: null, eoqError: null };
    var anyEoq = !blank(o.orderCost) || !blank(o.holdingCost);
    if (anyEoq) {
      var D = blank(o.annualDemand) ? avgDaily * 365 : num(o.annualDemand), S = num(o.orderCost), H = num(o.holdingCost);
      if (!(D > 0)) res.eoqError = 'annualDemand';
      else if (!(S > 0)) res.eoqError = 'orderCost';
      else if (!(H > 0)) res.eoqError = 'holdingCost';
      else {
        var q = eoq(D, S, H);
        res.annualDemand = D; res.eoq = q; res.ordersPerYear = D / q; res.daysBetween = 365 * q / D;
        res.annualCost = D / q * S + q / 2 * H; // ordering + holding; equals sqrt(2 D S H) at the EOQ
      }
    }
    return res;
  }
  var api = { safetyStock: safetyStock, eoq: eoq, calc: calc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ReorderPointCalc = api;
})(this);
