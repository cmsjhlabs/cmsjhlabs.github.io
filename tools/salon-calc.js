(function (root) {
  // Salon commission and service price calculator (an estimate for planning, per week):
  //   service revenue = price x appointments per week;  product cost = product cost per service x appointments
  //   service commission = (revenue, or revenue - product cost) x service commission %
  //   retail commission = stylist's retail sales x retail commission %
  //   salon gross profit = services + retail - product cost - retail stock cost - all commission
  //   revenue per hour = service revenue / (minutes x appointments / 60)
  //   chair-rent alternative for a stylist = services - product cost + retail sales - retail stock cost - other renter costs - chair rent
  //   break-even chair rent = the rent at which renting and commission pay the stylist the same
  var MAX = 12, MAXSTY = 6;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { servicePct: 40, retailPct: 10, base: 'price', retailCostPct: 50, chairRent: 300, renterCosts: 50,
    stylists: [{ name: 'Alex', retail: 200 }, { name: 'Riley', retail: 120 }],
    services: [
      { name: 'Cut and style', stylist: 1, price: 65, minutes: 60, product: 4, perWeek: 12 },
      { name: 'Short cut', stylist: 1, price: 35, minutes: 30, product: 1.5, perWeek: 10 },
      { name: 'Full colour', stylist: 1, price: 120, minutes: 120, product: 18, perWeek: 5 },
      { name: 'Cut and style', stylist: 2, price: 65, minutes: 60, product: 4, perWeek: 10 },
      { name: 'Highlights', stylist: 2, price: 150, minutes: 150, product: 25, perWeek: 4 },
      { name: 'Blow-dry', stylist: 2, price: 40, minutes: 45, product: 2, perWeek: 8 }] };
  var RULES = { servicePct: [0, 100, 0], retailPct: [0, 100, 0], retailCostPct: [0, 100, 0], chairRent: [0, 1e6, 0], renterCosts: [0, 1e6, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, sty = [], svc = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    var base = blank(input.base) ? 'price' : String(input.base).trim().toLowerCase();
    if (base !== 'price' && base !== 'net') errors.push('base');
    var slots = {};
    (input.stylists || []).slice(0, MAXSTY).forEach(function (s, i) {
      s = s || {};
      var name = blank(s.name) ? '' : String(s.name).trim(), rt = num(s.retail);
      if (!name && rt === null) return;
      if (!(rt === null || (rt >= 0 && rt <= 1e6))) { errors.push('stylist' + (i + 1)); return; }
      slots[i + 1] = { slot: i + 1, name: name || 'Stylist ' + (i + 1), retail: rt === null ? 0 : r2(rt) };
    });
    (input.services || []).slice(0, MAX).forEach(function (s, i) {
      s = s || {};
      var name = blank(s.name) ? '' : String(s.name).trim(), st = num(s.stylist), pr = num(s.price), mi = num(s.minutes), pc = num(s.product), pw = num(s.perWeek);
      if (!name && pr === null && mi === null && pc === null && pw === null) return;
      if (st === null) st = 1;
      if (!(st >= 1 && st <= MAXSTY && st === Math.floor(st) && pr !== null && pr >= 0 && pr <= 1e5 && (mi === null || (mi >= 0 && mi <= 1440)) &&
        (pc === null || (pc >= 0 && pc <= 1e5)) && pw !== null && pw >= 0 && pw <= 1000)) { errors.push('service' + (i + 1)); return; }
      if (!slots[st]) slots[st] = { slot: st, name: 'Stylist ' + st, retail: 0 };
      mi = mi === null ? 0 : mi; pc = pc === null ? 0 : pc;
      var revenue = r2(pr * pw), product = r2(pc * pw);
      svc.push({ row: i + 1, name: name || 'Service ' + (i + 1), stylist: st, price: pr, minutes: mi, product: pc, perWeek: pw, revenue: revenue,
        productCost: product, hours: mi * pw / 60, profitPerService: r2(pr - pc), perHour: mi > 0 ? r2(pr / mi * 60) : null });
    });
    if (errors.length) return { valid: false, errors: errors };
    if (!svc.length) return { valid: false, errors: ['services'] };
    var list = Object.keys(slots).map(Number).sort(function (a, b) { return a - b; }).map(function (k) {
      var s = slots[k], mine = svc.filter(function (x) { return x.stylist === k; });
      s.revenue = r2(mine.reduce(function (a, x) { return a + x.revenue; }, 0));
      s.productCost = r2(mine.reduce(function (a, x) { return a + x.productCost; }, 0));
      s.appointments = mine.reduce(function (a, x) { return a + x.perWeek; }, 0);
      s.hours = Math.round(mine.reduce(function (a, x) { return a + x.hours; }, 0) * 100) / 100;
      s.serviceComm = r2((base === 'net' ? s.revenue - s.productCost : s.revenue) * v.servicePct / 100);
      s.retailComm = r2(s.retail * v.retailPct / 100);
      s.commission = r2(s.serviceComm + s.retailComm);
      s.retailCost = r2(s.retail * v.retailCostPct / 100);
      s.perHour = s.hours > 0 ? r2(s.revenue / s.hours) : null;
      s.commPerHour = s.hours > 0 ? r2(s.commission / s.hours) : null;
      var beforeRent = r2(s.revenue - s.productCost + s.retail - s.retailCost - v.renterCosts);
      s.rentEarnings = r2(beforeRent - v.chairRent);
      s.difference = r2(s.rentEarnings - s.commission);
      s.better = s.difference > 0 ? 'rent' : s.difference < 0 ? 'commission' : 'same';
      s.breakEvenRent = r2(beforeRent - s.commission);
      s.salonProfit = r2(s.revenue + s.retail - s.productCost - s.retailCost - s.commission);
      return s;
    });
    var sum = function (k) { return r2(list.reduce(function (a, s) { return a + s[k]; }, 0)); };
    var revenue = sum('revenue'), retail = sum('retail'), productCost = sum('productCost'), retailCost = sum('retailCost'), serviceComm = sum('serviceComm'),
      retailComm = sum('retailComm'), commission = sum('commission'), hours = Math.round(list.reduce(function (a, s) { return a + s.hours; }, 0) * 100) / 100;
    var grossProfit = r2(revenue + retail - productCost - retailCost - commission), sales = r2(revenue + retail);
    return { valid: true, errors: [], base: base, servicePct: v.servicePct, retailPct: v.retailPct, retailCostPct: v.retailCostPct, chairRent: v.chairRent,
      renterCosts: v.renterCosts, services: svc, stylists: list, appointments: list.reduce(function (a, s) { return a + s.appointments; }, 0),
      revenue: revenue, retail: retail, sales: sales, productCost: productCost, retailCost: retailCost, serviceComm: serviceComm, retailComm: retailComm,
      commission: commission, grossProfit: grossProfit, grossMargin: sales > 0 ? r1(grossProfit / sales * 100) : null, hours: hours,
      perHour: hours > 0 ? r2(revenue / hours) : null, avgTicket: list.reduce(function (a, s) { return a + s.appointments; }, 0) > 0 ? r2(revenue / list.reduce(function (a, s) { return a + s.appointments; }, 0)) : null,
      rentIncome: r2(v.chairRent * list.length) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, MAXSTY: MAXSTY, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SalonCalc = api;
})(this);
