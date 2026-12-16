(function (root) {
  // Pet sitting and dog walking price calculator (an estimate for planning):
  //   booking quote, per service line: base = price x quantity
  //     extra pets = base x extra-pet surcharge % x (pets - 1)       (the first pet is in the base price)
  //     holiday    = (base + extra pets) x holiday surcharge %       (only when the booking is on a holiday)
  //     line total = base + extra pets + holiday; each amount is rounded to 2 decimals
  //   weekly earnings, from a typical week: earnings = sum of price x times a week (base prices, before costs)
  //     hours = sum of times a week x minutes each (including travel) / 60; effective hourly rate = earnings / hours
  //     yearly = weekly x weeks worked; monthly = yearly / 12
  var MAX = 8, UNITS = ['walk', 'visit', 'night', 'day', 'hour'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r6(x) { return Math.round(x * 1e6) / 1e6; }
  function yes(v) { return v === true || ['true', 'yes', 'y', '1'].indexOf(String(v).trim().toLowerCase()) >= 0; }
  var DEFAULTS = { pets: 2, extraPct: 25, holiday: true, holidayPct: 20, weeksYear: 48, services: [
    { name: 'Dog walk (30 min)', price: 20, unit: 'walk', qty: 5, perWeek: 15, minutes: 40 },
    { name: 'Drop-in visit (30 min)', price: 18, unit: 'visit', qty: 4, perWeek: 10, minutes: 35 },
    { name: 'Overnight stay', price: 60, unit: 'night', qty: 3, perWeek: 2, minutes: 240 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], lines = [];
    var pets = num(input.pets), ex = num(input.extraPct), hp = num(input.holidayPct), wy = num(input.weeksYear), hol = yes(input.holiday);
    if (pets === null) pets = 1; if (ex === null) ex = 0; if (hp === null) hp = 0; if (wy === null) wy = 48;
    if (!(pets >= 1 && pets <= 20 && pets === Math.floor(pets))) errors.push('pets');
    if (!(ex >= 0 && ex <= 500)) errors.push('extraPct');
    if (!(hp >= 0 && hp <= 500)) errors.push('holidayPct');
    if (!(wy >= 1 && wy <= 52)) errors.push('weeksYear');
    (input.services || []).slice(0, MAX).forEach(function (s, i) {
      s = s || {}; var name = blank(s.name) ? '' : String(s.name).trim(), p = num(s.price), q = num(s.qty), w = num(s.perWeek), m = num(s.minutes);
      if (!name && p === null && q === null && w === null && m === null) return;
      var unit = UNITS.indexOf(String(s.unit || '').trim().toLowerCase()) >= 0 ? String(s.unit).trim().toLowerCase() : 'visit';
      if (q === null) q = 0; if (w === null) w = 0;
      if (!(p !== null && p >= 0 && p <= 100000) || !(q >= 0 && q <= 1000) || !(w >= 0 && w <= 200) || !(m === null || (m > 0 && m <= 1440)) || (w > 0 && m === null)) { errors.push('service' + (i + 1)); return; }
      lines.push({ row: i + 1, name: name || 'Service ' + (i + 1), price: p, unit: unit, qty: q, perWeek: w, minutes: m });
    });
    if (!errors.length && !lines.length) errors.push('services');
    if (errors.length) return { valid: false, errors: errors };
    var q = { base: 0, extra: 0, holiday: 0, total: 0, units: 0 }, wk = { earnings: 0, minutes: 0, jobs: 0 };
    lines.forEach(function (l) {
      l.base = r2(l.price * l.qty); l.extra = r2(l.base * ex / 100 * (pets - 1)); l.holiday = hol ? r2((l.base + l.extra) * hp / 100) : 0; l.total = r2(l.base + l.extra + l.holiday);
      l.weekEarnings = r2(l.price * l.perWeek); l.weekMinutes = r6(l.perWeek * (l.minutes || 0)); l.rate = l.perWeek > 0 && l.minutes ? r2(l.price / (l.minutes / 60)) : null;
      q.base += l.base; q.extra += l.extra; q.holiday += l.holiday; q.total += l.total; if (l.qty > 0) q.units++;
      wk.earnings += l.weekEarnings; wk.minutes += l.weekMinutes; wk.jobs += l.perWeek;
    });
    Object.keys(q).forEach(function (k) { if (k !== 'units') q[k] = r2(q[k]); });
    wk.earnings = r2(wk.earnings); wk.minutes = r6(wk.minutes); wk.jobs = r6(wk.jobs); wk.hours = r6(wk.minutes / 60);
    wk.rate = wk.minutes > 0 ? r2(wk.earnings / wk.hours) : null; wk.yearly = r2(wk.earnings * wy); wk.monthly = r2(wk.earnings * wy / 12);
    var best = null, worst = null;
    lines.forEach(function (l) { if (l.rate === null) return; if (!best || l.rate > best.rate) best = l; if (!worst || l.rate < worst.rate) worst = l; });
    return { valid: true, errors: [], lines: lines, count: lines.length, pets: pets, extraPct: ex, holiday: hol, holidayPct: hp, weeksYear: wy, quote: q, week: wk,
      best: best ? best.name : null, worst: worst ? worst.name : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, UNITS: UNITS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetSitCalc = api;
})(this);
