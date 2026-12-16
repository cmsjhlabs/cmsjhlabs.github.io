(function (root) {
  // Tip pool split for one shift or pay period:
  //   card fee       = card tips x card fee %                          (rounded to the cent)
  //   pool           = cash tips + card tips - card fee
  //   weight         = hours            (method 'hours')
  //                  = points x hours   (method 'points': role points, a blank point value counts as 1)
  //                  = 1                (method 'equal')
  //   exact share    = pool x weight / total weight
  //   paid share     = exact share rounded DOWN to the cent, so the payout never exceeds the pool
  //   remainder      = pool - sum of paid shares (a few cents to carry forward or hand out by hand)
  //   tips per hour  = paid share / hours
  // Money is handled in whole cents so totals add up exactly.
  var MAX = 20;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { cashTips: 640, cardTips: 1860, feePct: 2.5, method: 'points', staff: [
    { name: 'Ana', role: 'Server', points: 1, hours: 8 }, { name: 'Ben', role: 'Server', points: 1, hours: 6.5 },
    { name: 'Chloe', role: 'Bartender', points: 1, hours: 7 }, { name: 'Dev', role: 'Busser', points: 0.5, hours: 6 },
    { name: 'Eli', role: 'Host', points: 0.5, hours: 5 }, { name: 'Fran', role: 'Food runner', points: 0.75, hours: 4 }] };
  var METHODS = { hours: 'by hours worked', points: 'by points x hours', equal: 'equally' };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], method = input.method || 'points';
    var cash = num(input.cashTips), card = num(input.cardTips), fee = num(input.feePct);
    if (cash === null) cash = 0; if (card === null) card = 0; if (fee === null) fee = 0;
    if (!(cash >= 0)) errors.push('cashTips');
    if (!(card >= 0)) errors.push('cardTips');
    if (!(fee >= 0 && fee <= 100)) errors.push('feePct');
    if (!METHODS[method]) errors.push('method');
    (input.staff || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var p = num(x.points), h = num(x.hours), name = String(x.name || '').trim();
      if (!name && p === null && h === null) return; // empty row (a role on its own is ignored)
      if (p === null) p = 1; if (h === null) h = 0;
      if (!(p >= 0) || !(h >= 0) || h > 1000) { errors.push('person' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Person ' + (i + 1), role: String(x.role || '').trim(), points: p, hours: h });
    });
    if (!errors.length && !rows.length) errors.push('staff');
    var poolC = 0, feeC = 0;
    if (!errors.length) {
      feeC = cents(card * fee / 100); poolC = cents(cash) + cents(card) - feeC;
      if (!(poolC > 0)) errors.push('pool');
    }
    var W = 0;
    if (!errors.length) {
      rows.forEach(function (r) { r.weight = method === 'hours' ? r.hours : method === 'points' ? r.points * r.hours : 1; W += r.weight; });
      if (!(W > 0)) errors.push(method === 'hours' ? 'hours' : 'pointHours');
    }
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var paid = 0, hours = 0;
    rows.forEach(function (r) {
      var exact = poolC * r.weight / W, s = Math.floor(exact + 1e-7);
      r.exact = exact / 100; r.share = s / 100; r.pct = r.weight / W * 100; r.perHour = r.hours > 0 ? s / 100 / r.hours : null;
      paid += s; hours += r.hours;
    });
    var top = rows.slice().sort(function (a, b) { return b.share - a.share || a.row - b.row; })[0];
    return { valid: true, errors: [], method: method, methodLabel: METHODS[method], cashTips: cents(cash) / 100, cardTips: cents(card) / 100, feePct: fee,
      fee: feeC / 100, pool: poolC / 100, staff: rows, count: rows.length, totalWeight: W, totalHours: hours,
      paid: paid / 100, remainder: (poolC - paid) / 100, poolPerHour: hours > 0 ? poolC / 100 / hours : null,
      perUnit: poolC / 100 / W, top: top.name };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, METHODS: METHODS, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TipPoolCalc = api;
})(this);
