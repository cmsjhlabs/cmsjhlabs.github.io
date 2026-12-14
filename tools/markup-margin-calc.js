(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // markup = profit / cost, margin = profit / price. With markup k and margin m as decimals:
  // m = k / (1 + k) and k = m / (1 - m). A margin of 100% or more has no matching markup (null).
  function markupToMargin(k) { k = num(k); return k <= -100 ? null : k / (100 + k) * 100; }
  function marginToMarkup(m) { m = num(m); return m >= 100 ? null : m / (100 - m) * 100; }
  // Price from cost and a target: basis 'margin' -> price = cost / (1 - m); basis 'markup' -> price = cost x (1 + k).
  function price(o) {
    o = o || {};
    var cost = num(o.cost), pct = num(o.pct), basis = o.basis === 'markup' ? 'markup' : 'margin';
    if (cost < 0) return { valid: false, error: 'cost' };
    if (basis === 'margin' && pct >= 100) return { valid: false, error: 'margin' };
    if (basis === 'markup' && pct <= -100) return { valid: false, error: 'markup' };
    var p = basis === 'margin' ? cost / (1 - pct / 100) : cost * (1 + pct / 100), profit = p - cost;
    return { valid: true, basis: basis, cost: cost, price: p, profit: profit,
      marginPct: p > 0 ? profit / p * 100 : null, markupPct: cost > 0 ? profit / cost * 100 : null };
  }
  function table(markups) {
    return (markups || [25, 33, 50, 100]).map(function (k) { return { markup: k, margin: markupToMargin(k) }; });
  }
  var api = { markupToMargin: markupToMargin, marginToMarkup: marginToMarkup, price: price, table: table };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MarkupMarginCalc = api;
})(this);
