(function (root) {
  // Warranty expiry calculator (an estimate for planning; the warranty terms themselves decide what is covered):
  //   end date = purchase date + (warranty months + extended months), with month-end handling like Excel's EDATE:
  //     the same day of the month, or the last day of the month when that day does not exist (31 Jan + 1 month = 28 or 29 Feb)
  //   days left = end date - as-of date; Expired when days left < 0, Expiring soon when 0 to the reminder window, else Active
  //   remind on = end date - reminder window days
  //   value still under warranty = sum of prices of items that are not expired; the expiring-soon list is sorted by days left
  var MAX = 25, DAY = 86400000;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function date(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v == null ? '' : v).trim()); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function edate(t, months) { // like Excel EDATE: add whole months, clamp to the last day of the target month
    var d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() + months, day = d.getUTCDate();
    var ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12, last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return Date.UTC(ty, tm, Math.min(day, last));
  }
  var DEFAULTS = { asOf: '2026-12-17', window: 60, items: [
    { name: 'Fridge freezer', purchased: '2023-03-15', months: 24, extended: 36, price: 1450 },
    { name: 'Laptop', purchased: '2025-01-31', months: 24, extended: 0, price: 1200 },
    { name: 'Washing machine', purchased: '2024-11-30', months: 24, extended: 12, price: 780 },
    { name: 'Television', purchased: '2024-02-29', months: 12, extended: 12, price: 950 },
    { name: 'Phone', purchased: '2025-12-31', months: 12, extended: 0, price: 900 },
    { name: 'Cordless vacuum', purchased: '2024-08-31', months: 24, extended: 0, price: 350 },
    { name: 'Coffee machine', purchased: '2025-02-28', months: 24, extended: 0, price: 300 },
    { name: 'Microwave', purchased: '2026-09-30', months: 12, extended: 0, price: 180 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], items = [], as = date(input.asOf), win = num(input.window);
    if (win === null) win = 30;
    if (as === null) errors.push('asOf');
    if (!(win >= 0 && win <= 3650 && win === Math.floor(win))) errors.push('window');
    (input.items || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), pd = date(x.purchased), mo = num(x.months), ex = num(x.extended), pr = num(x.price);
      if (!name && blank(x.purchased) && mo === null && ex === null && pr === null) return;
      if (ex === null) ex = 0;
      if (pd === null || !(mo !== null && mo >= 0 && mo <= 600 && mo === Math.floor(mo)) || !(ex >= 0 && ex <= 600 && ex === Math.floor(ex)) || mo + ex < 1 || !(pr === null || (pr >= 0 && pr <= 1e9))) { errors.push('item' + (i + 1)); return; }
      items.push({ row: i + 1, name: name || 'Item ' + (i + 1), purchased: iso(pd), pt: pd, months: mo, extended: ex, price: pr });
    });
    if (!errors.length && !items.length) errors.push('items');
    if (errors.length) return { valid: false, errors: errors };
    var res = { expired: 0, soon: 0, active: 0, valueCovered: 0, valueSoon: 0, valueExpired: 0, valueTotal: 0 };
    items.forEach(function (it) {
      var end = edate(it.pt, it.months + it.extended); it.total = it.months + it.extended; it.end = iso(end); it.daysLeft = Math.round((end - as) / DAY);
      it.remind = iso(end - win * DAY); it.status = it.daysLeft < 0 ? 'Expired' : it.daysLeft <= win ? 'Expiring soon' : 'Active';
      var p = it.price || 0; res.valueTotal += p;
      if (it.status === 'Expired') { res.expired++; res.valueExpired += p; } else { res.valueCovered += p; if (it.status === 'Active') res.active++; else { res.soon++; res.valueSoon += p; } }
      delete it.pt;
    });
    ['valueCovered', 'valueSoon', 'valueExpired', 'valueTotal'].forEach(function (k) { res[k] = r2(res[k]); });
    var bySoon = function (a, b) { return a.daysLeft - b.daysLeft || a.row - b.row; };
    var live = items.filter(function (it) { return it.status !== 'Expired'; }).sort(bySoon);
    res.valid = true; res.errors = []; res.items = items; res.count = items.length; res.asOf = iso(as); res.window = win;
    res.soonList = live.filter(function (it) { return it.status === 'Expiring soon'; });
    res.sorted = live.concat(items.filter(function (it) { return it.status === 'Expired'; }).sort(function (a, b) { return b.daysLeft - a.daysLeft || a.row - b.row; }));
    res.next = live.length ? live[0] : null;
    return res;
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, date: date, edate: edate, iso: iso, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WarrantyCalc = api;
})(this);
