(function (root) {
  // Alterations price calculator (an estimate from the figures entered).
  //   up to 6 service lines: qty x standard minutes each, qty x price each, qty x materials each
  //   services = sum of qty x price;  rush surcharge = services x rush %  (materials are not surcharged)
  //   line price = qty x price x (1 + rush %) + qty x materials;  total price = services + rush surcharge + materials
  //   time needed = sum of qty x minutes + fittings x minutes per fitting;  hours = minutes / 60
  //   overhead = (total - materials) x overhead %  (rent, machines, thread, power, cards: as a % of what you charge for labour)
  //   earnings for your time = total - materials - overhead;  effective hourly rate = earnings / hours
  //   price for the target rate = hours x target rate / (1 - overhead %) + materials
  // Money is rounded to the cent.
  var MAX_LINES = 6;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function hm(min) { min = Math.round(min); var h = Math.floor(min / 60), m = min % 60; return h + ' h ' + (m < 10 ? '0' : '') + m + ' min'; }
  var DEFAULTS = { lines: [{ name: 'Trouser hems', qty: 2, minutes: 30, price: 22, materials: 0.5 }, { name: 'Take in dress side seams', qty: 1, minutes: 75, price: 55, materials: 1 },
      { name: 'Replace jacket zip', qty: 1, minutes: 50, price: 38, materials: 6 }, { name: 'Shorten jacket sleeves', qty: 1, minutes: 60, price: 45, materials: 0 },
      { name: '', qty: '', minutes: '', price: '', materials: '' }, { name: '', qty: '', minutes: '', price: '', materials: '' }],
    targetRate: 45, overheadPct: 15, rushPct: 20, fittings: 2, fittingMinutes: 15 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, lines = [];
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    (input.lines || []).slice(0, MAX_LINES).forEach(function (s, i) {
      s = s || {}; if (blank(s.qty) && blank(s.minutes) && blank(s.price) && blank(s.materials)) return;
      var q = num(s.qty), mi = blank(s.minutes) ? 0 : num(s.minutes), p = blank(s.price) ? 0 : num(s.price), ma = blank(s.materials) ? 0 : num(s.materials);
      if (!(q >= 1 && q <= 100 && Math.floor(q) === q) || !(mi >= 0 && mi <= 600) || !(p >= 0 && p <= 1e5) || !(ma >= 0 && ma <= 1e5)) { errors.push('line' + (i + 1)); return; }
      lines.push({ name: String(s.name || '').trim() || 'Service ' + (i + 1), qty: q, minutes: mi, price: p, materials: ma });
    });
    if (!lines.length && !errors.length) errors.push('lines');
    get('targetRate', function (x) { return x > 0 && x <= 1e5; }, true); get('overheadPct', function (x) { return x >= 0 && x < 100; });
    get('rushPct', function (x) { return x >= 0 && x <= 300; }); get('fittings', function (x) { return x >= 0 && x <= 20 && Math.floor(x) === x; });
    get('fittingMinutes', function (x) { return x >= 0 && x <= 240; });
    if (errors.length) return { valid: false, errors: errors };
    var rush = v.rushPct / 100, oh = v.overheadPct / 100, services = 0, materials = 0, lineMinutes = 0;
    lines.forEach(function (l) {
      var sv = l.qty * l.price, mt = l.qty * l.materials, mins = l.qty * l.minutes;
      services += sv; materials += mt; lineMinutes += mins;
      l.services = c(sv); l.rush = c(sv * rush); l.materialsTotal = c(mt); l.total = c(sv * (1 + rush) + mt); l.lineMinutes = mins;
      l.ratePerHour = mins > 0 ? c(sv * (1 + rush) * (1 - oh) / (mins / 60)) : null;
    });
    var rushAmt = services * rush, total = services + rushAmt + materials, fitMin = v.fittings * v.fittingMinutes, minutes = lineMinutes + fitMin, hours = minutes / 60;
    var overhead = (total - materials) * oh, earnings = total - materials - overhead, eff = hours > 0 ? earnings / hours : null;
    var target = hours * v.targetRate / (1 - oh) + materials;
    return { valid: true, errors: [], inputs: v, lines: lines, services: c(services), rush: c(rushAmt), materials: c(materials), total: c(total),
      lineMinutes: lineMinutes, fittingMinutes: fitMin, minutes: minutes, hours: c(hours), timeText: hm(minutes),
      overhead: c(overhead), costs: c(materials + overhead), earnings: c(earnings), isLoss: earnings < -0.005,
      effectiveRate: eff === null ? null : c(eff), rateGap: eff === null ? null : c(eff - v.targetRate), meetsTarget: eff !== null && eff >= v.targetRate - 0.005,
      targetTotal: c(target), targetGap: c(target - total) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_LINES: MAX_LINES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AlterCalc = api;
})(this);
