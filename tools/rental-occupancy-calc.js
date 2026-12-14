(function (root) {
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  // o: {available, booked, nightlyRevenue, cleaningFees, feePct, costs (optional)}
  function metrics(o) {
    var avail = num(o.available), booked = num(o.booked), rev = num(o.nightlyRevenue), clean = num(o.cleaningFees);
    var feePct = num(o.feePct), costs = Math.max(0, num(o.costs));
    var negative = avail < 0 || booked < 0 || rev < 0 || clean < 0 || feePct < 0;
    if (!(avail > 0) || negative || feePct > 100) return { valid: false, negative: negative, badFee: feePct > 100 };
    var gross = rev + clean, fees = gross * feePct / 100, net = gross - fees - costs;
    return { valid: true, available: avail, booked: booked, occupancy: booked / avail * 100,
      adr: booked > 0 ? rev / booked : null, revpar: rev / avail, gross: gross, fees: fees, costs: costs, net: net,
      netPerBookedNight: booked > 0 ? net / booked : null, netPerAvailableNight: net / avail,
      unbooked: Math.max(0, avail - booked), overbooked: booked > avail };
  }
  var api = { metrics: metrics };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RentalOccupancyCalc = api;
})(this);
