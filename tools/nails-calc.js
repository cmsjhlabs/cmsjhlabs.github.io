(function (root) {
  // Nail salon: cost, margin and target price per service and technician pay (an estimate).
  //   hours = service minutes / 60; show rate = 1 - no-show %
  //   no-shows: booked slots that are not used still carry station overhead (and hourly pay), so those are divided by the show rate
  //   technician pay per completed service = price x commission %  (commission)  or  hourly rate x hours / show rate  (hourly)
  //   overhead per completed service = station overhead per hour x hours / show rate
  //   card fee = price x card fee %
  //   cost per service = product + technician pay + overhead + card fee; margin = price - cost
  //   price for target margin = (product + overhead + hourly pay) / (1 - card % - commission % - target %)
  //   margin per technician hour = margin / hours (per booked hour = x show rate)
  //   monthly profit per technician = margin x completed services per month
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { serviceMinutes: 60, price: 50, productCost: 4, payMode: 'commission', commissionPct: 40, hourlyRate: 25,
    overheadPerHour: 9, cardFeePct: 2, noShowPct: 10, targetPct: 35, servicesPerMonth: 120 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x < 100; };
    get('serviceMinutes', function (x) { return x > 0 && x <= 1440; }, true); get('price', function (x) { return x > 0 && x <= 1e6; }, true); get('productCost', money);
    v.payMode = input.payMode === 'hourly' ? 'hourly' : 'commission';
    get('commissionPct', pct); get('hourlyRate', money); get('overheadPerHour', money); get('cardFeePct', pct); get('noShowPct', function (x) { return x >= 0 && x < 100; });
    get('targetPct', pct); get('servicesPerMonth', function (x) { return x >= 0 && x <= 10000; });
    if (!errors.length) {
      var used = (v.cardFeePct + (v.payMode === 'commission' ? v.commissionPct : 0) + v.targetPct);
      if (used >= 100) errors.push('targetPct');
    }
    if (errors.length) return { valid: false, errors: errors };
    var h = v.serviceMinutes / 60, show = 1 - v.noShowPct / 100;
    var hourlyPay = v.payMode === 'hourly' ? v.hourlyRate * h / show : 0, pay = v.payMode === 'commission' ? v.price * v.commissionPct / 100 : hourlyPay;
    var overhead = v.overheadPerHour * h / show, card = v.price * v.cardFeePct / 100;
    var cost = v.productCost + pay + overhead + card, margin = v.price - cost;
    var denom = 1 - (v.cardFeePct + (v.payMode === 'commission' ? v.commissionPct : 0) + v.targetPct) / 100;
    var need = (v.productCost + overhead + hourlyPay) / denom;
    return { valid: true, errors: [], inputs: v, hours: c(h), showRatePct: c(show * 100),
      techPay: c(pay), overhead: c(overhead), cardFee: c(card), costPerService: c(cost), margin: c(margin), marginPct: c(margin / v.price * 100),
      priceForTarget: c(need), priceGap: c(need - v.price), meetsTarget: margin / v.price * 100 >= v.targetPct - 1e-9,
      marginPerHour: c(margin / h), marginPerBookedHour: c(margin / h * show), techPayPerHour: c(pay / h),
      monthlyProfit: c(margin * v.servicesPerMonth), monthlyTechPay: c(pay * v.servicesPerMonth), monthlyRevenue: c(v.price * v.servicesPerMonth),
      monthlyHours: c(h * v.servicesPerMonth), isLoss: margin < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NailsCalc = api;
})(this);
