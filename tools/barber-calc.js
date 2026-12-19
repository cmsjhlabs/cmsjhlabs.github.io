(function (root) {
  // Barber shop: chair rent vs commission for one chair, per week (an estimate).
  //   weekly takings = the figure entered, or cuts per day x average cut price x days worked
  //   commission model: barber pay = takings x commission %; shop keeps the rest of the takings
  //   chair rent model: barber keeps all takings and pays the shop a weekly chair rent
  //   retail (both models): the shop sells its products through the barber; product cost = sales x product cost %,
  //     the barber earns retail commission % on product sales
  //   shop profit = takings kept or chair rent + product sales - product cost - retail commission - shop costs per chair
  //   barber take-home = commission or (takings - chair rent), plus retail commission (before the barber's own costs and tax)
  //   break-even takings (both models equal) = chair rent / commission %
  //   revenue per chair hour = (takings + product sales) / (days worked x hours per day)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { cutsPerDay: 12, cutPrice: 30, daysWorked: 5, hoursPerDay: 8, weeklyTakings: '', commissionPct: 50, chairRent: 400,
    productSales: 150, productCostPct: 50, retailCommissionPct: 10, shopCosts: 250 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    var override = !blank(input.weeklyTakings);
    get('cutsPerDay', function (x) { return x >= 0 && x <= 200; }, !override); get('cutPrice', money, !override);
    get('daysWorked', function (x) { return x > 0 && x <= 7; }, true); get('hoursPerDay', function (x) { return x > 0 && x <= 24; }, true);
    get('weeklyTakings', money); get('commissionPct', pct); get('chairRent', money);
    get('productSales', money); get('productCostPct', pct); get('retailCommissionPct', pct); get('shopCosts', money);
    if (errors.length) return { valid: false, errors: errors };
    var computed = v.cutsPerDay * v.cutPrice * v.daysWorked, T = override ? v.weeklyTakings : computed, hours = v.daysWorked * v.hoursPerDay;
    var comm = T * v.commissionPct / 100, prodCost = v.productSales * v.productCostPct / 100, retailComm = v.productSales * v.retailCommissionPct / 100;
    var retailNet = v.productSales - prodCost - retailComm;
    var shopComm = T - comm + retailNet - v.shopCosts, shopRent = v.chairRent + retailNet - v.shopCosts;
    var barberComm = comm + retailComm, barberRent = T - v.chairRent + retailComm;
    var be = v.commissionPct > 0 ? v.chairRent / (v.commissionPct / 100) : null, perCut = v.cutPrice * v.daysWorked;
    return { valid: true, errors: [], inputs: v, takingsFromCuts: !override,
      takings: c(T), cutsPerWeek: c(v.cutsPerDay * v.daysWorked), chairHours: c(hours),
      barberCommission: c(comm), productCost: c(prodCost), retailCommission: c(retailComm), retailNet: c(retailNet),
      shopProfitCommission: c(shopComm), shopProfitRent: c(shopRent), barberCommissionModel: c(barberComm), barberRentModel: c(barberRent),
      shopDifference: c(shopComm - shopRent), betterForShop: Math.abs(shopComm - shopRent) < 0.005 ? 'equal' : (shopComm > shopRent ? 'commission' : 'rent'),
      breakEvenTakings: be === null ? null : c(be), breakEvenCutsPerDay: be === null || perCut <= 0 ? null : c(be / perCut),
      revenuePerChairHour: c((T + v.productSales) / hours), shopPerHourCommission: c(shopComm / hours), shopPerHourRent: c(shopRent / hours),
      barberPerHourCommission: c(barberComm / hours), barberPerHourRent: c(barberRent / hours),
      isShopLossCommission: shopComm < -0.005, isShopLossRent: shopRent < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BarberCalc = api;
})(this);
