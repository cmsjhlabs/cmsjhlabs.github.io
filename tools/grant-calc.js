(function (root) {
  // Grant funding gap calculator for nonprofits (up to 20 pending applications; an estimate, not financial advice):
  //   weighted pipeline = sum of (amount x chance %), to the cent;  funding gap = target - secured (never below 0)
  //   gap after the pipeline = target - secured - weighted pipeline (never below 0);  coverage = (secured + weighted) / target
  //   expected value of one more application = average ask x success rate (average ask blank = mean of the amounts entered,
  //   success rate blank = mean of the chances entered);  more applications needed = gap after the pipeline / that value, rounded up
  //   due soon = applications with a deadline from today up to today + N days inclusive, soonest first
  var MAX = 20, DAY = 86400000;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function rc(x) { return Math.round(x + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return rc(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim()); if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
  }
  var DEFAULTS = { target: 250000, secured: 120000, avgAsk: 25000, successRate: 30, today: '2027-01-11', windowDays: 30, apps: [
    { name: 'Community foundation', amount: 40000, chance: 40, deadline: '2027-01-25' },
    { name: 'State arts council', amount: 25000, chance: 30, deadline: '2027-02-05' },
    { name: 'Family trust', amount: 15000, chance: 50, deadline: '2027-01-15' },
    { name: 'Health fund', amount: 60000, chance: 20, deadline: '2027-03-01' },
    { name: 'Corporate giving', amount: 10000, chance: 60, deadline: '2027-02-10' },
    { name: 'Youth programme grant', amount: 30000, chance: 35, deadline: '2027-01-11' },
    { name: 'Local council small grant', amount: 8000, chance: 70, deadline: '2027-04-15' },
    { name: 'Environment trust', amount: 20000, chance: 25, deadline: '2027-01-31' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [];
    var target = num(input.target), sec = num(input.secured), ask = num(input.avgAsk), rate = num(input.successRate), win = num(input.windowDays);
    if (sec === null) sec = 0; if (win === null) win = 30;
    if (!(target !== null && target > 0 && target <= 1e11)) errors.push('target');
    if (!(sec >= 0 && sec <= 1e11)) errors.push('secured');
    if (!(ask === null || (ask > 0 && ask <= 1e11))) errors.push('avgAsk');
    if (!(rate === null || (rate >= 0 && rate <= 100))) errors.push('successRate');
    if (!(win >= 0 && win <= 3650 && win === Math.floor(win))) errors.push('windowDays');
    var today = blank(input.today) ? null : parseDate(input.today);
    if (today === null) errors.push('today');
    (input.apps || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim();
      var am = num(x.amount), ch = num(x.chance), dl = blank(x.deadline) ? null : parseDate(x.deadline);
      if (!name && am === null && ch === null && blank(x.deadline)) return;
      if (!(am !== null && am > 0 && am <= 1e11 && ch !== null && ch >= 0 && ch <= 100) || (!blank(x.deadline) && dl === null)) { errors.push('app' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Application ' + (i + 1), amount: am, chance: ch, deadline: dl });
    });
    if (errors.length) return { valid: false, errors: errors };
    var tC = rc(target * 100), sC = rc(sec * 100), wC = 0, aC = 0, cS = 0, due = [];
    rows.forEach(function (a) {
      var amC = rc(a.amount * 100); a.weighted = rc(amC * a.chance / 100) / 100; wC += rc(amC * a.chance / 100); aC += amC; cS += a.chance;
      a.days = a.deadline === null ? null : Math.round((a.deadline - today) / DAY);
      a.dueSoon = a.days !== null && a.days >= 0 && a.days <= win; a.past = a.days !== null && a.days < 0;
      a.deadline = a.deadline === null ? null : new Date(a.deadline).toISOString().slice(0, 10);
      if (a.dueSoon) due.push(a);
    });
    due.sort(function (p, q) { return p.days - q.days || p.row - q.row; });
    var gap = Math.max(0, tC - sC), after = Math.max(0, tC - sC - wC);
    var useAsk = ask !== null ? ask : (rows.length ? aC / rows.length / 100 : null), useRate = rate !== null ? rate : (rows.length ? cS / rows.length : null);
    var ev = useAsk !== null && useRate !== null ? useAsk * useRate / 100 : null;
    var more = after === 0 ? 0 : (ev !== null && ev > 0 ? Math.ceil(after / 100 / ev - 1e-9) + 0 : null);
    var dueC = 0, dueW = 0; due.forEach(function (a) { dueC += rc(a.amount * 100); dueW += rc(a.amount * 100 * a.chance / 100); });
    return { valid: true, errors: [], target: target, secured: sec, apps: rows, count: rows.length, today: input.today.trim(), windowDays: win,
      pendingValue: aC / 100, weighted: wC / 100, gap: gap / 100, gapAfter: after / 100, securedPct: r1(sC / tC * 100), coverage: r1((sC + wC) / tC * 100),
      avgAsk: useAsk === null ? null : r2(useAsk), successRate: useRate === null ? null : r1(useRate), evPerApp: ev === null ? null : r2(ev), more: more,
      due: due, dueCount: due.length, dueValue: dueC / 100, dueWeighted: dueW / 100, pastCount: rows.filter(function (a) { return a.past; }).length,
      met: sC + wC >= tC, securedMet: sC >= tC };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, parseDate: parseDate, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GrantCalc = api;
})(this);
