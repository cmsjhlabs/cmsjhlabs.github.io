(function (root) {
  // Vending machine route profit (up to 15 machines), all per month:
  //   cost of goods = sales x COGS %;  commission = sales x commission %;  km = visits x km per visit;  travel = km x cost per km
  //   net profit = sales - cost of goods - commission - fixed fee - travel
  //   profit per visit = net / visits;  hours = visits x minutes per visit / 60;  hourly rate = net / hours
  //   payback months = machine price / net (only when net > 0);  below target when net < target monthly profit
  //   route totals add every machine; route payback = total machine prices / total net
  var MAX = 15;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + 1e-7) / 10; }
  function inR(v, lo, hi) { return v >= lo && v <= hi; }
  var M = function (name, sales, cogs, commission, fee, visits, km, minutes, price) { return { name: name, sales: sales, cogs: cogs, commission: commission, fee: fee, visits: visits, km: km, minutes: minutes, price: price }; };
  var DEFAULTS = { costPerKm: 0.3, target: 150, machines: [
    M('Gym foyer snack', 900, 45, 15, '', 4, 12, 30, 3000),
    M('Office drinks', 650, 50, 10, '', 4, 8, 25, 2500),
    M('Car wash combo', 420, 50, 20, 25, 4, 20, 30, 2800),
    M('Apartment lobby', 300, 50, 10, '', 2, 15, 30, 2000),
    M('Warehouse break room', 1100, 45, 15, '', 6, 18, 35, 3500)] };
  function calculate(input) {
    input = input || {}; var errors = [], rows = [];
    var cpk = num(input.costPerKm), target = num(input.target);
    if (cpk === null) cpk = 0;
    if (!(cpk >= 0 && cpk <= 100)) errors.push('costPerKm');
    if (target !== null && !(target >= -1e7 && target <= 1e7)) errors.push('target');
    (input.machines || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim();
      var v = { sales: num(a.sales), cogs: num(a.cogs), commission: num(a.commission), fee: num(a.fee), visits: num(a.visits), km: num(a.km), minutes: num(a.minutes), price: num(a.price) };
      if (!name && Object.keys(v).every(function (k) { return v[k] === null; })) return;
      Object.keys(v).forEach(function (k) { if (v[k] === null) v[k] = 0; });
      if (!inR(v.sales, 0, 1e7) || !inR(v.cogs, 0, 100) || !inR(v.commission, 0, 100) || !inR(v.fee, 0, 1e6) || !inR(v.visits, 0, 100) ||
        !inR(v.km, 0, 1e4) || !inR(v.minutes, 0, 1440) || !inR(v.price, 0, 1e7)) { errors.push('machine' + (i + 1)); return; }
      v.row = i + 1; v.name = name || 'Machine ' + (i + 1); rows.push(v);
    });
    if (!errors.length && !rows.length) errors.push('machines');
    if (errors.length) return { valid: false, errors: errors };
    var T = { sales: 0, goods: 0, commission: 0, fees: 0, km: 0, travel: 0, net: 0, visits: 0, minutes: 0, price: 0 };
    var list = rows.map(function (o) {
      var goods = c(o.sales * o.cogs / 100), comm = c(o.sales * o.commission / 100), km = Math.round(o.visits * o.km * 100) / 100, travel = c(km * cpk);
      var net = c(o.sales - goods - comm - o.fee - travel), mins = o.visits * o.minutes, hours = Math.round(mins / 60 * 100) / 100;
      T.sales = c(T.sales + o.sales); T.goods = c(T.goods + goods); T.commission = c(T.commission + comm); T.fees = c(T.fees + o.fee);
      T.km = Math.round((T.km + km) * 100) / 100; T.travel = c(T.travel + travel); T.net = c(T.net + net); T.visits += o.visits; T.minutes += mins; T.price = c(T.price + o.price);
      return { row: o.row, name: o.name, sales: c(o.sales), goods: goods, commission: comm, fee: c(o.fee), visits: o.visits, km: km, travel: travel, net: net,
        margin: o.sales > 0 ? r1(net / o.sales * 100) : null, perVisit: o.visits > 0 ? c(net / o.visits) : null, hours: hours,
        perHour: mins > 0 ? c(net / (mins / 60)) : null, price: c(o.price), payback: o.price > 0 && net > 0 ? r1(o.price / net) : null,
        below: target !== null && net < target };
    });
    var best = list[0], worst = list[0];
    list.forEach(function (o) { if (o.net > best.net) best = o; if (o.net < worst.net) worst = o; });
    var below = list.filter(function (o) { return o.below; });
    return { valid: true, errors: [], machines: list, count: list.length, costPerKm: cpk, target: target,
      sales: T.sales, goods: T.goods, commission: T.commission, fees: T.fees, km: T.km, travel: T.travel, net: T.net, loss: T.net < 0,
      margin: T.sales > 0 ? r1(T.net / T.sales * 100) : null, visits: T.visits, hours: Math.round(T.minutes / 60 * 100) / 100,
      perVisit: T.visits > 0 ? c(T.net / T.visits) : null, perHour: T.minutes > 0 ? c(T.net / (T.minutes / 60)) : null,
      price: T.price, payback: T.price > 0 && T.net > 0 ? r1(T.price / T.net) : null,
      below: below.map(function (o) { return o.name; }), belowCount: below.length,
      best: { name: best.name, net: best.net }, worst: { name: worst.name, net: worst.net },
      year: { sales: c(T.sales * 12), net: c(T.net * 12), km: Math.round(T.km * 12 * 100) / 100 } };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VendingCalc = api;
})(this);
