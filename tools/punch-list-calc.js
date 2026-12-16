(function (root) {
  // Punch list / snag list progress for up to 30 items:
  //   % complete          = items Done / items listed (an item In progress is not done yet)
  //   by priority         = the same for High, Med and Low
  //   open items          = Open + In progress (everything not Done), counted by trade
  //   estimated open cost = sum of the cost to fix of the items not Done (a blank cost counts as 0)
  //   days to close       = open items / (items done / days elapsed), rounded up (a simple estimate)
  var MAX = 30, PRIORITIES = ['High', 'Med', 'Low'], STATUSES = ['Open', 'In progress', 'Done'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function prio(v) { if (blank(v)) return 'Med'; var s = String(v).trim().toLowerCase(); return s === 'high' || s === 'h' ? 'High' : s === 'med' || s === 'medium' || s === 'm' ? 'Med' : s === 'low' || s === 'l' ? 'Low' : null; }
  function stat(v) { if (blank(v)) return 'Open'; var s = String(v).trim().toLowerCase().replace(/[-_]/g, ' '); return s === 'open' ? 'Open' : s === 'in progress' || s === 'inprogress' || s === 'wip' ? 'In progress' : s === 'done' || s === 'closed' || s === 'complete' ? 'Done' : null; }
  var DEFAULTS = { days: 4, items: [
    { item: 'Cracked floor tile', area: 'Bathroom', trade: 'Tiler', priority: 'High', status: 'Open', cost: 180 },
    { item: 'Paint touch-up', area: 'Hall', trade: 'Painter', priority: 'Low', status: 'Done', cost: 120 },
    { item: 'Door will not latch', area: 'Bedroom 2', trade: 'Carpenter', priority: 'Med', status: 'In progress', cost: 60 },
    { item: 'Missing outlet cover', area: 'Kitchen', trade: 'Electrician', priority: 'Low', status: 'Done', cost: 15 },
    { item: 'Dripping tap', area: 'Kitchen', trade: 'Plumber', priority: 'High', status: 'Open', cost: 220 },
    { item: 'Gap in sealant', area: 'Bathroom', trade: 'Plumber', priority: 'Med', status: 'Done', cost: 40 },
    { item: 'Scratched benchtop', area: 'Kitchen', trade: 'Carpenter', priority: 'High', status: 'Done', cost: 350 },
    { item: 'Flickering light', area: 'Living room', trade: 'Electrician', priority: 'High', status: 'In progress', cost: 150 },
    { item: 'Grout haze', area: 'Bathroom', trade: 'Tiler', priority: 'Low', status: 'Open', cost: 45 },
    { item: 'Window seal', area: 'Bedroom 1', trade: 'Carpenter', priority: 'Med', status: 'Open', cost: 90 },
    { item: 'Paint drips on ceiling', area: 'Living room', trade: 'Painter', priority: 'Med', status: 'Done', cost: 130 },
    { item: 'Scuffed wall', area: 'Bedroom 2', trade: 'Painter', priority: 'Low', status: 'Open', cost: '' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], days = num(input.days);
    if (days !== null && !(days > 0 && days <= 10000)) errors.push('days');
    (input.items || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var item = String(x.item || '').trim(), area = String(x.area || '').trim(), trade = String(x.trade || '').trim(), c = num(x.cost);
      if (!item && !area && !trade && c === null) return; // empty row (a priority or status on its own is ignored)
      var p = prio(x.priority), s = stat(x.status);
      if (p === null || s === null || (c !== null && !(c >= 0))) { errors.push('item' + (i + 1)); return; }
      rows.push({ row: i + 1, item: item || 'Item ' + (i + 1), area: area, trade: trade || '(no trade)', priority: p, status: s, costC: c === null ? 0 : cents(c) });
    });
    if (!errors.length && !rows.length) errors.push('items');
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var total = rows.length, done = 0, prog = 0, openC = 0, totC = 0, doneC = 0, byP = {}, tr = {}, order = [];
    PRIORITIES.forEach(function (p) { byP[p] = { priority: p, total: 0, done: 0, inProgress: 0, open: 0, pct: null }; });
    rows.forEach(function (r) {
      var b = byP[r.priority]; b.total++; totC += r.costC;
      var t = tr[r.trade]; if (!t) { t = tr[r.trade] = { trade: r.trade, total: 0, done: 0, open: 0, costC: 0 }; order.push(r.trade); }
      t.total++;
      if (r.status === 'Done') { done++; b.done++; t.done++; doneC += r.costC; }
      else { b.open++; t.open++; t.costC += r.costC; openC += r.costC; if (r.status === 'In progress') { prog++; b.inProgress++; } }
    });
    PRIORITIES.forEach(function (p) { var b = byP[p]; b.pct = b.total ? b.done / b.total * 100 : null; });
    var trades = order.map(function (k, i) { var t = tr[k]; return { trade: t.trade, total: t.total, done: t.done, open: t.open, cost: t.costC / 100, idx: i }; })
      .sort(function (a, b) { return b.open - a.open || a.idx - b.idx; });
    var open = total - done, highOpen = rows.filter(function (r) { return r.priority === 'High' && r.status !== 'Done'; });
    var rate = days !== null && done > 0 ? done / days : null, daysToClose = open === 0 ? 0 : rate === null ? null : Math.ceil(open / rate - 1e-9);
    return { valid: true, errors: [], items: rows, total: total, done: done, inProgress: prog, notStarted: open - prog, open: open, pct: done / total * 100,
      byPriority: PRIORITIES.map(function (p) { return byP[p]; }), byTrade: trades,
      highOpen: highOpen.length, highOpenItems: highOpen, highOpenCost: highOpen.reduce(function (a, r) { return a + r.costC; }, 0) / 100,
      openCost: openC / 100, doneCost: doneC / 100, totalCost: totC / 100, costPct: totC > 0 ? doneC / totC * 100 : null,
      days: days, perDay: rate, daysToClose: daysToClose };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, PRIORITIES: PRIORITIES, STATUSES: STATUSES, num: num, r2: r2, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PunchListCalc = api;
})(this);
