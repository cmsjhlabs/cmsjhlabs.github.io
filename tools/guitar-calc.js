(function (root) {
  // Guitar repair job price and bench hours (an estimate).
  //   labour = quoted bench hours x hourly bench rate (the customer pays for the quoted hours)
  //   parts price = parts cost x (1 + parts markup %); parts margin = parts price - parts cost
  //   subtotal = labour + parts price, raised to the minimum charge if it is lower
  //   job price = subtotal x (1 + rush surcharge %)
  //   revenue per actual bench hour = (job price - parts cost) / actual bench hours
  //   hours over quote = actual - quoted (negative = under)
  //   price for target = target revenue per bench hour x actual hours + parts cost
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  // Typical quoted bench hours by job type (edit the hours field to suit your shop).
  var JOBS = { setup: { name: 'Setup (action, relief, intonation)', hours: 1.5 }, nut: { name: 'Nut or saddle replacement', hours: 1.5 },
    electronics: { name: 'Electronics or wiring repair', hours: 1 }, fretlevel: { name: 'Fret level, crown and polish', hours: 3 },
    refret: { name: 'Full refret', hours: 8 }, neckreset: { name: 'Neck reset', hours: 10 }, custom: { name: 'Other job', hours: null } };
  var DEFAULTS = { jobType: 'setup', quotedHours: 1.5, actualHours: 2, hourlyRate: 70, partsCost: 20, partsMarkupPct: 50, minCharge: 60, rushPct: 0, targetPerHour: 80 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, hrs = function (x) { return x > 0 && x <= 1000; }, pct = function (x) { return x >= 0 && x <= 500; };
    v.jobType = JOBS[input.jobType] ? input.jobType : 'custom';
    get('quotedHours', hrs, true); get('actualHours', hrs, true); get('hourlyRate', money); get('partsCost', money); get('partsMarkupPct', pct);
    get('minCharge', money); get('rushPct', pct); get('targetPerHour', money);
    if (errors.length) return { valid: false, errors: errors };
    var labour = v.quotedHours * v.hourlyRate, partsPrice = v.partsCost * (1 + v.partsMarkupPct / 100), sub = labour + partsPrice;
    var minApplied = sub < v.minCharge, base = minApplied ? v.minCharge : sub, rush = base * v.rushPct / 100, price = base + rush;
    var net = price - v.partsCost, perActual = net / v.actualHours, perQuoted = net / v.quotedHours, over = v.actualHours - v.quotedHours;
    var target = v.targetPerHour * v.actualHours + v.partsCost;
    return { valid: true, errors: [], inputs: v, jobName: JOBS[v.jobType].name, labour: c(labour), partsPrice: c(partsPrice), partsMargin: c(partsPrice - v.partsCost),
      subtotal: c(sub), minApplied: minApplied, base: c(base), rush: c(rush), price: c(price), netOfParts: c(net),
      perActualHour: c(perActual), perQuotedHour: c(perQuoted), hoursOver: c(over), overPct: c(over / v.quotedHours * 100),
      priceForTarget: c(target), targetGap: c(target - price), meetsTarget: perActual >= v.targetPerHour - 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, JOBS: JOBS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GuitarCalc = api;
})(this);
