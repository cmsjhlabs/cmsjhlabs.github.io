(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // cost + price -> profit, margin, markup
  function fromCostPrice(o) {
    var cost = num(o.cost), price = num(o.price), profit = price - cost;
    return { valid: price > 0 && cost >= 0, profit: profit, marginPct: price > 0 ? profit / price * 100 : 0, markupPct: cost > 0 ? profit / cost * 100 : null };
  }
  // cost + target margin % -> price = cost / (1 - m)
  function priceFromMargin(o) {
    var cost = num(o.cost), m = num(o.marginPct) / 100;
    if (!(m < 1) || cost < 0) return { valid: false };
    var price = cost / (1 - m);
    return { valid: true, price: price, profit: price - cost, markupPct: cost > 0 ? (price - cost) / cost * 100 : null };
  }
  // price + target margin % -> max cost = price * (1 - m)
  function maxCostFromMargin(o) {
    var price = num(o.price), m = num(o.marginPct) / 100;
    if (!(m < 1) || price <= 0) return { valid: false };
    var cost = price * (1 - m);
    return { valid: true, cost: cost, profit: price - cost, markupPct: cost > 0 ? (price - cost) / cost * 100 : null };
  }
  function marginToMarkup(m) { return m / (100 - m) * 100; }
  function markupToMargin(k) { return k / (100 + k) * 100; }
  var api = { fromCostPrice: fromCostPrice, priceFromMargin: priceFromMargin, maxCostFromMargin: maxCostFromMargin, marginToMarkup: marginToMarkup, markupToMargin: markupToMargin };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ProfitMarginCalc = api;
})(this);
