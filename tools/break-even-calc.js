(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // fixed costs, price per unit, variable cost per unit, optional target volume
  function breakEven(o) {
    var fixed = num(o.fixed), price = num(o.price), variable = num(o.variable), target = num(o.target);
    var cm = price - variable;
    var r = { contributionMargin: cm, contributionMarginRatio: price > 0 ? cm / price : 0, valid: cm > 0 };
    if (cm > 0) {
      r.units = fixed / cm;
      r.unitsRounded = Math.ceil(r.units - 1e-9);
      r.revenue = r.units * price;
      if (target > 0) {
        r.targetRevenue = target * price;
        r.targetProfit = target * cm - fixed;
        r.marginOfSafetyUnits = target - r.units;
        r.marginOfSafetyPct = (target - r.units) / target;
      }
    }
    return r;
  }
  function totalCost(o, q) { return num(o.fixed) + num(o.variable) * q; }
  function revenue(o, q) { return num(o.price) * q; }
  var api = { breakEven: breakEven, totalCost: totalCost, revenue: revenue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BreakEvenCalc = api;
})(this);
