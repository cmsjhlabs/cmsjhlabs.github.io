(function (root) {
  // Catering quote, food cost and price per head (an estimate from the figures entered).
  //   food cost = sum over menu lines of guests x serves per guest x cost per serve
  //   food sales = sum over menu lines of guests x serves per guest x price per serve;  food cost % = food cost / food sales
  //   labour cost = sum of staff x hours x pay rate;  labour charge = sum of staff x hours x charge rate
  //   quote subtotal = food sales + labour charge + rentals price + delivery fee
  //   service charge = subtotal x service %;  tax = (subtotal + service charge) x tax %;  quote total = subtotal + service + tax
  //   price per head = quote total / guests;  revenue before tax = subtotal + service charge
  //   gross profit = revenue before tax - food cost - labour cost - rentals cost;  margin = gross profit / revenue before tax
  //   deposit = quote total x deposit %;  price per head for a target margin (before tax) = costs / (1 - target) / guests
  // A blank "serves per guest" counts as 1 and a blank staff count as 1. Money is rounded to the cent, percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var MAX_MENU = 10, MAX_STAFF = 6;
  var DEFAULTS = { guests: 80, rentalsCost: 300, rentalsPrice: 450, delivery: 120, servicePct: 10, taxPct: 10, depositPct: 30, targetPct: 65,
    menu: [
      { name: 'Canapes', cost: 2.5, price: 7, serves: 3 },
      { name: 'Main course', cost: 6, price: 18, serves: 1 },
      { name: 'Sides and salads', cost: 1.5, price: 4.5, serves: 2 },
      { name: 'Dessert', cost: 2, price: 6, serves: 1 },
      { name: 'Soft drinks and coffee', cost: 0.8, price: 2.5, serves: 2 }],
    staff: [
      { role: 'Chef', count: 1, hours: 8, pay: 35, charge: 55 },
      { role: 'Kitchen hand', count: 1, hours: 7, pay: 25, charge: 40 },
      { role: 'Wait staff', count: 4, hours: 5, pay: 28, charge: 45 }] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('guests', function (x) { return x >= 1 && x <= 100000 && Math.floor(x) === x; }, true);
    get('rentalsCost', money); get('rentalsPrice', money); get('delivery', money);
    get('servicePct', pct); get('taxPct', pct); get('depositPct', pct);
    var tg = num(input.targetPct); if (tg !== null && !(tg >= 0 && tg < 100)) errors.push('targetPct');
    var menu = [], staff = [];
    (input.menu || []).slice(0, MAX_MENU).forEach(function (m, i) {
      m = m || {}; var cost = num(m.cost), price = num(m.price), serves = num(m.serves);
      if (cost === null && price === null && serves === null) { if (!blank(m.name)) errors.push('menu' + (i + 1)); return; }
      if (serves === null) serves = 1; if (cost === null) cost = 0; if (price === null) price = 0;
      if (!(money(cost) && money(price) && serves > 0 && serves <= 1000)) { errors.push('menu' + (i + 1)); return; }
      menu.push({ line: i + 1, name: blank(m.name) ? 'Menu line ' + (i + 1) : String(m.name).trim(), cost: cost, price: price, serves: serves });
    });
    (input.staff || []).slice(0, MAX_STAFF).forEach(function (s, i) {
      s = s || {}; var count = num(s.count), hours = num(s.hours), pay = num(s.pay), charge = num(s.charge);
      if (hours === null && pay === null && charge === null && count === null) { if (!blank(s.role)) errors.push('staff' + (i + 1)); return; }
      if (count === null) count = 1; if (pay === null) pay = 0; if (charge === null) charge = 0;
      if (!(count >= 1 && count <= 1000 && Math.floor(count) === count && hours !== null && hours > 0 && hours <= 48 && money(pay) && money(charge))) { errors.push('staff' + (i + 1)); return; }
      staff.push({ line: i + 1, role: blank(s.role) ? 'Staff line ' + (i + 1) : String(s.role).trim(), count: count, hours: hours, pay: pay, charge: charge });
    });
    if (!menu.length && !errors.some(function (e) { return /^menu/.test(e); })) errors.push('menu');
    if (errors.length) return { valid: false, errors: errors };
    var g = v.guests, foodCost = 0, foodSales = 0, labourCost = 0, labourCharge = 0;
    menu.forEach(function (m) { m.qty = g * m.serves; m.costTotal = c(m.qty * m.cost); m.salesTotal = c(m.qty * m.price);
      m.costPct = m.salesTotal > 0 ? c(m.costTotal / m.salesTotal * 100) : null; m.perHead = c(m.serves * m.price); foodCost += m.costTotal; foodSales += m.salesTotal; });
    staff.forEach(function (s) { s.staffHours = s.count * s.hours; s.costTotal = c(s.staffHours * s.pay); s.chargeTotal = c(s.staffHours * s.charge);
      labourCost += s.costTotal; labourCharge += s.chargeTotal; });
    foodCost = c(foodCost); foodSales = c(foodSales); labourCost = c(labourCost); labourCharge = c(labourCharge);
    var subtotal = c(foodSales + labourCharge + v.rentalsPrice + v.delivery), service = c(subtotal * v.servicePct / 100);
    var exTax = c(subtotal + service), tax = c(exTax * v.taxPct / 100), total = c(exTax + tax);
    var costs = c(foodCost + labourCost + v.rentalsCost), gp = c(exTax - costs);
    var deposit = c(total * v.depositPct / 100), target = null;
    if (tg !== null) { var need = costs / (1 - tg / 100); target = { pct: tg, revenue: c(need), perHead: c(need / g), perHeadTax: c(need * (1 + v.taxPct / 100) / g),
      change: c(need / g - exTax / g) }; }
    return { valid: true, errors: [], inputs: v, guests: g, menu: menu, staff: staff,
      foodCost: foodCost, foodSales: foodSales, foodCostPct: foodSales > 0 ? c(foodCost / foodSales * 100) : null,
      foodCostPerHead: c(foodCost / g), foodSalesPerHead: c(foodSales / g),
      labourCost: labourCost, labourCharge: labourCharge, staffHours: staff.reduce(function (a, s) { return a + s.staffHours; }, 0),
      rentalsCost: c(v.rentalsCost), rentalsPrice: c(v.rentalsPrice), delivery: c(v.delivery),
      subtotal: subtotal, servicePct: v.servicePct, service: service, exTax: exTax, taxPct: v.taxPct, tax: tax, total: total,
      perHead: c(total / g), perHeadExTax: c(exTax / g), costs: costs, grossProfit: gp, marginPct: exTax > 0 ? c(gp / exTax * 100) : null, isLoss: gp < 0,
      depositPct: v.depositPct, deposit: deposit, balance: c(total - deposit), target: target };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_MENU: MAX_MENU, MAX_STAFF: MAX_STAFF, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CateringCalc = api;
})(this);
