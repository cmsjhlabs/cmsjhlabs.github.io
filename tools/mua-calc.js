(function (root) {
  // Bridal makeup party price and profit (an estimate from the figures entered).
  //   up to 5 service lines: faces x price, faces x minutes;  services = sum of faces x price
  //   travel charged = km x charge per km;  travel cost = km x your vehicle cost per km
  //   early-start surcharge applies when the start time is before the early-start cut-off
  //   total price = services + trial + travel charged + early-start surcharge
  //   assistant pay: per face = faces done by assistants x pay per face;
  //                  % = pay % x average service price per face x faces done by assistants
  //   kit = faces x kit cost per face;  costs = assistant pay + kit + travel cost;  profit = price - costs
  //   time plan: artists = 1 + assistants; minutes per artist = total face minutes / artists (rounded up); finish = start + minutes per artist
  //   your hours = minutes per artist / 60 + trial minutes / 60 + travel hours;  profit per hour = profit / your hours
  //   deposit = price x deposit %;  balance = price - deposit
  // Money is rounded to the cent.
  var MAX_SERVICES = 5;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function parseTime(s) { var m = /^\s*(\d{1,2})[:.](\d{2})\s*$/.exec(String(s == null ? '' : s)); if (!m) return null; var h = +m[1], mi = +m[2]; return h < 24 && mi < 60 ? h * 60 + mi : null; }
  function fmtTime(min) { min = ((Math.round(min) % 1440) + 1440) % 1440; var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  var DEFAULTS = { services: [{ name: 'Bride', faces: 1, price: 250, minutes: 75 }, { name: 'Bridesmaids', faces: 4, price: 120, minutes: 45 },
      { name: 'Mothers of the couple', faces: 2, price: 110, minutes: 45 }, { name: 'Flower girl', faces: 1, price: 40, minutes: 15 }, { name: '', faces: '', price: '', minutes: '' }],
    trialPrice: 150, trialMinutes: 90, travelKm: 40, kmRate: 0.9, kmCost: 0.6, travelHours: 1, startTime: '06:30', earlyBefore: '07:00', earlyFee: 80,
    assistants: 1, assistantFaces: 3, payModel: 'face', payPct: 40, payPerFace: 50, kitPerFace: 8, depositPct: 30 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, whole = function (max) { return function (x) { return x >= 0 && x <= max && Math.floor(x) === x; }; };
    var lines = [];
    (input.services || []).slice(0, MAX_SERVICES).forEach(function (s, i) {
      s = s || {}; if (blank(s.faces) && blank(s.price) && blank(s.minutes)) return;
      var f = num(s.faces), p = blank(s.price) ? 0 : num(s.price), mi = blank(s.minutes) ? 0 : num(s.minutes);
      if (!(f >= 1 && f <= 100 && Math.floor(f) === f) || !(p >= 0 && p <= 1e6) || !(mi >= 0 && mi <= 600)) { errors.push('service' + (i + 1)); return; }
      lines.push({ name: String(s.name || '').trim() || 'Service ' + (i + 1), faces: f, price: p, minutes: mi, total: c(f * p), totalMinutes: f * mi });
    });
    get('trialPrice', money); get('trialMinutes', function (x) { return x >= 0 && x <= 600; }); get('travelKm', function (x) { return x >= 0 && x <= 1e5; });
    get('kmRate', money); get('kmCost', money); get('travelHours', function (x) { return x >= 0 && x <= 48; }); get('earlyFee', money);
    get('assistants', whole(10)); get('assistantFaces', whole(1000)); get('payPct', function (x) { return x >= 0 && x <= 100; }); get('payPerFace', money);
    get('kitPerFace', money); get('depositPct', function (x) { return x >= 0 && x <= 100; });
    var payModel = input.payModel || 'face'; if (payModel !== 'face' && payModel !== 'pct') errors.push('payModel');
    var start = parseTime(input.startTime); if (start === null) errors.push('startTime');
    var early = blank(input.earlyBefore) ? null : parseTime(input.earlyBefore); if (!blank(input.earlyBefore) && early === null) errors.push('earlyBefore');
    if (!errors.length && !lines.length) errors.push('services');
    var faces = 0, services = 0, minutes = 0; lines.forEach(function (l) { faces += l.faces; services += l.faces * l.price; minutes += l.totalMinutes; });
    if (!errors.length && v.assistantFaces > faces) errors.push('assistantFaces');
    if (!errors.length && v.assistantFaces > 0 && v.assistants < 1) errors.push('assistants');
    if (errors.length) return { valid: false, errors: errors };
    var earlyApplies = early !== null && start < early && v.earlyFee > 0, earlyCharge = earlyApplies ? v.earlyFee : 0;
    var travelCharge = v.travelKm * v.kmRate, travelCost = v.travelKm * v.kmCost, price = services + v.trialPrice + travelCharge + earlyCharge;
    var avgFace = faces > 0 ? services / faces : 0, pay = payModel === 'face' ? v.assistantFaces * v.payPerFace : v.payPct / 100 * avgFace * v.assistantFaces;
    var kit = faces * v.kitPerFace, costs = pay + kit + travelCost, profit = price - costs;
    var artists = 1 + v.assistants, perArtist = Math.ceil(minutes / artists - 1e-9), hours = perArtist / 60 + v.trialMinutes / 60 + v.travelHours;
    var deposit = c(price) * v.depositPct / 100;
    return { valid: true, errors: [], inputs: v, payModel: payModel, lines: lines, faces: faces, services: c(services), avgPerFace: c(avgFace), travelCharge: c(travelCharge), travelCost: c(travelCost),
      earlyApplies: earlyApplies, earlyCharge: c(earlyCharge), price: c(price), assistantPay: c(pay), kit: c(kit), costs: c(costs), profit: c(profit), isLoss: profit < -0.005,
      marginPct: price > 0 ? c(profit / price * 100) : null, artists: artists, totalMinutes: minutes, minutesPerArtist: perArtist, start: fmtTime(start), finish: fmtTime(start + perArtist),
      hours: c(hours), profitPerHour: hours > 0 ? c(profit / hours) : null, deposit: c(deposit), balance: c(c(price) - deposit) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_SERVICES: MAX_SERVICES, num: num, parseTime: parseTime, fmtTime: fmtTime, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MuaCalc = api;
})(this);
