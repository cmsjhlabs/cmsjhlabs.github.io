(function (root) {
  // Exact conversion constants.
  var L_PER_USGAL = 3.785411784, L_PER_UKGAL = 4.54609, KM_PER_MI = 1.609344;
  var L_PER = { L: 1, usgal: L_PER_USGAL, ukgal: L_PER_UKGAL };
  var KM_PER = { km: 1, mi: KM_PER_MI };
  // L/100km = K / mpg, with K = 100 x litres per gallon / km per mile (235.21 US, 282.48 UK).
  var K_US = 100 * L_PER_USGAL / KM_PER_MI, K_UK = 100 * L_PER_UKGAL / KM_PER_MI;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  // Blank -> null, not a number -> NaN.
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/,/g, '').trim()); return isFinite(n) ? n : NaN; }
  // Any consumption figure -> L/100km. mpg of 0 has no L/100km equivalent (returns NaN).
  function toL100(value, unit) {
    if (unit === 'mpgus') return value > 0 ? K_US / value : NaN;
    if (unit === 'mpguk') return value > 0 ? K_UK / value : NaN;
    return value;
  }
  function fromL100(l100) {
    return { l100: l100, mpgUS: l100 > 0 ? K_US / l100 : null, mpgUK: l100 > 0 ? K_UK / l100 : null, kmPerL: l100 > 0 ? 100 / l100 : null };
  }
  function bad(errors, field) { errors.push(field); }
  // (a) Trip cost. o: { distance, distUnit km|mi, cons, consUnit l100km|mpgus|mpguk, price (optional), priceUnit L|usgal|ukgal }
  function trip(o) {
    o = o || {};
    var errors = [], d = num(o.distance), c = num(o.cons), p = num(o.price);
    var km = KM_PER[o.distUnit] || 1, lp = L_PER[o.priceUnit] || 1;
    if (d === null || !(d >= 0)) bad(errors, 'distance');
    var l100 = c === null || !(c >= 0) ? NaN : toL100(c, o.consUnit);
    if (!(l100 >= 0)) bad(errors, 'cons');
    if (p !== null && !(p >= 0)) bad(errors, 'price');
    if (errors.length) return { valid: false, errors: errors };
    var dkm = d * km, litres = dkm * l100 / 100, perL = p === null ? null : p / lp;
    var cost = perL === null ? null : litres * perL;
    return { valid: true, errors: [], km: dkm, miles: dkm / KM_PER_MI, litres: litres, usGal: litres / L_PER_USGAL, ukGal: litres / L_PER_UKGAL,
      conv: fromL100(l100), pricePerL: perL, cost: cost,
      costPerKm: cost === null || dkm === 0 ? null : cost / dkm, costPerMile: cost === null || dkm === 0 ? null : cost / dkm * KM_PER_MI };
  }
  // (b) Consumption from a full-tank fill-up. o: { distance, distUnit, volume, volUnit L|usgal|ukgal, price (optional, per volUnit) }
  function fillup(o) {
    o = o || {};
    var errors = [], d = num(o.distance), v = num(o.volume), p = num(o.price);
    var km = KM_PER[o.distUnit] || 1, lv = L_PER[o.volUnit] || 1;
    if (d === null || !(d > 0)) bad(errors, 'distance');
    if (v === null || !(v > 0)) bad(errors, 'volume');
    if (p !== null && !(p >= 0)) bad(errors, 'price');
    if (errors.length) return { valid: false, errors: errors };
    var dkm = d * km, litres = v * lv, l100 = litres / dkm * 100, cost = p === null ? null : v * p;
    return { valid: true, errors: [], km: dkm, miles: dkm / KM_PER_MI, litres: litres, conv: fromL100(l100), cost: cost,
      costPerKm: cost === null ? null : cost / dkm, costPerMile: cost === null ? null : cost / dkm * KM_PER_MI };
  }
  // (c) Cost per km / mile over a year. o: { distance (per year), distUnit, cons, consUnit, price, priceUnit, running: [amounts per year] }
  function running(o) {
    o = o || {};
    var errors = [], d = num(o.distance), c = num(o.cons), p = num(o.price), other = 0;
    var km = KM_PER[o.distUnit] || 1, lp = L_PER[o.priceUnit] || 1;
    if (d === null || !(d >= 0)) bad(errors, 'distance');
    var l100 = c === null || !(c >= 0) ? NaN : toL100(c, o.consUnit);
    if (!(l100 >= 0)) bad(errors, 'cons');
    if (p === null || !(p >= 0)) bad(errors, 'price');
    (o.running || []).forEach(function (x, i) { var n = num(x); if (n === null) return; if (!(n >= 0)) bad(errors, 'running' + i); else other += n; });
    if (errors.length) return { valid: false, errors: errors };
    var dkm = d * km, litres = dkm * l100 / 100, fuel = litres * p / lp, total = fuel + other;
    return { valid: true, errors: [], km: dkm, miles: dkm / KM_PER_MI, litres: litres, fuelCost: fuel, otherCost: other, total: total, perMonth: total / 12,
      fuelPerKm: dkm === 0 ? null : fuel / dkm, costPerKm: dkm === 0 ? null : total / dkm, costPerMile: dkm === 0 ? null : total / dkm * KM_PER_MI };
  }
  var api = { L_PER_USGAL: L_PER_USGAL, L_PER_UKGAL: L_PER_UKGAL, KM_PER_MI: KM_PER_MI, K_US: K_US, K_UK: K_UK,
    num: num, toL100: toL100, fromL100: fromL100, trip: trip, fillup: fillup, running: running };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FuelCalc = api;
})(this);
