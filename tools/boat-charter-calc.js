(function (root) {
  // Boat charter and tour trip profit (an estimate from the figures entered).
  //   pricing 'perPerson': ticket revenue = price per person x passengers;  'charter': ticket revenue = charter price
  //   trip revenue = ticket revenue + extras per person x passengers;  card fees = trip revenue x card fee %
  //   fuel = fuel per engine hour x engine hours x fuel price;  running = running cost per engine hour x engine hours
  //   crew = crew count x pay per trip;  consumables = bait and consumables per person x passengers
  //   trip costs = fuel + running + crew + marina and launch fees + consumables + card fees;  profit per trip = revenue - costs
  //   seat occupancy = passengers / seats
  //   break-even passengers (per person) = trip costs that do not change with passengers
  //       / ((price + extras) x (1 - card %) - consumables per person), rounded up
  //   break-even charter price = (fixed trip costs + consumables) / (1 - card %) - extras
  //   trips run = trips scheduled x (1 - weather cancellation %);  monthly profit = trips run x profit per trip - fixed monthly costs
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { pricing: 'perPerson', pricePerPerson: 120, charterPrice: 1500, passengers: 10, seats: 12, extrasPerPerson: 15,
    hours: 5, fuelPerHour: 40, fuelPrice: 1.9, runningPerHour: 25, crew: 2, crewPay: 200, marinaFees: 60, consumablesPerPerson: 8,
    cardFeePct: 2, cancelPct: 15, tripsPerMonth: 20, fixedMonthly: 2500 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, whole = function (lo, hi) { return function (x) { return x >= lo && x <= hi && Math.floor(x) === x; }; };
    v.pricing = input.pricing === 'charter' ? 'charter' : 'perPerson';
    if (v.pricing === 'charter') { get('charterPrice', money, true); v.pricePerPerson = 0; } else { get('pricePerPerson', money, true); v.charterPrice = 0; }
    get('passengers', whole(0, 10000), true); get('seats', whole(1, 10000), true); get('extrasPerPerson', money);
    get('hours', function (x) { return x > 0 && x <= 240; }, true); get('fuelPerHour', function (x) { return x >= 0 && x <= 1e5; }); get('fuelPrice', money);
    get('runningPerHour', money); get('crew', whole(0, 1000)); get('crewPay', money); get('marinaFees', money); get('consumablesPerPerson', money);
    get('cardFeePct', function (x) { return x >= 0 && x < 50; }); get('cancelPct', function (x) { return x >= 0 && x <= 100; });
    get('tripsPerMonth', function (x) { return x >= 0 && x <= 1000; }); get('fixedMonthly', money);
    if (!errors.length && v.passengers > v.seats) errors.push('passengers');
    if (errors.length) return { valid: false, errors: errors };
    var n = v.passengers, card = v.cardFeePct / 100;
    var tickets = v.pricing === 'charter' ? v.charterPrice : v.pricePerPerson * n, extras = v.extrasPerPerson * n, revenue = tickets + extras;
    var fuelUsed = v.fuelPerHour * v.hours, fuel = fuelUsed * v.fuelPrice, running = v.runningPerHour * v.hours, crew = v.crew * v.crewPay;
    var consumables = v.consumablesPerPerson * n, fees = revenue * card, fixedTrip = fuel + running + crew + v.marinaFees;
    var cost = fixedTrip + consumables + fees, profit = revenue - cost;
    var be = null, beExact = null, beCharter = null, perHead = null;
    if (v.pricing === 'perPerson') {
      perHead = (v.pricePerPerson + v.extrasPerPerson) * (1 - card) - v.consumablesPerPerson;
      if (perHead > 0) { beExact = fixedTrip / perHead; be = Math.ceil(beExact - 1e-9); }
    } else beCharter = (fixedTrip + consumables) / (1 - card) - extras;
    var run = v.tripsPerMonth * (1 - v.cancelPct / 100), monthly = run * profit - v.fixedMonthly;
    return { valid: true, errors: [], inputs: v, tickets: c(tickets), extras: c(extras), revenue: c(revenue), fuelUsed: c(fuelUsed), fuel: c(fuel),
      running: c(running), crewCost: c(crew), marina: c(v.marinaFees), consumables: c(consumables), cardFees: c(fees), fixedTripCost: c(fixedTrip),
      cost: c(cost), profit: c(profit), isLoss: profit < -0.005, marginPct: revenue > 0 ? c(profit / revenue * 100) : null,
      profitPerPassenger: n > 0 ? c(profit / n) : null, revenuePerHour: c(revenue / v.hours), fuelPct: revenue > 0 ? c(fuel / revenue * 100) : null,
      occupancyPct: c(n / v.seats * 100), contributionPerPassenger: perHead === null ? null : c(perHead),
      breakEvenPassengers: be, breakEvenPassengersExact: beExact === null ? null : c(beExact), breakEvenOverSeats: be !== null && be > v.seats,
      breakEvenCharterPrice: beCharter === null ? null : c(beCharter),
      tripsRun: c(run), tripsCancelled: c(v.tripsPerMonth - run), monthlyRevenue: c(run * revenue), lostRevenue: c((v.tripsPerMonth - run) * revenue),
      monthlyTripProfit: c(run * profit), monthlyProfit: c(monthly), monthlyLoss: monthly < -0.005,
      breakEvenTrips: profit > 0 ? c(v.fixedMonthly / profit) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BoatCharterCalc = api;
})(this);
