(function (root) {
  // Escape room occupancy and revenue (an estimate from the figures entered).
  //   slot = game minutes + reset minutes;  sessions per room per day = floor(opening hours x 60 / slot)
  //   sessions available per week = rooms x sessions per room per day x days open;  sessions sold = available x occupancy %
  //   revenue per booking = players per booking x price per player;  revenue per week = sessions sold x revenue per booking
  //   revenue per month = revenue per week x 52 / 12;  revenue per available room hour = revenue per week / (rooms x opening hours x days)
  //   staff cost per week = staff hours per day x rate x days;  staff cost % = staff cost / revenue
  //   game build cost per month = rooms x build cost / expected life in months
  //   monthly profit = revenue - variable cost per booking x bookings - staff - rent and fixed costs - game build cost per month
  //   break-even occupancy = (staff + fixed + game build per month) / (sessions available per month x (revenue - variable cost per booking))
  //   payback months for a new room = build cost / one room's share of monthly profit before game build costs
  //       (assumes the new room sells at the same occupancy with no extra staff or rent)
  // Money is rounded to the cent.
  var WEEKS_PER_MONTH = 52 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { rooms: 3, gameMinutes: 60, resetMinutes: 15, openHours: 10, daysPerWeek: 6, players: 4, pricePerPlayer: 35, occupancyPct: 45,
    varCostPerBooking: 5, staffHours: 20, staffRate: 28, fixedMonthly: 9000, buildCost: 30000, lifeMonths: 24 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, whole = function (lo, hi) { return function (x) { return x >= lo && x <= hi && Math.floor(x) === x; }; };
    get('rooms', whole(1, 100), true); get('gameMinutes', function (x) { return x > 0 && x <= 600; }, true); get('resetMinutes', function (x) { return x >= 0 && x <= 600; });
    get('openHours', function (x) { return x > 0 && x <= 24; }, true); get('daysPerWeek', whole(1, 7), true);
    get('players', function (x) { return x > 0 && x <= 100; }, true); get('pricePerPlayer', money, true);
    get('occupancyPct', function (x) { return x >= 0 && x <= 100; }, true); get('varCostPerBooking', money);
    get('staffHours', function (x) { return x >= 0 && x <= 1000; }); get('staffRate', money); get('fixedMonthly', money);
    get('buildCost', money); get('lifeMonths', function (x) { return x >= 0 && x <= 600; });
    if (!errors.length && v.buildCost > 0 && !(v.lifeMonths > 0)) errors.push('lifeMonths');
    var slot = (v.gameMinutes || 0) + (v.resetMinutes || 0);
    if (!errors.length && Math.floor(v.openHours * 60 / slot + 1e-9) < 1) errors.push('openHours');
    if (errors.length) return { valid: false, errors: errors };
    var perDay = Math.floor(v.openHours * 60 / slot + 1e-9), avail = v.rooms * perDay * v.daysPerWeek, sold = avail * v.occupancyPct / 100;
    var perBooking = v.players * v.pricePerPlayer, week = sold * perBooking, month = week * WEEKS_PER_MONTH;
    var roomHours = v.rooms * v.openHours * v.daysPerWeek, staffWeek = v.staffHours * v.staffRate * v.daysPerWeek, staffMonth = staffWeek * WEEKS_PER_MONTH;
    var varMonth = sold * v.varCostPerBooking * WEEKS_PER_MONTH, build = v.lifeMonths > 0 ? v.rooms * v.buildCost / v.lifeMonths : 0;
    var beforeBuild = month - varMonth - staffMonth - v.fixedMonthly, profit = beforeBuild - build;
    var contrib = perBooking - v.varCostPerBooking, availMonth = avail * WEEKS_PER_MONTH;
    var beOcc = contrib > 0 && availMonth > 0 ? (staffMonth + v.fixedMonthly + build) / (availMonth * contrib) * 100 : null;
    var share = beforeBuild / v.rooms, payback = v.buildCost > 0 && share > 0 ? v.buildCost / share : null;
    return { valid: true, errors: [], inputs: v, slotMinutes: slot, idleMinutesPerDay: c(v.openHours * 60 - perDay * slot), sessionsPerRoomDay: perDay,
      sessionsAvailable: avail, sessionsSold: c(sold), playersPerWeek: c(sold * v.players), revenuePerBooking: c(perBooking),
      revenueWeek: c(week), revenueMonth: c(month), revenuePerRoomHour: c(week / roomHours), revenuePerSessionAvailable: c(week / avail),
      staffWeek: c(staffWeek), staffMonth: c(staffMonth), staffPct: week > 0 ? c(staffWeek / week * 100) : null,
      variableMonth: c(varMonth), fixedMonthly: c(v.fixedMonthly), buildMonth: c(build), profitBeforeBuild: c(beforeBuild),
      monthlyProfit: c(profit), isLoss: profit < -0.005, marginPct: month > 0 ? c(profit / month * 100) : null,
      breakEvenOccupancyPct: beOcc === null ? null : c(beOcc), breakEvenOver100: beOcc !== null && beOcc > 100,
      breakEvenSessionsWeek: beOcc === null ? null : c(avail * beOcc / 100),
      paybackMonths: payback === null ? null : c(payback), paybackBeyondLife: payback !== null && payback > v.lifeMonths };
  }
  var api = { DEFAULTS: DEFAULTS, WEEKS_PER_MONTH: WEEKS_PER_MONTH, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EscapeRoomCalc = api;
})(this);
