(function (root) {
  // Mobile bar event quote (an estimate). One event.
  //   package type: 'package' (per-head drinks package), 'cash' (guests buy their own drinks), 'hybrid' (package for the first hours, then cash bar)
  //   drinks served = guests x event hours x drinks per guest per hour; package hours = event hours (package), 0 (cash), min(hybrid hours, event hours) (hybrid)
  //   package drinks = guests x package hours x drinks per guest per hour; cash drinks = drinks served - package drinks
  //   quote total (what the client pays) = guests x package price per head (package and hybrid) + setup fee
  //   cash sales = cash drinks x cash price per drink; revenue = quote total + cash sales
  //   bartenders = guests / guests per bartender, rounded up; staff hours = bartenders x (event hours + setup and pack-down hours)
  //   cost = drinks served x cost per serve + staff hours x hourly pay + guests x glassware, ice and garnish + travel km x cost per km
  //   profit = revenue - cost; per guest = profit / guests; per staff hour = profit / staff hours
  //   price per head for a target margin = (cost / (1 - margin) - setup fee - cash sales) / guests (package and hybrid)
  //   cash price per drink for a target margin = (cost / (1 - margin) - setup fee) / cash drinks (cash bar)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var TYPES = ['package', 'cash', 'hybrid'];
  var DEFAULTS = { pkg: 'package', guests: 100, hours: 5, drinksPerHour: 1.2, costPerDrink: 1.8, pricePerHead: 35, cashPrice: 9, hybridHours: 3,
    guestsPerBartender: 50, bartenderPay: 35, setupHours: 2, consumables: 1.5, travelKm: 60, kmRate: 0.9, setupFee: 250, targetMargin: 35 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, hrs = function (x) { return x >= 0 && x <= 48; };
    v.pkg = TYPES.indexOf(String(input.pkg)) >= 0 ? String(input.pkg) : (blank(input.pkg) ? 'package' : null); if (!v.pkg) errors.push('pkg');
    get('guests', function (x) { return x > 0 && x <= 1e5; }, true); get('hours', function (x) { return x > 0 && x <= 48; }, true);
    get('drinksPerHour', function (x) { return x >= 0 && x <= 20; }); get('costPerDrink', money); get('pricePerHead', money); get('cashPrice', money); get('hybridHours', hrs);
    get('guestsPerBartender', function (x) { return x > 0 && x <= 1e4; }, true); get('bartenderPay', money); get('setupHours', hrs);
    get('consumables', money); get('travelKm', function (x) { return x >= 0 && x <= 1e5; }); get('kmRate', money); get('setupFee', money);
    get('targetMargin', function (x) { return x >= 0 && x < 100; });
    if (errors.length) return { valid: false, errors: errors };
    var pkgHours = v.pkg === 'package' ? v.hours : v.pkg === 'cash' ? 0 : Math.min(v.hybridHours, v.hours);
    var drinks = v.guests * v.hours * v.drinksPerHour, pkgDrinks = v.guests * pkgHours * v.drinksPerHour, cashDrinks = drinks - pkgDrinks;
    var packageRev = v.pkg === 'cash' ? 0 : v.guests * v.pricePerHead, quote = packageRev + v.setupFee;
    var cashSales = cashDrinks * v.cashPrice, revenue = quote + cashSales;
    var bartenders = Math.ceil(v.guests / v.guestsPerBartender - 1e-9), staffHours = bartenders * (v.hours + v.setupHours);
    var drinkCost = drinks * v.costPerDrink, labour = staffHours * v.bartenderPay, cons = v.guests * v.consumables, travel = v.travelKm * v.kmRate;
    var cost = drinkCost + labour + cons + travel, profit = revenue - cost;
    var need = cost / (1 - v.targetMargin / 100);
    var headNeeded = v.pkg === 'cash' ? null : Math.max(0, (need - v.setupFee - cashSales) / v.guests);
    var drinkNeeded = v.pkg === 'cash' && cashDrinks > 0 ? Math.max(0, (need - v.setupFee) / cashDrinks) : null;
    return { valid: true, errors: [], inputs: v, pkgHours: pkgHours, cashHours: v.hours - pkgHours,
      drinks: Math.round(drinks * 100) / 100, pkgDrinks: Math.round(pkgDrinks * 100) / 100, cashDrinks: Math.round(cashDrinks * 100) / 100,
      packageRevenue: c(packageRev), quote: c(quote), cashSales: c(cashSales), revenue: c(revenue),
      bartenders: bartenders, staffHours: Math.round(staffHours * 100) / 100,
      drinkCost: c(drinkCost), labour: c(labour), consumablesCost: c(cons), travel: c(travel), cost: c(cost), costPerGuest: c(cost / v.guests),
      profit: c(profit), profitPerGuest: c(profit / v.guests), profitPerStaffHour: staffHours > 0 ? c(profit / staffHours) : null,
      marginPct: revenue > 0 ? Math.round(profit / revenue * 1000 + (profit >= 0 ? 1e-7 : -1e-7)) / 10 : null,
      revenueNeeded: c(need), headNeeded: c(headNeeded), drinkNeeded: c(drinkNeeded) };
  }
  var api = { DEFAULTS: DEFAULTS, TYPES: TYPES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MobileBarCalc = api;
})(this);
