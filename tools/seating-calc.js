(function (root) {
  // Wedding and event seating calculator (an estimate for planning):
  //   attending = invited x RSVP yes %, rounded UP; children attending = children invited x RSVP yes %, rounded UP; adults = attending - children
  //   head table: that many adults sit at the head table; kids table (optional): children sit together, tables = children / kids seats, rounded up
  //   general guests = adults - head table (+ children when there is no kids table)
  //   each table type takes its % share of the general guests (largest-remainder rounding so the shares add up exactly);
  //   tables of a type = guests / seats, rounded up;  empty seats = tables x seats - guests
  //   meals: adults split by meal % with largest-remainder rounding (ties go to the earlier row); children get kids meals
  var MAX_TYPES = 4, MAX_MEALS = 6;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r6(x) { return Math.round(x * 1e6) / 1e6; }
  function up(x) { return Math.ceil(x - 1e-9) + 0; }
  function split(total, pcts) { // largest-remainder: integer shares of total in proportion to pcts (summing to 100)
    var raw = pcts.map(function (p) { return r6(total * p / 100); }), out = raw.map(function (x) { return Math.floor(x + 1e-9); });
    var left = total - out.reduce(function (a, b) { return a + b; }, 0), order = raw.map(function (x, i) { return { i: i, f: r6(x - out[i]) }; });
    order.sort(function (a, b) { return b.f - a.f || a.i - b.i; });
    for (var k = 0; k < left; k++) out[order[k].i]++;
    return out;
  }
  var DEFAULTS = { invited: 120, rsvp: 80, kids: 12, kidsTable: true, kidsSeats: 10, head: 8, tables: [
    { name: 'Round 10', seats: 10, share: 50 }, { name: 'Round 8', seats: 8, share: 35 }, { name: 'Long table 12', seats: 12, share: 15 }], meals: [
    { name: 'Beef', pct: 40 }, { name: 'Chicken', pct: 35 }, { name: 'Vegetarian', pct: 25 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], types = [], meals = [];
    var inv = num(input.invited), rs = num(input.rsvp), kd = num(input.kids), hd = num(input.head), ks = num(input.kidsSeats);
    var kt = input.kidsTable === true || ['true', 'yes', 'y', '1'].indexOf(String(input.kidsTable).trim().toLowerCase()) >= 0;
    if (kd === null) kd = 0; if (hd === null) hd = 0; if (ks === null) ks = 10;
    if (!(inv !== null && inv >= 1 && inv <= 5000 && inv === Math.floor(inv))) errors.push('invited');
    if (!(rs !== null && rs >= 0 && rs <= 100)) errors.push('rsvp');
    if (!(kd >= 0 && kd <= 5000 && kd === Math.floor(kd) && kd <= inv)) errors.push('kids');
    if (!(hd >= 0 && hd <= 200 && hd === Math.floor(hd))) errors.push('head');
    if (!(ks >= 1 && ks <= 100 && ks === Math.floor(ks))) errors.push('kidsSeats');
    (input.tables || []).slice(0, MAX_TYPES).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), se = num(x.seats), sh = num(x.share);
      if (!name && se === null && sh === null) return;
      if (!(se !== null && se >= 1 && se <= 100 && se === Math.floor(se)) || !(sh === null || (sh >= 0 && sh <= 100))) { errors.push('table' + (i + 1)); return; }
      types.push({ row: i + 1, name: name || 'Table type ' + (i + 1), seats: se, share: sh });
    });
    (input.meals || []).slice(0, MAX_MEALS).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), p = num(x.pct);
      if (!name && p === null) return;
      if (!(p !== null && p >= 0 && p <= 100)) { errors.push('meal' + (i + 1)); return; }
      meals.push({ row: i + 1, name: name || 'Meal ' + (i + 1), pct: p });
    });
    if (!errors.length) {
      if (!types.length) errors.push('tables');
      else if (types.length === 1 && types[0].share === null) types[0].share = 100;
      else if (types.some(function (t) { return t.share === null; }) || Math.abs(types.reduce(function (a, t) { return a + t.share; }, 0) - 100) > 0.01) errors.push('shares');
      if (meals.length && Math.abs(meals.reduce(function (a, m) { return a + m.pct; }, 0) - 100) > 0.01) errors.push('mealpct');
    }
    if (errors.length) return { valid: false, errors: errors };
    var att = up(inv * rs / 100), kidsAtt = Math.min(up(kd * rs / 100), att), adults = att - kidsAtt;
    if (hd > adults) return { valid: false, errors: ['headTooBig'] };
    var kidsTables = kt && kidsAtt > 0 ? up(kidsAtt / ks) : 0, general = adults - hd + (kt ? 0 : kidsAtt);
    var alloc = split(general, types.map(function (t) { return t.share; })), tableTotal = 0, empty = 0, summary = [];
    types.forEach(function (t, i) {
      t.guests = alloc[i]; t.tables = up(t.guests / t.seats); t.empty = t.tables * t.seats - t.guests; tableTotal += t.tables; empty += t.empty;
      if (t.tables) summary.push(t.tables + ' x ' + t.name);
    });
    var kidsEmpty = kidsTables * ks - (kt ? kidsAtt : 0); empty += kidsEmpty;
    var kidsTotal = kt ? kidsAtt : 0;
    if (hd > 0) summary.unshift('1 x head table (' + hd + ')');
    if (kidsTables) summary.splice(hd > 0 ? 1 : 0, 0, kidsTables + ' x kids table (' + kidsAtt + ')');
    var counts = meals.length ? split(adults, meals.map(function (m) { return m.pct; })) : [];
    meals.forEach(function (m, i) { m.count = counts[i]; });
    var all = tableTotal + (hd > 0 ? 1 : 0) + kidsTables;
    return { valid: true, errors: [], invited: inv, rsvp: rs, attending: att, kidsAttending: kidsAtt, adults: adults, head: hd, general: general,
      types: types, kidsTable: kt, kidsTables: kidsTables, kidsSeats: ks, kidsEmpty: kidsEmpty, generalTables: tableTotal, tablesTotal: all, emptySeats: empty,
      meals: meals, kidsMeals: kidsAtt, mealsTotal: att, declined: inv - att, summary: summary.join(', ') + ' = ' + all + ' tables, ' + empty + ' empty seat' + (empty === 1 ? '' : 's') };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_TYPES: MAX_TYPES, MAX_MEALS: MAX_MEALS, num: num, split: split, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SeatingCalc = api;
})(this);
