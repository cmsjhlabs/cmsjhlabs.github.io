(function (root) {
  // Carpet cleaning job price and profit (an estimate from the figures entered). Use one area unit throughout (square metres or square feet).
  //   carpet area = rooms x average room area (priced by room) or the measured area (priced by area)
  //   carpet price = rooms x price per room, or area x rate per unit of area
  //   items = stairs x price per step + sofa seats x price per seat + rug area x rug rate + rooms protected x stain protection per room
  //   job price = max(carpet price + items, minimum charge)
  //   hours on site = (carpet area + rug area) / production rate per hour + (stairs x minutes per step + seats x minutes per seat + set-up minutes) / 60
  //   chemicals = (carpet area + rug area) x chemical cost per unit of area + rooms protected x protector cost per room
  //   job cost = chemicals + hours x technician pay per hour + van and machine cost per job + travel km x cost per km
  //   profit = job price - job cost;  margin = profit / job price;  revenue per hour = job price / hours on site
  //   room equivalents = (carpet area + rug area) / average room area;  price per room equivalent = job price / room equivalents
  // Money is rounded to the cent. Prices are before any sales tax.
  var MODES = ['room', 'area'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { mode: 'room', rooms: 4, pricePerRoom: 45, avgRoomArea: 14, area: 56, ratePerArea: 3.5, stairs: 12, pricePerStep: 4,
    sofaSeats: 3, pricePerSeat: 30, rugArea: 4, rugRate: 8, protectRooms: 2, protectPerRoom: 15, protectCostPerRoom: 3, minCharge: 120,
    productionRate: 30, stepMinutes: 2, seatMinutes: 12, setupMinutes: 30, chemicalPerArea: 0.2, techPay: 32, vanPerJob: 18, travelKm: 20, kmCost: 0.7 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, cnt = function (x) { return x >= 0 && x <= 10000; }, pos = function (x) { return x > 0 && x <= 1e6; };
    v.mode = MODES.indexOf(input.mode) >= 0 ? input.mode : (blank(input.mode) ? 'room' : (errors.push('mode'), 'room'));
    var byRoom = v.mode === 'room';
    get('rooms', cnt); get('pricePerRoom', money); get('avgRoomArea', pos, true); get('area', function (x) { return x >= 0 && x <= 1e6; }); get('ratePerArea', money);
    get('stairs', cnt); get('pricePerStep', money); get('sofaSeats', cnt); get('pricePerSeat', money); get('rugArea', function (x) { return x >= 0 && x <= 1e5; }); get('rugRate', money);
    get('protectRooms', cnt); get('protectPerRoom', money); get('protectCostPerRoom', money); get('minCharge', money);
    get('productionRate', pos, true); get('stepMinutes', cnt); get('seatMinutes', cnt); get('setupMinutes', cnt);
    get('chemicalPerArea', money); get('techPay', money); get('vanPerJob', money); get('travelKm', function (x) { return x >= 0 && x <= 100000; }); get('kmCost', money);
    if (!errors.length) {
      var carpetArea0 = byRoom ? v.rooms * v.avgRoomArea : v.area;
      if (carpetArea0 + v.rugArea + v.stairs + v.sofaSeats <= 0) errors.push('work');
    }
    if (errors.length) return { valid: false, errors: errors };
    var carpetArea = byRoom ? v.rooms * v.avgRoomArea : v.area, cleanArea = carpetArea + v.rugArea;
    var carpetPrice = byRoom ? v.rooms * v.pricePerRoom : v.area * v.ratePerArea;
    var stairsPrice = v.stairs * v.pricePerStep, seatsPrice = v.sofaSeats * v.pricePerSeat, rugPrice = v.rugArea * v.rugRate, protectPrice = v.protectRooms * v.protectPerRoom;
    var subtotal = carpetPrice + stairsPrice + seatsPrice + rugPrice + protectPrice, minApplied = subtotal < v.minCharge - 1e-9, price = minApplied ? v.minCharge : subtotal;
    var areaHours = cleanArea / v.productionRate, extraMinutes = v.stairs * v.stepMinutes + v.sofaSeats * v.seatMinutes + v.setupMinutes, hours = areaHours + extraMinutes / 60;
    var chemicals = cleanArea * v.chemicalPerArea + v.protectRooms * v.protectCostPerRoom, labour = hours * v.techPay, travel = v.travelKm * v.kmCost;
    var cost = chemicals + labour + v.vanPerJob + travel, profit = price - cost, roomEq = cleanArea / v.avgRoomArea;
    return { valid: true, errors: [], inputs: v, byRoom: byRoom, carpetArea: c(carpetArea), cleanArea: c(cleanArea),
      carpetPrice: c(carpetPrice), stairsPrice: c(stairsPrice), seatsPrice: c(seatsPrice), rugPrice: c(rugPrice), protectPrice: c(protectPrice),
      subtotal: c(subtotal), minApplied: minApplied, price: c(price),
      areaHours: c(areaHours), extraMinutes: c(extraMinutes), hours: c(hours), chemicals: c(chemicals), labour: c(labour), travel: c(travel),
      jobCost: c(cost), profit: c(profit), isLoss: profit < -0.005, marginPct: price > 0 ? c(profit / price * 100) : null,
      revenuePerHour: hours > 0 ? c(price / hours) : null, profitPerHour: hours > 0 ? c(profit / hours) : null,
      roomEquivalents: c(roomEq), pricePerRoomEq: roomEq > 0 ? c(price / roomEq) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MODES: MODES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CarpetCleanCalc = api;
})(this);
