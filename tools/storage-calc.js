(function (root) {
  // Self storage occupancy and revenue (an estimate from the figures entered). Rents are per unit per month.
  // Area is in m2 or ft2 (the unit only changes the labels; every area uses the same unit).
  //   physical occupancy = units occupied / units
  //   area occupancy = occupied area / rentable area  (area per unit x units)
  //   potential rent = units x street rate;  rent roll = units occupied x average achieved rent
  //   economic occupancy = rent roll / potential rent
  //   vacancy loss = empty units x street rate;  rate gap (discounts) = occupied units x (street rate - achieved rent)
  //   potential rent = rent roll + vacancy loss + rate gap
  //   revenue per available area = rent roll / rentable area (a month; x 12 for a year)
  //   rent roll at a target occupancy = sum of units x target % x achieved rent (street rate for a type with no tenants)
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var MAX = 6;
  var DEFAULTS = { areaUnit: 'm2', targetPct: 92,
    types: [
      { name: 'Small (1.5 x 1.5)', count: 60, area: 2.25, street: 95, occupied: 54, achieved: 88 },
      { name: 'Medium (3 x 3)', count: 80, area: 9, street: 210, occupied: 70, achieved: 195 },
      { name: 'Large (3 x 6)', count: 40, area: 18, street: 360, occupied: 31, achieved: 340 },
      { name: 'Drive-up (3 x 9)', count: 20, area: 27, street: 520, occupied: 14, achieved: 505 }
    ] };
  function whole(x) { return x !== null && x >= 0 && x <= 1e6 && Math.floor(x) === x; }
  function calculate(input) {
    input = input || {}; var errors = [];
    var unit = blank(input.areaUnit) ? 'm2' : String(input.areaUnit); if (unit !== 'm2' && unit !== 'ft2') errors.push('areaUnit');
    var target = num(input.targetPct); if (target !== null && !(target >= 0 && target <= 100)) errors.push('targetPct');
    var types = [], typeErr = false;
    (input.types || []).slice(0, MAX).forEach(function (t, i) {
      t = t || {};
      if (blank(t.count) && blank(t.area) && blank(t.street) && blank(t.occupied) && blank(t.achieved)) return;
      var n = num(t.count), a = num(t.area), s = num(t.street), o = num(t.occupied), r = num(t.achieved);
      if (o === null) o = 0; if (r === null) r = s;
      if (!(whole(n) && n > 0) || !(a > 0 && a <= 1e6) || !(s >= 0 && s <= 1e7) || !(whole(o) && o <= n) || !(r >= 0 && r <= 1e7)) { errors.push('type' + (i + 1)); typeErr = true; return; }
      types.push({ row: i + 1, name: blank(t.name) ? 'Type ' + (i + 1) : String(t.name).trim(), count: n, area: a, street: s, occupied: o, achieved: r });
    });
    if (!typeErr && !types.length) errors.push('types');
    if (errors.length) return { valid: false, errors: errors };
    var T = { count: 0, occupied: 0, area: 0, occArea: 0, potential: 0, roll: 0, vacancy: 0, gap: 0, atTarget: 0 };
    types.forEach(function (t) {
      t.vacant = t.count - t.occupied; t.totalArea = t.count * t.area; t.occArea = t.occupied * t.area;
      t.potential = c(t.count * t.street); t.roll = c(t.occupied * t.achieved); t.vacancy = c(t.vacant * t.street); t.gap = c(t.occupied * (t.street - t.achieved));
      t.physical = p2(t.occupied / t.count * 100); t.economic = t.potential > 0 ? p2(t.roll / t.potential * 100) : null;
      t.rentPerArea = c(t.achieved / t.area); t.revPerArea = c(t.roll / t.totalArea);
      t.atTarget = target === null ? null : c(t.count * target / 100 * (t.occupied > 0 ? t.achieved : t.street));
      ['count', 'occupied', 'area', 'occArea', 'potential', 'roll', 'vacancy', 'gap'].forEach(function (k) { T[k] += k === 'area' ? t.totalArea : t[k]; });
      if (target !== null) T.atTarget += t.atTarget;
    });
    ['potential', 'roll', 'vacancy', 'gap', 'atTarget'].forEach(function (k) { T[k] = c(T[k]); });
    var physical = p2(T.occupied / T.count * 100);
    return { valid: true, errors: [], areaUnit: unit, units: T.count, occupied: T.occupied, vacant: T.count - T.occupied,
      area: Math.round(T.area * 100) / 100, occArea: Math.round(T.occArea * 100) / 100,
      physical: physical, areaOcc: p2(T.occArea / T.area * 100), economic: T.potential > 0 ? p2(T.roll / T.potential * 100) : null,
      potential: T.potential, roll: T.roll, rollYear: c(T.roll * 12), vacancy: T.vacancy, vacancyYear: c(T.vacancy * 12), gap: T.gap,
      avgRent: c(T.occupied > 0 ? T.roll / T.occupied : 0), revPerArea: c(T.roll / T.area), revPerAreaYear: c(T.roll * 12 / T.area),
      target: target, atTarget: target === null ? null : T.atTarget, uplift: target === null ? null : c(T.atTarget - T.roll),
      upliftYear: target === null ? null : c((T.atTarget - T.roll) * 12), types: types };
  }
  var api = { MAX: MAX, DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StorageCalc = api;
})(this);
