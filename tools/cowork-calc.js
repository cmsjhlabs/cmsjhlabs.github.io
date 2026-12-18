(function (root) {
  // Coworking space revenue, occupancy and profit for a month (an estimate from the figures entered).
  //   hot desks in use = hot desk members / members per desk (sharing ratio);  desks in use = hot desks in use + dedicated desks
  //   desk occupancy = desks in use / desks;  office occupancy = offices let / private offices
  //   MRR by plan = members (or desks, or offices) x monthly price; virtual = virtual members x price
  //   meeting room revenue = rooms x hours available a month x utilisation % x hourly rate;  day passes = passes x price
  //   total revenue = MRR + meeting rooms + day passes;  profit = revenue - rent - operating costs
  //   revenue per desk = total revenue / desks
  //   break-even occupancy = (costs - virtual, meeting room and day pass income) / space revenue at 100% occupancy,
  //     where space revenue at 100% = desks x desk revenue per desk in use + offices x office price
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { desks: 60, offices: 6, hotPrice: 250, hotMembers: 40, sharing: 2.5, dedicatedPrice: 400, dedicated: 24,
    officePrice: 1500, officesLet: 5, virtualPrice: 60, virtualMembers: 20, rooms: 2, roomHours: 200, roomUtil: 30, roomRate: 40,
    dayPasses: 80, dayPassPrice: 25, rent: 12000, opCosts: 9000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, whole = function (x) { return x >= 0 && x <= 100000 && Math.floor(x) === x; };
    get('desks', whole); get('offices', whole);
    if (!errors.length && v.desks + v.offices === 0) errors.push('desks');
    get('hotPrice', money); get('hotMembers', whole);
    var sh = num(input.sharing); if (sh === null) { if (v.hotMembers > 0) errors.push('sharing'); v.sharing = 1; } else if (!(sh >= 1 && sh <= 50)) errors.push('sharing'); else v.sharing = sh;
    get('dedicatedPrice', money); get('dedicated', whole);
    get('officePrice', money); get('officesLet', whole);
    get('virtualPrice', money); get('virtualMembers', whole);
    get('rooms', whole); get('roomHours', function (x) { return x >= 0 && x <= 744; }); get('roomUtil', function (x) { return x >= 0 && x <= 100; }); get('roomRate', money);
    get('dayPasses', whole); get('dayPassPrice', money); get('rent', money); get('opCosts', money);
    if (!errors.length && v.officesLet > v.offices) errors.push('officesLet');
    if (!errors.length && v.dedicated > v.desks) errors.push('dedicated');
    if (errors.length) return { valid: false, errors: errors };
    var hotDesks = v.hotMembers / v.sharing, inUse = hotDesks + v.dedicated;
    var plans = [
      { key: 'hot', name: 'Hot desk', count: v.hotMembers, price: v.hotPrice, mrr: v.hotMembers * v.hotPrice },
      { key: 'dedicated', name: 'Dedicated desk', count: v.dedicated, price: v.dedicatedPrice, mrr: v.dedicated * v.dedicatedPrice },
      { key: 'office', name: 'Private office', count: v.officesLet, price: v.officePrice, mrr: v.officesLet * v.officePrice },
      { key: 'virtual', name: 'Virtual membership', count: v.virtualMembers, price: v.virtualPrice, mrr: v.virtualMembers * v.virtualPrice }];
    var mrr = plans.reduce(function (s, p) { return s + p.mrr; }, 0);
    var roomHoursSold = v.rooms * v.roomHours * v.roomUtil / 100, roomRev = roomHoursSold * v.roomRate, dayRev = v.dayPasses * v.dayPassPrice;
    var revenue = mrr + roomRev + dayRev, costs = v.rent + v.opCosts, profit = revenue - costs;
    plans.forEach(function (p) { p.mrr = c(p.mrr); p.sharePct = revenue > 0 ? c(p.mrr / revenue * 100) : null; });
    var deskRev = plans[0].mrr + plans[1].mrr, perDeskInUse = inUse > 0 ? deskRev / inUse : 0;
    var fullSpace = v.desks * perDeskInUse + v.offices * v.officePrice;
    var spaceNow = deskRev + plans[2].mrr, other = plans[3].mrr + roomRev + dayRev, needSpace = costs - other;
    var be = fullSpace > 0 ? Math.max(0, needSpace) / fullSpace * 100 : null;
    return { valid: true, errors: [], inputs: v, plans: plans, hotDesksUsed: c(hotDesks), desksInUse: c(inUse),
      deskOccupancyPct: v.desks > 0 ? c(inUse / v.desks * 100) : null, overbooked: inUse > v.desks + 1e-9,
      officeOccupancyPct: v.offices > 0 ? c(v.officesLet / v.offices * 100) : null,
      members: v.hotMembers + v.dedicated + v.virtualMembers, mrr: c(mrr), roomHoursSold: c(roomHoursSold), roomRevenue: c(roomRev), dayPassRevenue: c(dayRev),
      revenue: c(revenue), revenueYear: c(revenue * 12), costs: c(costs), profit: c(profit), profitYear: c(profit * 12),
      marginPct: revenue > 0 ? c(profit / revenue * 100) : null, isLoss: profit < 0,
      revenuePerDesk: v.desks > 0 ? c(revenue / v.desks) : null, revenuePerDeskInUse: inUse > 0 ? c(perDeskInUse) : null,
      spaceRevenueFull: c(fullSpace), spaceOccupancyPct: fullSpace > 0 ? c(spaceNow / fullSpace * 100) : null,
      breakEvenPct: be === null ? null : c(be), breakEvenReachable: be !== null && be <= 100, otherCovers: needSpace <= 0 };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoworkCalc = api;
})(this);
