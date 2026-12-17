(function (root) {
  // Wine cellar value and cost per glass (collector record keeping, up to 15 wines):
  //   value at cost = bottles x purchase price per bottle;  estimated value = bottles x current estimated value per bottle (blank = purchase price)
  //   gain or loss = estimated value - value at cost;  gain % = gain / value at cost
  //   glasses per bottle = the number entered, or 5 for 750 ml, 10 for 1.5 L and 2.5 for 375 ml (a 150 ml glass)
  //   cost per glass = purchase price / glasses per bottle;  cellar average = total value at cost / total glasses
  //   drinking window: not ready if this year < drink-from; ready if drink-from <= this year <= drink-by; past peak if this year > drink-by
  //   months left for a ready wine = (drink-by - this year) x 12 + (13 - this month), i.e. to the end of its drink-by year, counting this month
  //   bottles to drink per month = sum over ready wines of bottles / months left
  // Money is rounded to the cent; bottles per month to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var MAX = 15;
  var SIZES = { '750': { label: '750 ml', glasses: 5 }, '1500': { label: '1.5 L', glasses: 10 }, '375': { label: '375 ml', glasses: 2.5 } };
  var DEFAULTS = { year: 2027, month: 1, wines: [
    { name: 'Cabernet blend 2018', bottles: 6, cost: 40, value: 55, size: '750', glasses: '', from: 2024, by: 2028 },
    { name: 'Shiraz 2015', bottles: 4, cost: 30, value: 35, size: '750', glasses: '', from: 2020, by: 2026 },
    { name: 'Sparkling NV', bottles: 6, cost: 25, value: 25, size: '750', glasses: '', from: 2025, by: 2027 },
    { name: 'Vintage fortified 2011', bottles: 2, cost: 90, value: 150, size: '1500', glasses: '', from: 2031, by: 2050 },
    { name: 'Riesling 2021', bottles: 12, cost: 15, value: 18, size: '375', glasses: '', from: 2023, by: 2028 }] };
  function isBlankRow(w) { return ['name', 'bottles', 'cost', 'value', 'glasses', 'from', 'by'].every(function (k) { return blank(w[k]); }); }
  function calculate(input) {
    input = input || {}; var errors = [];
    var year = num(input.year), month = num(input.month); if (month === null) month = 1;
    if (!(year >= 1900 && year <= 2200 && year === Math.floor(year))) errors.push({ index: null, field: 'year' });
    if (!(month >= 1 && month <= 12 && month === Math.floor(month))) errors.push({ index: null, field: 'month' });
    var list = (input.wines || []).slice(0, MAX), rows = [];
    list.forEach(function (w, i) {
      w = w || {}; if (isBlankRow(w)) return;
      var bad = [], bottles = num(w.bottles), cost = num(w.cost), value = num(w.value), size = blank(w.size) ? '750' : String(w.size), glasses = num(w.glasses), from = num(w.from), by = num(w.by);
      if (!(bottles >= 0 && bottles <= 1e5 && bottles === Math.floor(bottles))) bad.push('bottles');
      if (cost === null || !(cost >= 0 && cost <= 1e7)) bad.push('cost');
      if (value !== null && !(value >= 0 && value <= 1e7)) bad.push('value');
      if (!SIZES[size]) bad.push('size');
      if (glasses !== null && !(glasses > 0 && glasses <= 100)) bad.push('glasses');
      [['from', from], ['by', by]].forEach(function (p) { if (p[1] !== null && !(p[1] >= 1900 && p[1] <= 2200 && p[1] === Math.floor(p[1]))) bad.push(p[0]); });
      if (from !== null && by !== null && from > by && bad.indexOf('from') < 0 && bad.indexOf('by') < 0) bad.push('window');
      if (bad.length) { bad.forEach(function (f) { errors.push({ index: i, field: f }); }); return; }
      var g = glasses === null ? SIZES[size].glasses : glasses, v = value === null ? cost : value;
      rows.push({ index: i, name: blank(w.name) ? 'Wine ' + (i + 1) : String(w.name).trim(), bottles: bottles, cost: c(cost), value: c(v), valueEntered: value !== null, size: size,
        sizeLabel: SIZES[size].label, glasses: g, from: from, by: by, atCost: c(bottles * cost), atValue: c(bottles * v), gain: c(bottles * v - bottles * cost),
        totalGlasses: Math.round(bottles * g * 100) / 100, perGlass: c(cost / g), valuePerGlass: c(v / g) });
    });
    if (errors.length) return { valid: false, errors: errors, rows: rows };
    if (!rows.length) return { valid: false, errors: [{ index: null, field: 'wines' }], rows: rows };
    var t = { bottles: 0, atCost: 0, atValue: 0, glasses: 0, ready: 0, past: 0, notYet: 0, noWindow: 0, perMonth: 0, readyValue: 0 };
    rows.forEach(function (r) {
      t.bottles += r.bottles; t.atCost = c(t.atCost + r.atCost); t.atValue = c(t.atValue + r.atValue); t.glasses += r.totalGlasses;
      var fromOk = r.from === null || r.from <= year;
      if (r.by !== null && r.by < year) { r.status = 'past'; t.past += r.bottles; }
      else if (r.from === null && r.by === null) { r.status = 'none'; t.noWindow += r.bottles; }
      else if (!fromOk) { r.status = 'notyet'; t.notYet += r.bottles; }
      else { r.status = 'ready'; t.ready += r.bottles; t.readyValue = c(t.readyValue + r.atValue); }
      r.monthsLeft = r.status === 'ready' && r.by !== null ? (r.by - year) * 12 + (13 - month) : null;
      r.perMonth = r.monthsLeft ? Math.round(r.bottles / r.monthsLeft * 100) / 100 : null;
      if (r.monthsLeft) t.perMonth += r.bottles / r.monthsLeft;
    });
    var gain = c(t.atValue - t.atCost);
    return { valid: true, errors: [], year: year, month: month, rows: rows, count: rows.length, bottles: t.bottles, atCost: t.atCost, atValue: t.atValue,
      gain: gain, isLoss: gain < 0, gainPct: t.atCost > 0 ? r1(gain / t.atCost * 100) : null, glasses: Math.round(t.glasses * 100) / 100,
      perGlass: t.glasses > 0 ? c(t.atCost / t.glasses) : null, ready: t.ready, past: t.past, notYet: t.notYet, noWindow: t.noWindow, readyValue: t.readyValue,
      perMonth: Math.round(t.perMonth * 100) / 100 };
  }
  var api = { DEFAULTS: DEFAULTS, SIZES: SIZES, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WineCalc = api;
})(this);
