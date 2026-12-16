(function (root) {
  // Rental maintenance response times (up to 25 requests, no tenant personal data):
  //   days open = (completed date, or the as-of date while open) - reported date, in whole calendar days
  //   a request is completed when it has a completed date on or before the as-of date; a later date still counts as open
  //   target days come from the priority (Urgent, High, Normal, Low) and can be edited
  //   completed on time: days open <= target;  open and overdue: days open > target (days overdue = days open - target)
  //   on-time % = on-time completed / completed x 100 (one decimal);  average days = mean days open of completed requests, by priority
  //   cost per property = total cost of each property label; average = total cost / number of properties
  var MAX = 25, PRIORITIES = ['Urgent', 'High', 'Normal', 'Low'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + 1e-7) / 10; }
  function parseDate(s) { // 'YYYY-MM-DD' -> UTC ms, or null
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim()); if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
  }
  var DAY = 86400000;
  var DEFAULTS = { asOf: '2027-02-15', urgent: 1, high: 3, normal: 7, low: 14, requests: [
    { item: 'Burst pipe under sink', property: 'Unit 1', priority: 'Urgent', reported: '2027-01-04', completed: '2027-01-05', cost: 420 },
    { item: 'No heating', property: 'Unit 2', priority: 'Urgent', reported: '2027-01-20', completed: '2027-01-23', cost: 180 },
    { item: 'Leaking tap', property: 'Unit 3', priority: 'Normal', reported: '2027-01-08', completed: '2027-01-14', cost: 65 },
    { item: 'Broken window latch', property: 'Unit 1', priority: 'High', reported: '2027-01-12', completed: '2027-01-18', cost: 95 },
    { item: 'Blocked drain', property: 'Unit 4', priority: 'High', reported: '2027-01-25', completed: '2027-01-27', cost: 140 },
    { item: 'Dishwasher fault', property: 'Unit 2', priority: 'Normal', reported: '2027-01-30', completed: '2027-02-12', cost: 210 },
    { item: 'Paint touch-up in hall', property: 'Unit 3', priority: 'Low', reported: '2027-01-05', completed: '2027-01-17', cost: 80 },
    { item: 'Smoke alarm battery', property: 'Unit 4', priority: 'High', reported: '2027-02-08', completed: '2027-02-09', cost: 15 },
    { item: 'Mould in bathroom', property: 'Unit 2', priority: 'High', reported: '2027-02-05', completed: '', cost: '' },
    { item: 'Garden gate hinge', property: 'Unit 1', priority: 'Low', reported: '2027-02-01', completed: '', cost: '' },
    { item: 'Oven element not heating', property: 'Unit 3', priority: 'Normal', reported: '2027-02-03', completed: '', cost: '' },
    { item: 'Front door lock stiff', property: 'Unit 4', priority: 'Urgent', reported: '2027-02-14', completed: '', cost: '' },
    { item: 'Gutters need cleaning', property: 'Unit 1', priority: 'Low', reported: '2027-01-10', completed: '', cost: '' }] };
  function calculate(input) {
    input = input || {}; var errors = [], T = {}, rows = [];
    var asOf = blank(input.asOf) ? null : parseDate(input.asOf); if (asOf === null) errors.push('asOf');
    PRIORITIES.forEach(function (p) {
      var k = p.toLowerCase(), x = num(input[k]); if (x === null) x = DEFAULTS[k];
      if (!(x >= 0 && x <= 365) || Math.floor(x) !== x) errors.push(k); else T[p] = x;
    });
    (input.requests || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var item = blank(a.item) ? '' : String(a.item).trim(), prop = blank(a.property) ? '' : String(a.property).trim(), cost = num(a.cost);
      if (!item && !prop && blank(a.priority) && blank(a.reported) && blank(a.completed) && cost === null) return;
      var pr = blank(a.priority) ? 'Normal' : PRIORITIES.filter(function (p) { return p.toLowerCase() === String(a.priority).trim().toLowerCase(); })[0];
      var rep = blank(a.reported) ? null : parseDate(a.reported), done = blank(a.completed) ? null : parseDate(a.completed);
      if (cost === null) cost = 0;
      var bad = !pr || rep === null || (!blank(a.completed) && done === null) || (done !== null && done < rep) || (asOf !== null && rep > asOf) || !(cost >= 0 && cost <= 1e9);
      if (bad) { errors.push('request' + (i + 1)); return; }
      rows.push({ row: i + 1, item: item || 'Request ' + (i + 1), property: prop, priority: pr, rep: rep, done: done, cost: c(cost) });
    });
    if (!errors.length && !rows.length) errors.push('requests');
    if (errors.length) return { valid: false, errors: errors };
    var by = {}, props = [], idx = {}, total = 0, doneN = 0, onTime = 0, daysSum = 0, over = [], open = 0;
    PRIORITIES.forEach(function (p) { by[p] = { priority: p, target: T[p], requests: 0, completed: 0, onTime: 0, daysSum: 0, open: 0, overdue: 0 }; });
    var list = rows.map(function (r) {
      var isDone = r.done !== null && r.done <= asOf, end = isDone ? r.done : asOf, days = Math.round((end - r.rep) / DAY), tgt = T[r.priority], b = by[r.priority];
      var status, daysOver = 0;
      b.requests++;
      if (isDone) { doneN++; b.completed++; daysSum += days; b.daysSum += days; if (days <= tgt) { onTime++; b.onTime++; status = 'Completed on time'; } else status = 'Completed late'; }
      else { open++; b.open++; if (days > tgt) { daysOver = days - tgt; b.overdue++; status = 'Overdue'; } else status = 'Open, within target'; }
      var key = (r.property || '(no label)').toLowerCase(), j = idx[key];
      if (j === undefined) { j = idx[key] = props.length; props.push({ property: r.property || '(no label)', requests: 0, cost: 0 }); }
      props[j].requests++; props[j].cost = c(props[j].cost + r.cost); total = c(total + r.cost);
      var o = { row: r.row, item: r.item, property: r.property, priority: r.priority, reported: new Date(r.rep).toISOString().slice(0, 10), completed: isDone ? new Date(r.done).toISOString().slice(0, 10) : '',
        daysOpen: days, target: tgt, status: status, overdue: status === 'Overdue', daysOverdue: daysOver, done: isDone, cost: r.cost };
      if (o.overdue) over.push(o);
      return o;
    });
    over.sort(function (a, b) { return b.daysOverdue - a.daysOverdue || a.row - b.row; });
    props.sort(function (a, b) { return b.cost - a.cost; }); // stable: ties keep first-seen order
    var priorities = PRIORITIES.map(function (p) { var b = by[p]; return { priority: p, target: b.target, requests: b.requests, completed: b.completed, onTime: b.onTime,
      onTimePct: b.completed ? r1(b.onTime / b.completed * 100) : null, avgDays: b.completed ? r1(b.daysSum / b.completed) : null, open: b.open, overdue: b.overdue }; });
    return { valid: true, errors: [], asOf: new Date(asOf).toISOString().slice(0, 10), requests: list, count: list.length, completed: doneN, open: open, onTime: onTime,
      onTimePct: doneN ? r1(onTime / doneN * 100) : null, avgDays: doneN ? r1(daysSum / doneN) : null, overdueCount: over.length, overdue: over,
      priorities: priorities, properties: props, totalCost: total, avgPerProperty: c(total / props.length) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, PRIORITIES: PRIORITIES, num: num, parseDate: parseDate, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MaintResponseCalc = api;
})(this);
