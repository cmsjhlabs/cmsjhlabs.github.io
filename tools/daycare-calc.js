(function (root) {
  // Home daycare childcare fee calculator (an estimate for planning):
  //   base weekly fee per child = days x daily rate (full day), days x half-day rate (half day) or days x hours x hourly rate (hourly)
  //   sibling discount: the first child listed with a family code pays the full fee; each later child with the same code
  //     gets the sibling discount % off their base fee (late fees are never discounted)
  //   late pickup fee = started 15-minute blocks in the week's late minutes x fee per 15 minutes  (20 minutes -> 2 blocks)
  //   weekly fee per child = base - sibling discount + late fee;  family weekly fee = sum over the family code
  //   monthly fee = weekly fee x 52 / 12;  yearly income estimate = total weekly fees x (weeks per year - closure weeks)
  //   average per child = total weekly fees / number of children
  var MAX = 10, WPM = 52 / 12, TYPES = { full: 'Full day', half: 'Half day', hourly: 'Hourly' };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  var DEFAULTS = { dailyRate: 60, halfDayRate: 35, hourlyRate: 8, siblingPct: 10, latePer15: 5, weeksPerYear: 52, closureWeeks: 2,
    children: [
      { name: 'Mia', family: 'A', type: 'full', days: 5, hours: '', late: 0 },
      { name: 'Leo', family: 'A', type: 'full', days: 3, hours: '', late: 0 },
      { name: 'Ava', family: 'B', type: 'half', days: 5, hours: '', late: 20 },
      { name: 'Noah', family: 'C', type: 'hourly', days: 4, hours: 6, late: 0 },
      { name: 'Ella', family: 'C', type: 'half', days: 2, hours: '', late: 0 },
      { name: 'Sam', family: 'D', type: 'full', days: 2, hours: '', late: 10 }] };
  // [min, max, value used when blank]
  var RULES = { dailyRate: [0, 1e5, 0], halfDayRate: [0, 1e5, 0], hourlyRate: [0, 1e4, 0], siblingPct: [0, 100, 0], latePer15: [0, 1e4, 0],
    weeksPerYear: [1, 53, 52], closureWeeks: [0, 52, 0] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, kids = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    if (!errors.length && v.closureWeeks >= v.weeksPerYear) errors.push('closureWeeks');
    (input.children || []).slice(0, MAX).forEach(function (c, i) {
      c = c || {};
      var name = blank(c.name) ? '' : String(c.name).trim(), fam = blank(c.family) ? '' : String(c.family).trim(), days = num(c.days), hours = num(c.hours), late = num(c.late);
      if (!name && !fam && days === null && hours === null && late === null) return;
      var type = blank(c.type) ? 'full' : String(c.type).trim().toLowerCase();
      var ok = TYPES.hasOwnProperty(type) && days !== null && days > 0 && days <= 7 && (late === null || (late >= 0 && late <= 10000)) &&
        (type !== 'hourly' ? (hours === null || (hours >= 0 && hours <= 24)) : (hours !== null && hours > 0 && hours <= 24));
      if (!ok) { errors.push('child' + (i + 1)); return; }
      kids.push({ row: i + 1, name: name || 'Child ' + (i + 1), family: fam, type: type, typeName: TYPES[type], days: days, hours: type === 'hourly' ? hours : null, late: late || 0 });
    });
    if (!errors.length && !kids.length) errors.push('children');
    if (errors.length) return { valid: false, errors: errors };
    var seen = {}, fams = [], famIdx = {}, T = { base: 0, discount: 0, lateFee: 0, weekly: 0 };
    kids.forEach(function (k) {
      k.base = r2(k.type === 'full' ? k.days * v.dailyRate : k.type === 'half' ? k.days * v.halfDayRate : k.days * k.hours * v.hourlyRate);
      var key = k.family ? k.family.toLowerCase() : null;
      k.sibling = key !== null && seen[key] === true;
      if (key !== null) seen[key] = true;
      k.discount = k.sibling ? r2(k.base * v.siblingPct / 100) : 0;
      k.blocks = Math.ceil(k.late / 15 - 1e-9); k.lateFee = r2(k.blocks * v.latePer15);
      k.weekly = r2(k.base - k.discount + k.lateFee); k.monthly = r2(k.weekly * WPM);
      T.base += k.base; T.discount += k.discount; T.lateFee += k.lateFee; T.weekly += k.weekly;
      var fk = key === null ? '#' + k.row : key;
      if (!famIdx.hasOwnProperty(fk)) { famIdx[fk] = fams.length; fams.push({ family: k.family || k.name, children: [], weekly: 0 }); }
      var f = fams[famIdx[fk]]; f.children.push(k.name); f.weekly += k.weekly;
    });
    Object.keys(T).forEach(function (k) { T[k] = r2(T[k]); });
    fams.forEach(function (f) { f.weekly = r2(f.weekly); f.monthly = r2(f.weekly * WPM); });
    var openWeeks = v.weeksPerYear - v.closureWeeks;
    return { valid: true, errors: [], children: kids, families: fams, count: kids.length, familyCount: fams.length, siblingCount: kids.filter(function (k) { return k.sibling; }).length,
      base: T.base, discount: T.discount, lateFee: T.lateFee, weekly: T.weekly, monthly: r2(T.weekly * WPM), openWeeks: openWeeks, yearly: r2(T.weekly * openWeeks),
      avgMonthOfYear: r2(T.weekly * openWeeks / 12), avgPerChild: r2(T.weekly / kids.length), avgPerChildYear: r2(T.weekly * openWeeks / kids.length),
      lateMinutes: kids.reduce(function (a, k) { return a + k.late; }, 0) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, TYPES: TYPES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DaycareCalc = api;
})(this);
