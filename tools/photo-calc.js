(function (root) {
  // Photography package and booking calculator (up to 8 shoot types; an estimate, not tax advice):
  //   revenue = base price + extras + travel charged;  profit = revenue - expenses
  //   hours = shooting + editing + admin hours per booking;  effective hourly rate = profit / hours
  //   deposit = revenue x deposit % (to the cent);  balance = revenue - deposit
  //   balance due date = shoot date - balance days (never earlier than the booking date, which is flagged);
  //   the deposit is due on the booking date
  //   bookings a month needed to reach the income goal = goal / profit, rounded up (one shoot type at a time)
  //   planned month = sum of (bookings a month x profit); the gap to the goal and the bookings needed at the same mix
  // Money is handled in cents.
  var MAX = 8;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function rc(x) { return Math.round(x + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return rc(x * 100) / 100; }
  function parseDate(s) { // 'YYYY-MM-DD' -> UTC ms, or null
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim()); if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  var DAY = 86400000;
  var DEFAULTS = { admin: 1, depositPct: 30, balanceDays: 14, shootDate: '2027-03-20', bookingDate: '2027-02-01', goal: 5000, shoots: [
    { name: 'Mini session', price: 200, shootHours: 0.5, editHours: 1.5, extras: 0, travel: 0, expenses: 10, bookings: 4 },
    { name: 'Family portraits', price: 450, shootHours: 1.5, editHours: 3, extras: 50, travel: 0, expenses: 30, bookings: 3 },
    { name: 'Wedding day', price: 2400, shootHours: 8, editHours: 14, extras: 300, travel: 100, expenses: 350, bookings: 0.5 },
    { name: 'Headshots', price: 180, shootHours: 0.75, editHours: 1, extras: 0, travel: 0, expenses: 5, bookings: 2 },
    { name: 'Event coverage', price: 500, shootHours: 2, editHours: 2.5, extras: 0, travel: 40, expenses: 20, bookings: 1 },
    { name: 'Product shoot', price: 350, shootHours: 2, editHours: 3, extras: 0, travel: 0, expenses: 15, bookings: 1 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var admin = num(input.admin), dep = num(input.depositPct), bd = num(input.balanceDays), goal = num(input.goal);
    if (admin === null) admin = 0; if (goal === null) goal = 0; if (dep === null) dep = 0; if (bd === null) bd = 0;
    if (!(admin >= 0 && admin <= 100)) errors.push('admin');
    if (!(dep >= 0 && dep <= 100)) errors.push('depositPct');
    if (!(bd >= 0 && bd <= 365 && bd === Math.floor(bd))) errors.push('balanceDays');
    if (!(goal >= 0 && goal <= 1e9)) errors.push('goal');
    var sd = blank(input.shootDate) ? null : parseDate(input.shootDate), bk = blank(input.bookingDate) ? null : parseDate(input.bookingDate);
    if (sd === null) errors.push('shootDate');
    if (!blank(input.bookingDate) && bk === null) errors.push('bookingDate');
    if (errors.length) return { valid: false, errors: errors };
    (input.shoots || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim();
      var pr = num(x.price), sh = num(x.shootHours), eh = num(x.editHours), ex = num(x.extras), tr = num(x.travel), exp = num(x.expenses), b = num(x.bookings);
      if (!name && pr === null && sh === null && eh === null && ex === null && tr === null && exp === null && b === null) return; // an empty row
      if (eh === null) eh = 0; if (ex === null) ex = 0; if (tr === null) tr = 0; if (exp === null) exp = 0; if (b === null) b = 0;
      var ok = pr !== null && pr >= 0 && pr <= 1e9 && sh !== null && sh >= 0 && sh <= 1000 && eh >= 0 && eh <= 1000 && ex >= 0 && ex <= 1e9 && tr >= 0 && tr <= 1e9 && exp >= 0 && exp <= 1e9 && b >= 0 && b <= 1000;
      if (!ok || !(sh + eh + admin > 0)) { errors.push('shoot' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Shoot ' + (i + 1), price: pr, shootHours: sh, editHours: eh, extras: ex, travel: tr, expenses: exp, bookings: b });
    });
    if (!errors.length && !rows.length) errors.push('shoots');
    if (errors.length) return { valid: false, errors: errors };
    var balT = sd - bd * DAY, shortNotice = false;
    if (bk !== null && balT < bk) { balT = bk; shortNotice = true; }
    var goalC = rc(goal * 100), T = { profit: 0, revenue: 0, hours: 0, bookings: 0 }, best = -1;
    rows.forEach(function (s, k) {
      var revC = rc(s.price * 100) + rc(s.extras * 100) + rc(s.travel * 100), profC = revC - rc(s.expenses * 100), depC = rc(revC * dep / 100);
      s.revenue = revC / 100; s.profit = profC / 100; s.hours = s.shootHours + s.editHours + admin;
      s.hourly = r2(profC / 100 / s.hours); s.shootRate = s.shootHours > 0 ? r2(profC / 100 / s.shootHours) : null;
      s.margin = revC > 0 ? Math.round(profC / revC * 1000 + 1e-7) / 10 : null;
      s.deposit = depC / 100; s.balance = (revC - depC) / 100;
      s.needed = profC > 0 ? Math.ceil(goalC / profC - 1e-9) + 0 : null;
      s.neededHours = s.needed === null ? null : r2(s.needed * s.hours);
      s.monthProfit = rc(profC * s.bookings) / 100;
      T.profit += rc(profC * s.bookings); T.revenue += rc(revC * s.bookings); T.hours += s.bookings * s.hours; T.bookings += s.bookings;
      if (best < 0 || s.hourly > rows[best].hourly) best = k;
    });
    rows.forEach(function (s, k) { s.best = k === best; });
    var planned = T.profit / 100;
    return { valid: true, errors: [], admin: admin, depositPct: dep, balanceDays: bd, goal: goal, shoots: rows, count: rows.length,
      shootDate: iso(sd), bookingDate: bk === null ? null : iso(bk), depositDue: bk === null ? 'On booking' : iso(bk), balanceDue: iso(balT), shortNotice: shortNotice,
      best: best, bestName: rows[best].name,
      month: { bookings: r2(T.bookings), revenue: T.revenue / 100, profit: planned, hours: r2(T.hours), hourly: T.hours > 0 ? r2(planned / T.hours) : null,
        gap: r2(planned - goal), met: T.profit >= goalC, mixNeeded: T.profit > 0 ? Math.round(T.bookings * goalC / T.profit * 10 + 1e-7) / 10 : null } };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, parseDate: parseDate, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PhotoCalc = api;
})(this);
