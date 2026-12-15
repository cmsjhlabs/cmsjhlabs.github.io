(function (root) {
  // Mileage and per diem reimbursement, in any currency, at rates the user enters (no official rates are built in):
  //   mileage = total distance (km or miles) x rate per km or mile
  //   per diem = daily rate x (full days + first/last days x first/last-day %), where with a % below 100 a trip of 2+ days
  //   has 2 partial days (first and last) and a 1-day trip has 1; at 100% every day is a full day
  //   provided meals: per diem less (breakfasts x breakfast amount + lunches x lunch amount + dinners x dinner amount), never below 0
  //   total = mileage + per diem + other expenses (parking, tolls...); amount due = total - advance (negative = to pay back)
  var MAX = 10, KM_PER_MI = 1.609344;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function isInt(x) { return x >= 0 && Math.abs(x - Math.round(x)) < 1e-9; }
  var DEFAULTS = { unit: 'km', rate: 0.6, trips: [{ name: 'Client visit', distance: 84 }, { name: 'Site inspection', distance: 126 }, { name: 'Airport and back', distance: 52 }],
    days: 4, dailyRate: 80, partialPct: 75, breakfasts: 0, lunches: 1, dinners: 0, dedBreakfast: 15, dedLunch: 18, dedDinner: 30, other: 45, advance: 200 };
  var MONEY = ['rate', 'dailyRate', 'dedBreakfast', 'dedLunch', 'dedDinner', 'other', 'advance'], COUNTS = ['days', 'breakfasts', 'lunches', 'dinners'];
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [], trips = [], unit = input.unit === 'mi' ? 'mi' : 'km';
    MONEY.concat(COUNTS).forEach(function (k) { v[k] = num(input[k]); if (v[k] === null) v[k] = 0; });
    var pp = num(input.partialPct); if (pp === null) pp = 100;
    (input.trips || []).slice(0, MAX).forEach(function (t, i) {
      t = t || {}; var d = num(t.distance);
      if (d === null) return; // empty row (a name alone is ignored)
      if (!(d >= 0)) { errors.push('trip' + (i + 1)); return; }
      trips.push({ row: i + 1, name: String(t.name || '').trim() || 'Trip ' + (i + 1), distance: d });
    });
    MONEY.forEach(function (k) { if (!(v[k] >= 0)) errors.push(k); });
    COUNTS.forEach(function (k) { if (!isInt(v[k])) errors.push(k); });
    if (!(pp >= 0 && pp <= 100)) errors.push('partialPct');
    ['breakfasts', 'lunches', 'dinners'].forEach(function (k) { if (errors.indexOf(k) < 0 && errors.indexOf('days') < 0 && v[k] > v.days) errors.push(k); }); // at most one of each meal a day
    if (errors.length) return { valid: false, errors: errors };
    trips.forEach(function (t) { t.amount = t.distance * v.rate; });
    var distance = trips.reduce(function (s, t) { return s + t.distance; }, 0), mileage = distance * v.rate;
    var partialDays = pp < 100 ? Math.min(v.days, 2) : 0, fullDays = v.days - partialDays;
    var gross = v.dailyRate * (fullDays + partialDays * pp / 100);
    var meals = v.breakfasts * v.dedBreakfast + v.lunches * v.dedLunch + v.dinners * v.dedDinner;
    var perDiem = Math.max(gross - meals, 0), total = mileage + perDiem + v.other;
    return { valid: true, errors: [], unit: unit, rate: v.rate, trips: trips, distance: distance,
      distanceOther: unit === 'km' ? distance / KM_PER_MI : distance * KM_PER_MI, mileage: mileage,
      days: v.days, dailyRate: v.dailyRate, fullDays: fullDays, partialDays: partialDays, partialPct: pp, partialRate: v.dailyRate * pp / 100,
      perDiemGross: gross, mealDeductions: meals, mealsCapped: meals > gross + 1e-9, perDiem: perDiem,
      other: v.other, total: total, advance: v.advance, due: total - v.advance };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, KM_PER_MI: KM_PER_MI, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MileagePerDiemCalc = api;
})(this);
