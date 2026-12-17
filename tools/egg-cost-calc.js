(function (root) {
  // Backyard flock egg cost per dozen (one month):
  //   eggs per week = hens x lay rate (eggs per hen per day) x 7, or the eggs per week you count (overrides)
  //   eggs per month = eggs per week x 52 / 12 (rounded to whole eggs); home eggs per month the same way
  //   eggs for sale = eggs per month - home eggs (not below 0);  dozens sold = whole dozens of eggs for sale
  //   revenue = dozens sold x price per dozen;  total costs = feed + other monthly costs;  profit = revenue - total costs
  //   cost per dozen = total costs / (eggs per month / 12);  feed cost per egg = feed / eggs per month
  //   break-even price per dozen = total costs / dozens sold (the price at which sales cover every cost)
  var WPM = 52 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r3(x) { return Math.round(x * 1000 + 1e-7) / 1000; }
  var DEFAULTS = { hens: 8, layRate: 0.75, eggsWeek: '', feed: 30, other: 10, home: 12, price: 6 };
  // [min, max, value used when blank, whole number]
  var RULES = { hens: [0, 100000, 0, true], layRate: [0, 1, 0], eggsWeek: [0, 1e6, null], feed: [0, 1e6, 0], other: [0, 1e6, 0], home: [0, 1e6, 0], price: [0, 1e4, 0] };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && x !== Math.floor(x))) errors.push(k); else v[k] = x;
    });
    if (errors.length) return { valid: false, errors: errors };
    var counted = v.eggsWeek !== null, perWeek = counted ? v.eggsWeek : Math.round(v.hens * v.layRate * 7 * 100) / 100;
    if (!(perWeek > 0)) return { valid: false, errors: ['eggs'] };
    var month = Math.round(perWeek * WPM), homeMonth = Math.round(v.home * WPM), forSale = Math.max(0, month - homeMonth);
    var dozens = Math.floor(forSale / 12), leftover = forSale - dozens * 12, revenue = c(dozens * v.price), costs = c(v.feed + v.other), profit = c(revenue - costs);
    var y = function (x) { return c(x * 12); };
    return { valid: true, errors: [], counted: counted, perWeek: perWeek, perDay: Math.round(perWeek / 7 * 100) / 100, month: month, homeMonth: homeMonth,
      shortfall: homeMonth > month ? homeMonth - month : 0, forSale: forSale, dozens: dozens, leftover: leftover, price: c(v.price), revenue: revenue,
      feed: c(v.feed), other: c(v.other), costs: costs, profit: profit, loss: profit < 0,
      costPerDozen: c(costs / (month / 12)), costPerEgg: r3(costs / month), feedPerEgg: r3(v.feed / month), homeCost: c(costs / month * homeMonth),
      breakEven: dozens > 0 ? c(costs / dozens) : null, margin: dozens > 0 ? c(v.price - costs / dozens) : null,
      year: { eggs: month * 12, dozens: dozens * 12, revenue: y(revenue), costs: y(costs), profit: y(profit) } };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EggCostCalc = api;
})(this);
