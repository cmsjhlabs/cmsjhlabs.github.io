(function (root) {
  // Walking tour price and profit per departure (an estimate from the figures entered).
  //   paying guests = seats sold x (1 - no-show %)  (no-shows are bookings that do not turn up and are not charged)
  //   agent guests = paying guests x agent share %;  direct guests = the rest
  //   gross ticket revenue = paying guests x ticket price
  //   agent commission = agent guests x price x commission %;  card fees = direct guests x price x card fee %  (agents collect their own payments)
  //   net revenue = gross - commission - card fees;  costs = guide pay per tour + paying guests x entry fees per guest
  //   profit per departure = net revenue - costs;  margin % = profit / gross revenue;  profit per week = profit x departures per week
  //   contribution per guest = price x (1 - agent share x commission % - direct share x card fee %) - entry fees per guest
  //   break-even guests = guide pay / contribution per guest, rounded up;  bookings needed = break-even guests / (1 - no-show %), rounded up
  //   fill % needed = bookings needed / capacity
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { capacity: 25, seatsSold: 20, ticketPrice: 40, agentSharePct: 50, agentCommissionPct: 25, guidePay: 150, entryFeePerGuest: 6,
    noShowPct: 10, cardFeePct: 2, departuresPerWeek: 6 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, pct = function (x) { return x >= 0 && x <= 100; }, whole = function (x) { return Math.floor(x) === x; };
    get('capacity', function (x) { return x > 0 && x <= 1000 && whole(x); }, true); get('seatsSold', function (x) { return x >= 0 && x <= 1000 && whole(x); });
    get('ticketPrice', money); get('agentSharePct', pct); get('agentCommissionPct', pct); get('guidePay', money); get('entryFeePerGuest', money);
    get('noShowPct', function (x) { return x >= 0 && x < 100; }); get('cardFeePct', pct); get('departuresPerWeek', function (x) { return x >= 0 && x <= 200; });
    if (errors.length) return { valid: false, errors: errors };
    if (v.seatsSold > v.capacity) return { valid: false, errors: ['seatsSold'] };
    var show = 1 - v.noShowPct / 100, a = v.agentSharePct / 100, p = v.ticketPrice;
    var guests = v.seatsSold * show, agentG = guests * a, directG = guests - agentG, gross = guests * p;
    var comm = agentG * p * v.agentCommissionPct / 100, card = directG * p * v.cardFeePct / 100, net = gross - comm - card;
    var entry = guests * v.entryFeePerGuest, costs = v.guidePay + entry, profit = net - costs;
    var contrib = p * (1 - a * v.agentCommissionPct / 100 - (1 - a) * v.cardFeePct / 100) - v.entryFeePerGuest;
    var beGuests = contrib > 0 ? Math.ceil(v.guidePay / contrib - 1e-9) : null, beBookings = beGuests === null ? null : Math.ceil(beGuests / show - 1e-9);
    return { valid: true, errors: [], inputs: v,
      payingGuests: c(guests), noShows: c(v.seatsSold - guests), agentGuests: c(agentG), directGuests: c(directG), soldFillPct: c(v.seatsSold / v.capacity * 100),
      grossRevenue: c(gross), commission: c(comm), cardFees: c(card), netRevenue: c(net), entryFees: c(entry), totalCosts: c(costs),
      profit: c(profit), marginPct: gross > 0 ? c(profit / gross * 100) : null, isLoss: profit < -0.005, profitPerSeatSold: v.seatsSold > 0 ? c(profit / v.seatsSold) : null,
      profitPerWeek: c(profit * v.departuresPerWeek), contributionPerGuest: c(contrib),
      breakEvenGuests: beGuests, breakEvenBookings: beBookings, fillNeededPct: beBookings === null ? null : c(beBookings / v.capacity * 100),
      breakEvenOverCapacity: beBookings !== null && beBookings > v.capacity,
      fullProfit: c(v.capacity * show * contrib - v.guidePay) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TourCalc = api;
})(this);
