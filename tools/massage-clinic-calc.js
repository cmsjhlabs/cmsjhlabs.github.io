(function (root) {
  // Massage therapist pay and clinic margin (business figures only; an estimate from the figures entered). Weekly figures, monthly = weekly x 52 / 12.
  //   booked sessions = sum of sessions per week;  booked value = sum of sessions x price;  booked minutes = sum of sessions x minutes
  //   service revenue = booked value x (1 - cancellation %);  late-cancel fees = booked value x cancellation % x recovered %
  //   attended minutes = booked minutes x (1 - cancellation %);  room utilisation = attended minutes / (therapist hours x 60)
  //   therapist pay:  % model = service revenue x pay %;  hourly model = therapist hours x hourly rate;  contractor = 0 (pays room rent instead)
  //   clinic revenue = service revenue + late-cancel fees + product sales  (contractor: room rent + product sales)
  //   clinic profit = clinic revenue - therapist pay - product cost (sales x (1 - product margin %)) - fixed costs per week (monthly x 12 / 52)
  //   clinic margin = clinic profit / clinic revenue
  //   revenue per therapist hour = (service revenue + late-cancel fees) / therapist hours
  //   break-even sessions per week (% and hourly models) = (fixed costs per week + fixed pay - product margin) / contribution per booked session, rounded up
  //   contractor model: room rent per week needed to break even = fixed costs per week - product margin
  //     contribution per booked session = average price x ((1 - cancellation %) x (1 - pay %) + cancellation % x recovered %)
  // Money is rounded to the cent.
  var MAX_SERVICES = 4, MODELS = ['percent', 'hourly', 'contractor'], WPM = 52 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { payModel: 'percent', payPct: 45, payHourly: 34, roomRent: 450, therapistHours: 32,
    productSales: 150, productMarginPct: 45, cancelPct: 8, recoveredPct: 50, fixedMonthly: 3200,
    services: [{ name: '60-minute relaxation massage', price: 95, minutes: 60, sessions: 14 }, { name: '90-minute remedial massage', price: 135, minutes: 90, sessions: 6 },
      { name: '30-minute remedial massage', price: 60, minutes: 30, sessions: 4 }, { name: '75-minute hot stone massage', price: 120, minutes: 75, sessions: 2 }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    v.payModel = MODELS.indexOf(input.payModel) >= 0 ? input.payModel : (blank(input.payModel) ? 'percent' : (errors.push('payModel'), 'percent'));
    get('payPct', pct); get('payHourly', money); get('roomRent', money);
    get('therapistHours', function (x) { return x > 0 && x <= 168; }, true);
    get('productSales', money); get('productMarginPct', pct); get('cancelPct', function (x) { return x >= 0 && x < 100; }); get('recoveredPct', pct);
    get('fixedMonthly', money);
    var services = [];
    (input.services || []).slice(0, MAX_SERVICES).forEach(function (s, i) {
      s = s || {}; if (blank(s.price) && blank(s.minutes) && blank(s.sessions)) return;
      var p = num(s.price), m = num(s.minutes), n = num(s.sessions);
      if (p === null || !(p >= 0 && p <= 1e6) || m === null || !(m > 0 && m <= 600) || n === null || !(n >= 0 && n <= 1000)) { errors.push('service' + (i + 1)); return; }
      services.push({ name: String(s.name || '').trim() || 'Service ' + (i + 1), price: p, minutes: m, sessions: n, value: c(p * n), perHour: c(p / m * 60) });
    });
    if (!errors.length && !services.some(function (s) { return s.sessions > 0; })) errors.push('services');
    if (errors.length) return { valid: false, errors: errors };
    var booked = 0, value = 0, minutes = 0; services.forEach(function (s) { booked += s.sessions; value += s.sessions * s.price; minutes += s.sessions * s.minutes; });
    var cx = v.cancelPct / 100, rec = v.recoveredPct / 100;
    var service = value * (1 - cx), fees = value * cx * rec, attendedMin = minutes * (1 - cx), therapistRevenue = service + fees;
    var model = v.payModel, pay = model === 'percent' ? service * v.payPct / 100 : model === 'hourly' ? v.therapistHours * v.payHourly : 0;
    var revenue = model === 'contractor' ? v.roomRent + v.productSales : therapistRevenue + v.productSales;
    var productMargin = v.productSales * v.productMarginPct / 100, productCost = v.productSales - productMargin, fixedWeekly = v.fixedMonthly / WPM;
    var profit = revenue - pay - productCost - fixedWeekly, avg = booked > 0 ? value / booked : 0, be = null, beExact = null;
    if (model !== 'contractor') {
      var contrib = avg * ((1 - cx) * (1 - (model === 'percent' ? v.payPct / 100 : 0)) + cx * rec);
      var fixedNeed = fixedWeekly + (model === 'hourly' ? pay : 0) - productMargin;
      if (fixedNeed <= 0) { be = 0; beExact = 0; } else if (contrib > 0) { beExact = fixedNeed / contrib; be = Math.ceil(beExact - 1e-9); }
    }
    var w = function (x) { return c(x * WPM); };
    return { valid: true, errors: [], inputs: v, services: services, model: model,
      bookedSessions: c(booked), attendedSessions: c(booked * (1 - cx)), bookedValue: c(value), lostToCancellations: c(value * cx),
      serviceRevenue: c(service), lateFees: c(fees), therapistRevenue: c(therapistRevenue), productMargin: c(productMargin), productCost: c(productCost),
      weekly: { revenue: c(revenue), pay: c(pay), profit: c(profit), fixed: c(fixedWeekly) },
      monthly: { revenue: w(revenue), pay: w(pay), profit: w(profit), productCost: w(productCost), fixed: c(v.fixedMonthly) },
      therapistKeeps: model === 'contractor' ? c(therapistRevenue - v.roomRent) : c(pay), therapistPerHour: c((model === 'contractor' ? therapistRevenue - v.roomRent : pay) / v.therapistHours),
      isLoss: profit < -0.005, marginPct: revenue > 0 ? c(profit / revenue * 100) : null,
      revenuePerHour: c(therapistRevenue / v.therapistHours), bookedHours: c(minutes / 60), attendedHours: c(attendedMin / 60),
      utilisationPct: c(attendedMin / (v.therapistHours * 60) * 100), overbooked: attendedMin > v.therapistHours * 60 + 1e-9,
      averagePrice: c(avg), breakEvenRent: c(Math.max(0, fixedWeekly - productMargin)), breakEvenSessions: be, breakEvenExact: beExact === null ? null : c(beExact) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_SERVICES: MAX_SERVICES, MODELS: MODELS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MassageClinicCalc = api;
})(this);
