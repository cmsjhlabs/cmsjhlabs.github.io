(function (root) {
  // Pet boarding kennel and cattery occupancy, revenue and profit for a year (an estimate from the figures entered).
  //   off-peak nights = 365 - peak nights;  available unit-nights = units x 365
  //   occupied unit-nights per type = units x (off-peak nights x off-peak occupancy % + peak nights x peak occupancy %)
  //   revenue per type = units x (off-peak nights x off-peak % x rate + peak nights x peak % x rate x (1 + peak uplift %))
  //   stays = occupied unit-nights / average stay nights;  extras revenue = stays x extras per stay
  //   costs = monthly fixed costs (rent + staff + insurance + other) x 12 + occupied unit-nights x (food + cleaning per pet-night)
  //   profit = accommodation + extras - costs;  revenue per available unit-night = total revenue / available unit-nights
  //   break-even occupancy = fixed costs / (revenue per occupied night - variable cost per night) / available unit-nights,
  //     assuming the same mix of accommodation types and seasons
  // Money is rounded to the cent and percentages to 2 decimals.
  var MAX_TYPES = 5, NIGHTS = 365;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { types: [{ name: 'Standard dog kennel', units: 20, rate: 45 }, { name: 'Large dog suite', units: 6, rate: 70 }, { name: 'Cattery pen', units: 10, rate: 30 }],
    offPeakPct: 55, peakPct: 90, peakNights: 90, upliftPct: 20, extrasPerStay: 15, avgStay: 4,
    rent: 3000, staff: 15000, insurance: 400, otherFixed: '', foodPerNight: 3.5, cleaningPerNight: 2.5 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x <= 100; };
    var types = [];
    (input.types || []).slice(0, MAX_TYPES).forEach(function (t, i) {
      t = t || {}; var u = num(t.units), r = num(t.rate), nm = String(t.name == null ? '' : t.name).trim();
      if (u === null && r === null) { if (nm) errors.push('type' + (i + 1)); return; }
      if (u === null || r === null || !(u > 0 && u <= 10000 && Math.floor(u) === u) || !(r >= 0 && r <= 1e6)) { errors.push('type' + (i + 1)); return; }
      types.push({ n: i + 1, name: nm || 'Type ' + (i + 1), units: u, rate: r });
    });
    if (!types.length && !errors.length) errors.push('types');
    get('offPeakPct', pct, true); get('peakPct', pct);
    get('peakNights', function (x) { return x >= 0 && x <= NIGHTS && Math.floor(x) === x; });
    get('upliftPct', function (x) { return x >= -100 && x <= 500; });
    get('extrasPerStay', money);
    var st = num(input.avgStay); if (st === null) { if (v.extrasPerStay > 0) errors.push('avgStay'); v.avgStay = 0; } else if (!(st > 0 && st <= 365)) errors.push('avgStay'); else v.avgStay = st;
    ['rent', 'staff', 'insurance', 'otherFixed', 'foodPerNight', 'cleaningPerNight'].forEach(function (k) { get(k, money); });
    if (errors.length) return { valid: false, errors: errors };
    var off = NIGHTS - v.peakNights, occPerUnit = off * v.offPeakPct / 100 + v.peakNights * v.peakPct / 100, up = 1 + v.upliftPct / 100;
    var units = 0, avail = 0, occ = 0, acc = 0;
    var rows = types.map(function (t) {
      var a = t.units * NIGHTS, o = t.units * occPerUnit, rev = t.units * t.rate * (off * v.offPeakPct / 100 + v.peakNights * v.peakPct / 100 * up);
      units += t.units; avail += a; occ += o; acc += rev;
      return { name: t.name, units: t.units, rate: t.rate, peakRate: c(t.rate * up), available: a, occupied: c(o), revenue: c(rev), _rev: rev };
    });
    rows.forEach(function (r) { r.share = acc > 0 ? c(r._rev / acc * 100) : null; delete r._rev; });
    var stays = v.avgStay > 0 ? occ / v.avgStay : 0, extras = stays * v.extrasPerStay, revenue = acc + extras;
    var fixedMonth = v.rent + v.staff + v.insurance + v.otherFixed, fixed = fixedMonth * 12, varNight = v.foodPerNight + v.cleaningPerNight, variable = occ * varNight;
    var profit = revenue - fixed - variable, perOcc = occ > 0 ? revenue / occ : 0, contrib = perOcc - varNight;
    var beNights = contrib > 0 ? fixed / contrib : null, bePct = beNights === null ? null : beNights / avail * 100;
    return { valid: true, errors: [], inputs: v, rows: rows, units: units, offPeakNights: off,
      available: avail, occupied: c(occ), occupancyPct: c(occ / avail * 100), avgRate: occ > 0 ? c(acc / occ) : null,
      accommodation: c(acc), stays: c(stays), extras: c(extras), revenue: c(revenue), revenueMonth: c(revenue / 12),
      fixedMonth: c(fixedMonth), fixed: c(fixed), varPerNight: c(varNight), variable: c(variable), costs: c(fixed + variable),
      profit: c(profit), profitMonth: c(profit / 12), marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < 0,
      revPerAvailable: c(revenue / avail), revPerOccupied: occ > 0 ? c(perOcc) : null,
      breakEvenNights: beNights === null ? null : c(beNights), breakEvenPct: bePct === null ? null : c(bePct), breakEvenReachable: bePct !== null && bePct <= 100 };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_TYPES: MAX_TYPES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KennelCalc = api;
})(this);
