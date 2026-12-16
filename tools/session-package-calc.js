(function (root) {
  // Session package calculator for trainers, coaches and tutors (an estimate; real clients vary):
  //   price per session = price / sessions in the package
  //   capacity = sessions per week x validity weeks, rounded down to whole sessions (what the client can use before expiry)
  //   the client finishes the package if capacity >= sessions; otherwise sessions at risk = sessions - capacity
  //   used sessions = min(sessions, capacity);  effective price = price / used sessions (what a used session really costs)
  //   best value = the lowest effective price (the first one wins a tie)
  //   monthly sessions = clients x sessions per week x 52 / 12;  monthly revenue = monthly sessions x price per session
  // Money is handled in cents; per-session figures are rounded to the cent.
  var MAX = 5, WPM = 52 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function rc(x) { return Math.round(x + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return x === null ? null : rc(x * 100) / 100; }
  var DEFAULTS = { perWeek: 2, clients: 12, packages: [
    { name: 'Single session', sessions: 1, price: 80, weeks: 1 },
    { name: '5-pack', sessions: 5, price: 360, weeks: 4 },
    { name: '10-pack', sessions: 10, price: 650, weeks: 8 },
    { name: '20-pack', sessions: 20, price: 1200, weeks: 8 },
    { name: '30-pack', sessions: 30, price: 1650, weeks: 12 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], perWeek = num(input.perWeek), clients = num(input.clients), pk = [], list = (input.packages || []).slice(0, MAX), i;
    if (perWeek === null || !(perWeek > 0 && perWeek <= 21)) errors.push('perWeek');
    if (clients === null) clients = 0;
    if (!(clients >= 0 && clients <= 100000 && clients === Math.floor(clients))) errors.push('clients');
    for (i = 0; i < list.length; i++) {
      var p = list[i] || {}, name = blank(p.name) ? '' : String(p.name).trim(), s = num(p.sessions), pr = num(p.price), w = num(p.weeks);
      if (name === '' && s === null && pr === null && w === null) continue; // empty row
      var okS = s !== null && s >= 1 && s <= 1000 && s === Math.floor(s), okW = w !== null && w >= 1 && w <= 260 && w === Math.floor(w), okP = pr !== null && pr >= 0 && pr <= 1e9;
      if (!(okS && okW && okP)) { errors.push('pkg' + (i + 1)); continue; }
      pk.push({ name: name || 'Package ' + (i + 1), sessions: s, price: pr, weeks: w });
    }
    if (!errors.length && !pk.length) errors.push('packages');
    if (errors.length) return { valid: false, errors: errors };
    var monthlySessions = clients * perWeek * WPM, best = -1;
    pk.forEach(function (p, k) {
      var c = rc(p.price * 100), cap = Math.floor(perWeek * p.weeks + 1e-9);
      p.perSession = r2(p.price / p.sessions);
      p.capacity = cap;
      p.finishes = cap >= p.sessions;
      p.used = Math.min(p.sessions, cap);
      p.atRisk = p.sessions - p.used;
      p.atRiskValue = r2(p.atRisk * c / p.sessions / 100);
      p.weeksToFinish = r2(p.sessions / perWeek);
      p.effective = p.used > 0 ? r2(p.price / p.used) : null;
      p.monthlyRevenue = r2(monthlySessions * p.price / p.sessions);
      if (p.effective !== null && (best < 0 || p.effective < pk[best].effective)) best = k;
    });
    pk.forEach(function (p, k) { p.best = k === best; });
    var cheapest = 0; pk.forEach(function (p, k) { if (p.perSession < pk[cheapest].perSession) cheapest = k; });
    return { valid: true, errors: [], perWeek: perWeek, clients: clients, packages: pk, count: pk.length,
      best: best, bestName: best >= 0 ? pk[best].name : null, cheapest: cheapest,
      monthlySessions: r2(monthlySessions), revenue: best >= 0 ? pk[best].monthlyRevenue : null,
      finishing: pk.filter(function (p) { return p.finishes; }).length };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SessionPackageCalc = api;
})(this);
