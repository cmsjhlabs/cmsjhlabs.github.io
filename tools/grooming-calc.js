(function (root) {
  // Dog grooming price, groomer pay and salon profit (an estimate from the figures entered).
  //   sizes S, M, L and XL each have a price, minutes and a share of appointments (the mix is scaled to 100%)
  //   average price and minutes = sum of mix share x size figure;  add-ons per groom = attach rate % x add-on price
  //   revenue per groom = average price + add-ons (tips go to the groomer and are not revenue)
  //   groomer pay per groom = commission % x revenue per groom, or hourly rate x paid hours a day / grooms a day
  //   profit per groom = revenue - groomer pay - products;  monthly grooms = grooms a day x working days
  //   monthly profit = monthly grooms x profit per groom - rent - other fixed costs
  //   revenue per grooming hour = revenue per groom / (average minutes / 60)
  //   break-even grooms a day = fixed costs / profit per groom / working days
  //   price for a target hourly revenue: each size = target x minutes / 60 - add-ons per groom
  // Money is rounded to the cent and percentages to 2 decimals.
  var SIZES = ['Small', 'Medium', 'Large', 'Extra large'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { sizes: [{ price: 60, mins: 60, mix: 30 }, { price: 75, mins: 90, mix: 40 }, { price: 95, mins: 120, mix: 20 }, { price: 120, mins: 150, mix: 10 }],
    groomsPerDay: 6, attachPct: 40, addonPrice: 15, tip: 8, payMode: 'commission', commissionPct: 50, hourlyRate: 25, paidHours: 8,
    products: 4, rent: 2000, fixedCosts: 1000, workDays: 22, targetHourly: 65 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    var sz = [], sin = input.sizes || [];
    for (var i = 0; i < 4; i++) {
      var s = sin[i] || {}, pr = num(s.price), mn = num(s.mins), mx = num(s.mix);
      if (pr === null && mn === null && mx === null) continue;
      if (pr === null || !money(pr) || mn === null || !(mn > 0 && mn <= 1440) || (mx !== null && !pct(mx))) { errors.push('size' + (i + 1)); continue; }
      sz.push({ n: i, name: SIZES[i], price: pr, mins: mn, mix: mx === null ? 0 : mx });
    }
    if (!sz.length && !errors.length) errors.push('sizes');
    var mixTotal = sz.reduce(function (a, s) { return a + s.mix; }, 0);
    if (sz.length && !errors.length && !(mixTotal > 0)) errors.push('mix');
    get('groomsPerDay', function (x) { return x > 0 && x <= 500; }, true);
    get('attachPct', pct); get('addonPrice', money); get('tip', money);
    var mode = input.payMode === 'hourly' ? 'hourly' : 'commission'; v.payMode = mode;
    if (mode === 'commission') get('commissionPct', pct); else { get('hourlyRate', money); get('paidHours', function (x) { return x >= 0 && x <= 24 * 10; }); }
    get('products', money); get('rent', money); get('fixedCosts', money);
    get('workDays', function (x) { return x >= 1 && x <= 31; }, true);
    var th = num(input.targetHourly); if (th !== null && !money(th)) errors.push('targetHourly');
    if (errors.length) return { valid: false, errors: errors };
    var avgPrice = 0, avgMins = 0;
    sz.forEach(function (s) { s.share = s.mix / mixTotal; avgPrice += s.share * s.price; avgMins += s.share * s.mins; });
    var addon = v.attachPct / 100 * v.addonPrice, rev = avgPrice + addon, hrs = avgMins / 60;
    var pay = mode === 'commission' ? rev * v.commissionPct / 100 : v.hourlyRate * v.paidHours / v.groomsPerDay;
    var perGroom = rev - pay - v.products, grooms = v.groomsPerDay * v.workDays, fixed = v.rent + v.fixedCosts;
    var revenue = grooms * rev, contribution = grooms * perGroom, profit = contribution - fixed;
    var target = null;
    if (th !== null && th > 0) {
      var need = th * hrs - addon;
      target = { hourly: th, revenuePerGroom: c(th * hrs), avgPrice: c(need), changePct: avgPrice > 0 ? c((need / avgPrice - 1) * 100) : null };
    }
    var rows = sz.map(function (s) {
      var r = s.price + addon, p = mode === 'commission' ? r * v.commissionPct / 100 : pay;
      return { name: s.name, price: s.price, mins: s.mins, sharePct: c(s.share * 100), revenue: c(r), perHour: c(r / (s.mins / 60)),
        pay: c(p), profit: c(r - p - v.products), grooms: c(grooms * s.share), targetPrice: target ? c(th * s.mins / 60 - addon) : null };
    });
    return { valid: true, errors: [], inputs: v, rows: rows, mixTotal: mixTotal, mixScaled: Math.abs(mixTotal - 100) > 1e-9,
      avgPrice: c(avgPrice), avgMins: c(avgMins), addonPerGroom: c(addon), revenuePerGroom: c(rev), revenuePerHour: c(rev / hrs),
      payPerGroom: c(pay), payWithTips: c(pay + v.tip), groomerDay: c((pay + v.tip) * v.groomsPerDay), groomingHoursDay: c(hrs * v.groomsPerDay),
      profitPerGroom: c(perGroom), grooms: grooms, revenue: c(revenue), payMonth: c(grooms * pay), productsMonth: c(grooms * v.products), fixed: c(fixed),
      profit: c(profit), marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < 0, profitAfterFixedPerGroom: c(profit / grooms),
      breakEvenPerDay: perGroom > 0 ? c(fixed / perGroom / v.workDays) : null, target: target };
  }
  var api = { DEFAULTS: DEFAULTS, SIZES: SIZES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GroomingCalc = api;
})(this);
