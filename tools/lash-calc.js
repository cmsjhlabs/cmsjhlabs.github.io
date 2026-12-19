(function (root) {
  // Lash studio: full set and refill pricing, revenue and margin per artist hour (an estimate).
  //   four appointment types: full set, 2-week, 3-week and 4-week refill; the 4-week share is what is left of 100%
  //   per type: margin = price - artist commission (price x commission %) - lash product (per set or per refill); price per minute = price / minutes
  //   averages per appointment are weighted by the client shares
  //   appointments that happen per day = appointments booked per day x (1 - no-show %)
  //   booked hours per day = appointments booked x average minutes / 60
  //   revenue per artist hour = appointments that happen x average price / booked hours (no-shows lower it)
  //   monthly revenue per artist = appointments that happen x average price x working days per month
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var TIERS = [['full', 'Full set'], ['r2', '2-week refill'], ['r3', '3-week refill'], ['r4', '4-week refill']];
  var DEFAULTS = { fullPrice: 160, fullMinutes: 120, r2Price: 65, r2Minutes: 45, r3Price: 80, r3Minutes: 60, r4Price: 95, r4Minutes: 75,
    productPerSet: 12, productPerRefill: 5, commissionPct: 40, fullPct: 20, r2Pct: 30, r3Pct: 35, apptsPerDay: 6, noShowPct: 10, daysPerMonth: 20 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, mins = function (x) { return x > 0 && x <= 1440; }, pct = function (x) { return x >= 0 && x <= 100; };
    TIERS.forEach(function (t) { get(t[0] + 'Price', money, true); get(t[0] + 'Minutes', mins, true); });
    get('productPerSet', money); get('productPerRefill', money); get('commissionPct', pct);
    get('fullPct', pct); get('r2Pct', pct); get('r3Pct', pct);
    if (errors.indexOf('fullPct') < 0 && errors.indexOf('r2Pct') < 0 && errors.indexOf('r3Pct') < 0 && v.fullPct + v.r2Pct + v.r3Pct > 100 + 1e-9) errors.push('r3Pct');
    get('apptsPerDay', function (x) { return x > 0 && x <= 100; }, true); get('noShowPct', function (x) { return x >= 0 && x < 100; });
    get('daysPerMonth', function (x) { return x > 0 && x <= 31; }, true);
    if (errors.length) return { valid: false, errors: errors };
    var share = { full: v.fullPct / 100, r2: v.r2Pct / 100, r3: v.r3Pct / 100 }; share.r4 = Math.max(0, 1 - share.full - share.r2 - share.r3);
    var cm = v.commissionPct / 100, avgP = 0, avgM = 0, avgProd = 0, avgMargin = 0;
    var tiers = TIERS.map(function (t) {
      var k = t[0], p = v[k + 'Price'], mn = v[k + 'Minutes'], prod = k === 'full' ? v.productPerSet : v.productPerRefill, comm = p * cm, mg = p - comm - prod;
      avgP += share[k] * p; avgM += share[k] * mn; avgProd += share[k] * prod; avgMargin += share[k] * mg;
      return { key: k, name: t[1], sharePct: c(share[k] * 100), price: c(p), minutes: mn, product: c(prod), commission: c(comm), margin: c(mg),
        pricePerMinute: c(p / mn), marginPerMinute: c(mg / mn), pricePerHour: c(p / mn * 60) };
    });
    var shown = v.apptsPerDay * (1 - v.noShowPct / 100), bookedHours = v.apptsPerDay * avgM / 60, revDay = shown * avgP, marginDay = shown * avgMargin;
    return { valid: true, errors: [], inputs: v, tiers: tiers, r4Pct: c(share.r4 * 100),
      avgPrice: c(avgP), avgMinutes: c(avgM), avgProduct: c(avgProd), avgCommission: c(avgP * cm), avgMargin: c(avgMargin),
      avgPricePerMinute: c(avgP / avgM), apptsShown: c(shown), bookedHoursPerDay: c(bookedHours),
      revenuePerDay: c(revDay), marginPerDay: c(marginDay), revenuePerHour: c(revDay / bookedHours), marginPerHour: c(marginDay / bookedHours),
      monthlyRevenue: c(revDay * v.daysPerMonth), monthlyMargin: c(marginDay * v.daysPerMonth), monthlyCommission: c(shown * avgP * cm * v.daysPerMonth),
      monthlyAppts: c(shown * v.daysPerMonth), isLoss: avgMargin < -0.005 };
  }
  var api = { DEFAULTS: DEFAULTS, TIERS: TIERS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LashCalc = api;
})(this);
