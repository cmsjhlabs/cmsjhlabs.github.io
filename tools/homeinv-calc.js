(function (root) {
  // Home contents value for insurance (record-keeping and estimates only, not insurance advice).
  //   total replacement value = sum of the estimated replacement value of each room or category
  //   cover gap = sum insured - total replacement value (negative = under-insured); gap % = gap / total replacement value
  //   suggested sum insured = total replacement value x (1 + buffer %)
  //   valuables that may need to be specified = items over the single-item limit (count and total value);
  //     amount above the limit = their total - count x single-item limit
  //   depreciated (indemnity) value estimate = total x max(0, 1 - depreciation % a year x average age)  (straight line)
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var MAX = 12;
  var DEFAULTS = { sumInsured: 50000, itemLimit: 2000, overCount: 3, overTotal: 8500, bufferPct: 10, deprPct: 10, avgAge: 4,
    rooms: [
      { name: 'Living room', items: 25, value: 9500 },
      { name: 'Kitchen and dining', items: 120, value: 7800 },
      { name: 'Main bedroom', items: 40, value: 8200 },
      { name: 'Second bedroom', items: 30, value: 4600 },
      { name: 'Bathroom', items: 20, value: 900 },
      { name: 'Home office', items: 15, value: 5400 },
      { name: 'Laundry', items: 8, value: 2100 },
      { name: 'Garage and garden', items: 35, value: 6300 },
      { name: 'Clothing and shoes', items: 150, value: 9000 },
      { name: 'Jewellery and watches', items: 6, value: 6200 }
    ] };
  function whole(x) { return x !== null && x >= 0 && x <= 1e6 && Math.floor(x) === x; }
  function calculate(input) {
    input = input || {}; var errors = [];
    var sum = num(input.sumInsured); if (sum !== null && !(sum >= 0 && sum <= 1e9)) errors.push('sumInsured');
    var limit = num(input.itemLimit); if (limit !== null && !(limit > 0 && limit <= 1e9)) errors.push('itemLimit');
    var oc = num(input.overCount); if (oc === null) oc = 0; var ot = num(input.overTotal); if (ot === null) ot = 0;
    var buffer = num(input.bufferPct); if (buffer === null) buffer = 0; if (!(buffer >= 0 && buffer <= 100)) errors.push('bufferPct');
    var dep = num(input.deprPct); if (dep === null) dep = 0; if (!(dep >= 0 && dep <= 100)) errors.push('deprPct');
    var age = num(input.avgAge); if (age === null) age = 0; if (!(age >= 0 && age <= 100)) errors.push('avgAge');
    var rooms = [], roomErr = false;
    (input.rooms || []).slice(0, MAX).forEach(function (r, i) {
      r = r || {};
      if (blank(r.items) && blank(r.value)) return;
      var n = num(r.items), val = num(r.value); if (n === null) n = 0;
      if (!whole(n) || !(val !== null && val >= 0 && val <= 1e9)) { errors.push('room' + (i + 1)); roomErr = true; return; }
      rooms.push({ row: i + 1, name: blank(r.name) ? 'Room ' + (i + 1) : String(r.name).trim(), items: n, value: c(val) });
    });
    if (!roomErr && !rooms.length) errors.push('rooms');
    var total = 0, items = 0; rooms.forEach(function (r) { total += r.value; items += r.items; }); total = c(total);
    if (!whole(oc) || (oc > 0 && items > 0 && oc > items)) errors.push('overCount');
    else if (!(ot >= 0 && ot <= 1e9) || (oc === 0 && ot > 0) || (oc > 0 && limit !== null && !(ot > oc * limit)) || (oc > 0 && !roomErr && rooms.length && ot > total)) errors.push('overTotal');
    if (oc > 0 && limit === null && errors.indexOf('itemLimit') < 0) errors.push('itemLimit');
    if (errors.length) return { valid: false, errors: errors };
    rooms.forEach(function (r) { r.share = total > 0 ? p2(r.value / total * 100) : 0; r.perItem = r.items > 0 ? c(r.value / r.items) : null; });
    var gap = sum === null ? null : c(sum - total);
    var factor = Math.max(0, 1 - dep / 100 * age);
    return { valid: true, errors: [], rooms: rooms, total: total, items: items, avgPerItem: items > 0 ? c(total / items) : null,
      sumInsured: sum, gap: gap, gapPct: gap === null || total === 0 ? null : p2(gap / total * 100),
      coveredPct: sum === null || total === 0 ? null : p2(sum / total * 100),
      status: gap === null ? null : gap < 0 ? 'under' : gap > 0 ? 'over' : 'even',
      bufferPct: buffer, suggested: c(total * (1 + buffer / 100)), suggestedChange: sum === null ? null : c(total * (1 + buffer / 100) - sum),
      itemLimit: limit, overCount: oc, overTotal: c(ot), overLimitExcess: oc > 0 ? c(ot - oc * limit) : 0,
      overSharePct: total > 0 ? p2(ot / total * 100) : 0,
      deprPct: dep, avgAge: age, deprFactor: p2(factor * 100), indemnity: c(total * factor), deprAmount: c(total - total * factor),
      largest: rooms.slice().sort(function (a, b) { return b.value - a.value; })[0] };
  }
  var api = { MAX: MAX, DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HomeInvCalc = api;
})(this);
