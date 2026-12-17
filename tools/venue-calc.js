(function (root) {
  // Event venue hire quote (an estimate from the figures entered):
  //   room hire at the hourly rate = hours x hourly rate; with a day rate, the room is charged MIN(hours x hourly rate, day rate)
  //   weekend uplift = room hire x weekend uplift % (weekend bookings only);  catering = guests x catering per head
  //   add-ons = sum of up to 8 add-on prices;  fixed fees = cleaning fee + security fee
  //   subtotal = room hire + uplift + catering + add-ons + fixed fees;  discount = subtotal x discount %
  //   tax = (subtotal - discount) x tax %;  total quote = subtotal - discount + tax
  //   deposit = total x deposit %;  balance = total - deposit;  price per guest = total / guests
  //   cancellation refund = amount paid x refund % of the band whose "days or more before the event" is the largest one met
  // Money is rounded to the cent at each step.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var MAX_ADDONS = 8, MAX_BANDS = 5;
  var DEFAULTS = { hourly: 150, dayRate: 1000, hours: 8, weekend: 'weekend', upliftPct: 20, guests: 80, perHead: 45, cleaning: 200, security: 300,
    discountPct: 10, taxPct: 10, depositPct: 25, daysBefore: 45, paid: '',
    addons: [['AV and projector', 250], ['Dance floor', 200], ['Table styling', 150], ['Extra bar staff', 100]].map(function (x) { return { name: x[0], price: x[1] }; }),
    bands: [[90, 100], [30, 50], [0, 0]].map(function (x) { return { days: x[0], pct: x[1] }; }) };
  // [min, max, value used when blank]
  var RULES = { upliftPct: [0, 500, 0], guests: [0, 1e6, 0], perHead: [0, 1e6, 0], cleaning: [0, 1e8, 0], security: [0, 1e8, 0], discountPct: [0, 100, 0], taxPct: [0, 100, 0], depositPct: [0, 100, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, addons = [], bands = [];
    var hourly = num(input.hourly), day = num(input.dayRate), hours = num(input.hours);
    if (hourly !== null && !(hourly >= 0 && hourly <= 1e7)) errors.push('hourly');
    if (day !== null && !(day >= 0 && day <= 1e8)) errors.push('dayRate');
    if (hourly !== null && !(hours !== null && hours > 0 && hours <= 24)) errors.push('hours');
    else if (hours !== null && !(hours > 0 && hours <= 24)) errors.push('hours');
    var weekend = blank(input.weekend) ? 'weekday' : String(input.weekend); if (weekend !== 'weekday' && weekend !== 'weekend') errors.push('weekend');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    if (v.guests !== undefined && v.guests !== Math.floor(v.guests)) errors.push('guests');
    (input.addons || []).slice(0, MAX_ADDONS).forEach(function (a, i) {
      a = a || {}; var p = num(a.price), nm = blank(a.name) ? '' : String(a.name).trim();
      if (p === null) { if (nm) errors.push('addon' + (i + 1)); return; }
      if (!(p >= 0 && p <= 1e8)) { errors.push('addon' + (i + 1)); return; }
      addons.push({ row: i + 1, name: nm || 'Add-on ' + (i + 1), price: c(p) });
    });
    (input.bands || []).slice(0, MAX_BANDS).forEach(function (b, i) {
      b = b || {}; var d = num(b.days), p = num(b.pct);
      if (d === null && p === null) return;
      if (!(d !== null && d >= 0 && d <= 3650 && d === Math.floor(d) && p !== null && p >= 0 && p <= 100)) { errors.push('band' + (i + 1)); return; }
      if (bands.some(function (x) { return x.days === d; })) { errors.push('band' + (i + 1)); return; }
      bands.push({ row: i + 1, days: d, pct: p });
    });
    var daysBefore = num(input.daysBefore); if (daysBefore !== null && !(daysBefore >= 0 && daysBefore <= 3650 && daysBefore === Math.floor(daysBefore))) errors.push('daysBefore');
    var paid = num(input.paid); if (paid !== null && !(paid >= 0 && paid <= 1e9)) errors.push('paid');
    if (!errors.length && hourly === null && day === null) errors.push('room');
    if (errors.length) return { valid: false, errors: errors };
    var byHour = hourly === null ? null : c(hours * hourly), room, usedDay = false;
    if (byHour === null) { room = c(day); usedDay = true; } else if (day !== null && day < byHour) { room = c(day); usedDay = true; } else room = byHour;
    var uplift = weekend === 'weekend' ? c(room * v.upliftPct / 100) : 0, catering = c(v.guests * v.perHead);
    var addonTotal = c(addons.reduce(function (s, a) { return s + a.price; }, 0)), fees = c(v.cleaning + v.security);
    var subtotal = c(room + uplift + catering + addonTotal + fees), discount = c(subtotal * v.discountPct / 100), afterDiscount = c(subtotal - discount);
    var tax = c(afterDiscount * v.taxPct / 100), total = c(afterDiscount + tax), deposit = c(total * v.depositPct / 100), balance = c(total - deposit);
    bands.sort(function (a, b) { return b.days - a.days; });
    function band(d) { for (var i = 0; i < bands.length; i++) if (d >= bands[i].days) return bands[i]; return null; }
    var amountPaid = paid === null ? deposit : paid;
    var table = bands.map(function (b, i) { return { days: b.days, below: i ? bands[i - 1].days : null, pct: b.pct, refundDeposit: c(deposit * b.pct / 100), refundFull: c(total * b.pct / 100) }; });
    var cancel = null;
    if (daysBefore !== null) { var b = band(daysBefore), pct = b ? b.pct : 0, ref = c(amountPaid * pct / 100); cancel = { days: daysBefore, pct: pct, matched: !!b, paid: amountPaid, refund: ref, kept: c(amountPaid - ref) }; }
    return { valid: true, errors: [], byHour: byHour, dayRate: day, usedDay: usedDay, hours: hours, room: room, weekend: weekend === 'weekend', uplift: uplift, roomTotal: c(room + uplift),
      guests: v.guests, catering: catering, addons: addons, addonTotal: addonTotal, cleaning: c(v.cleaning), security: c(v.security), fees: fees, subtotal: subtotal,
      discount: discount, afterDiscount: afterDiscount, tax: tax, total: total, deposit: deposit, balance: balance, perGuest: v.guests > 0 ? c(total / v.guests) : null,
      bands: table, cancel: cancel };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_ADDONS: MAX_ADDONS, MAX_BANDS: MAX_BANDS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VenueCalc = api;
})(this);
