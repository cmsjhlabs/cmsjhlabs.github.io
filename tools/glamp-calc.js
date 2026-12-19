(function (root) {
  // Glamping site occupancy, ADR, RevPAR and profit per year (an estimate from the figures entered).
  //   available site-nights = sites x nights open;  occupancy = nights booked / available
  //   accommodation revenue = nights booked x average nightly rate;  ADR = accommodation revenue / nights booked
  //   RevPAR = accommodation revenue / available site-nights;  stays = nights booked / average stay length
  //   commission = accommodation revenue x share of bookings via channels x commission %
  //   cleaning = stays x cleaning and linen per stay;  add-ons = stays x add-on income per stay
  //   profit = accommodation revenue + add-ons - commission - cleaning - fixed costs;  profit per site = profit / sites
  //   contribution per booked night = rate x (1 - channel share x commission %) + (add-on - cleaning) / stay length
  //   break-even occupancy = fixed costs / contribution per night / available site-nights
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { sites: 6, nightsOpen: 240, nightsBooked: 900, nightlyRate: 180, channelSharePct: 60, commissionPct: 15,
    cleaningPerStay: 45, avgStayNights: 2.5, addOnPerStay: 30, fixedCosts: 60000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('sites', function (x) { return x >= 1 && x <= 10000 && Math.floor(x) === x; }, true);
    get('nightsOpen', function (x) { return x >= 1 && x <= 366; }, true);
    get('nightsBooked', function (x) { return x >= 0 && (!(v.sites > 0) || !(v.nightsOpen > 0) || x <= v.sites * v.nightsOpen + 1e-9); });
    get('nightlyRate', money); get('channelSharePct', pct); get('commissionPct', pct); get('cleaningPerStay', money);
    get('avgStayNights', function (x) { return x >= 1 && x <= 366; }, true); get('addOnPerStay', money); get('fixedCosts', money);
    if (errors.length) return { valid: false, errors: errors };
    var avail = v.sites * v.nightsOpen, room = v.nightsBooked * v.nightlyRate, stays = v.nightsBooked / v.avgStayNights;
    var commRate = v.channelSharePct / 100 * v.commissionPct / 100, comm = room * commRate, clean = stays * v.cleaningPerStay, addons = stays * v.addOnPerStay;
    var rev = room + addons, profit = rev - comm - clean - v.fixedCosts;
    var perNight = v.nightlyRate * (1 - commRate) + (v.addOnPerStay - v.cleaningPerStay) / v.avgStayNights;
    var beNights = perNight > 0 ? v.fixedCosts / perNight : null;
    return { valid: true, errors: [], inputs: v,
      availableNights: avail, occupancyPct: c(v.nightsBooked / avail * 100), roomRevenue: c(room), adr: v.nightsBooked > 0 ? c(v.nightlyRate) : null,
      revpar: c(room / avail), stays: c(stays), commission: c(comm), cleaning: c(clean), addOnIncome: c(addons), totalRevenue: c(rev),
      trevpar: c(rev / avail), netAdr: c(v.nightlyRate * (1 - commRate)), profit: c(profit), profitPerSite: c(profit / v.sites), isLoss: profit < -0.005,
      marginPct: rev > 0 ? c(profit / rev * 100) : null, contributionPerNight: c(perNight),
      breakEvenNights: beNights === null ? null : Math.ceil(beNights - 1e-9), breakEvenOccupancyPct: beNights === null ? null : c(beNights / avail * 100),
      breakEvenOverCapacity: beNights !== null && beNights > avail + 1e-9 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GlampCalc = api;
})(this);
