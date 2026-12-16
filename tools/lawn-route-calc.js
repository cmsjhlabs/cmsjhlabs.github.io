(function (root) {
  // Lawn mowing price and route profit (up to 15 customers, one visit each on a route day):
  //   drive minutes = km from the previous stop / drive speed x 60 (0 when the speed is blank or 0)
  //   hours = (minutes on site + drive minutes) / 60;  worker-hours = hours x crew
  //   labour = worker-hours x hourly labour cost;  fuel = km x fuel cost per km;  cost = labour + fuel
  //   profit = price - cost;  effective rate = (price - fuel) / worker-hours  (what the visit earns per worker-hour, after fuel)
  //   flagged "Below target" when that rate (rounded to the cent) is under the target rate, "Loss" when profit is negative
  //   price needed = target rate x worker-hours + fuel;  monthly = visits a month x price (or profit)
  // Route-day totals add the customers once; the rate there is (total price - total fuel) / total worker-hours.
  // Money is rounded to the cent at each step.
  var MAX = 15;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r6(x) { return Math.round(x * 1e6) / 1e6; }
  var DEFAULTS = { labour: 20, crew: 1, fuelCost: 0.4, speed: 40, target: 40, customers: [
    { name: 'Oak Street', price: 45, minutes: 30, km: 6, visits: 4 },
    { name: 'Maple Avenue', price: 60, minutes: 50, km: 3, visits: 4 },
    { name: 'Cedar Court', price: 35, minutes: 40, km: 4, visits: 2 },
    { name: 'Birch Lane (large lawn)', price: 120, minutes: 120, km: 12, visits: 2 },
    { name: 'Elm Road (far out)', price: 40, minutes: 45, km: 18, visits: 2 },
    { name: 'Pine Close', price: 30, minutes: 35, km: 2, visits: 4 },
    { name: 'Willow Way', price: 50, minutes: 60, km: 8, visits: 1 },
    { name: 'Ash Grove', price: 25, minutes: 40, km: 5, visits: 4 }] };
  // [min, max, value used when blank]
  var RULES = { labour: [0, 1000, 0], crew: [1, 50, 1], fuelCost: [0, 100, 0], speed: [0, 200, 0], target: [0, 10000, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {}, rows = [];
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) x = r[2];
      if (!(x >= r[0] && x <= r[1]) || (k === 'crew' && Math.floor(x) !== x)) errors.push(k); else v[k] = x;
    });
    (input.customers || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim(), p = num(a.price), m = num(a.minutes), k = num(a.km), f = num(a.visits);
      if (!name && p === null && m === null && k === null && f === null) return;
      if (p === null) p = 0; if (k === null) k = 0; if (f === null) f = 1;
      if (!(p >= 0 && p <= 1e6) || !(m > 0 && m <= 1440) || !(k >= 0 && k <= 2000) || !(f >= 0 && f <= 31)) { errors.push('customer' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Customer ' + (i + 1), price: c(p), minutes: m, km: k, visits: f });
    });
    if (!errors.length && !rows.length) errors.push('customers');
    if (errors.length) return { valid: false, errors: errors };
    var T = { price: 0, hours: 0, labour: 0, fuel: 0, minutes: 0, drive: 0, km: 0 }, below = 0, loss = 0, mRev = 0, mProfit = 0, best = null, worst = null;
    var list = rows.map(function (r) {
      var drive = v.speed > 0 ? r6(r.km / v.speed * 60) : 0, hours = r6((r.minutes + drive) / 60), wh = r6(hours * v.crew);
      var labour = c(wh * v.labour), fuel = c(r.km * v.fuelCost), cost = c(labour + fuel), profit = c(r.price - cost);
      var rate = c((r.price - fuel) / wh), needed = c(v.target * wh + fuel), isLoss = profit < 0, isBelow = rate < v.target;
      var status = isLoss ? 'Loss' : isBelow ? 'Below target' : 'OK';
      if (isBelow) below++; if (isLoss) loss++;
      T.price = c(T.price + r.price); T.hours = r6(T.hours + hours); T.labour = c(T.labour + labour); T.fuel = c(T.fuel + fuel);
      T.minutes += r.minutes; T.drive = r6(T.drive + drive); T.km += r.km;
      mRev = c(mRev + c(r.price * r.visits)); mProfit = c(mProfit + c(profit * r.visits));
      var o = { row: r.row, name: r.name, price: r.price, minutes: r.minutes, km: r.km, visits: r.visits, driveMinutes: drive, hours: hours, workerHours: wh,
        labour: labour, fuel: fuel, cost: cost, profit: profit, rate: rate, needed: needed, raise: isBelow ? c(Math.max(needed - r.price, 0)) : 0,
        status: status, below: isBelow, loss: isLoss, monthlyRevenue: c(r.price * r.visits), monthlyProfit: c(profit * r.visits) };
      if (best === null || rate > best.rate) best = o; if (worst === null || rate < worst.rate) worst = o;
      return o;
    });
    var cost = c(T.labour + T.fuel), wh = r6(T.hours * v.crew);
    return { valid: true, errors: [], customers: list, count: list.length, below: below, loss: loss,
      route: { price: T.price, onSiteMinutes: r6(T.minutes), driveMinutes: T.drive, km: r6(T.km), hours: T.hours, workerHours: wh, labour: T.labour, fuel: T.fuel, cost: cost,
        profit: c(T.price - cost), rate: c((T.price - T.fuel) / wh) },
      month: { revenue: mRev, profit: mProfit }, best: best.name, worst: worst.name, target: v.target, crew: v.crew };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LawnRouteCalc = api;
})(this);
