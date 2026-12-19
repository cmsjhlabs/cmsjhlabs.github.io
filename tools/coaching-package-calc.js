(function (root) {
  // Coaching package price and real hourly earnings (an estimate).
  //   minutes per session = session length + prep + admin + follow-up
  //   delivery hours = sessions per package x minutes per session / 60
  //   discovery hours = discovery calls per new client x minutes per call / 60 x (1 - renewal %)   (renewing clients need no new calls)
  //   real hours per package = delivery hours + discovery hours
  //   plan share applies only when instalments > 1; plan price = package price x (1 + plan surcharge %)
  //   billed per package (average) = package price x (1 + plan share % x surcharge %)
  //   missed instalments = plan share % x plan price x late or missed %
  //   card and platform fees = (billed - missed) x fees %; net per package = billed - missed - fees
  //   effective hourly rate = net per package / real hours per package
  //   net factor k = net / package price; package price needed = target rate x real hours / k
  //   packages per month = active clients / package length in months; revenue per month = packages per month x net
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100 + 1e-7) / 100; }
  var DEFAULTS = { sessions: 6, sessionMinutes: 60, prepMinutes: 15, adminMinutes: 10, followUpMinutes: 15, packagePrice: 1200,
    instalments: 3, planSharePct: 50, surchargePct: 10, missedPct: 5, feesPct: 3, discoveryCalls: 3, callMinutes: 30, renewalPct: 40,
    targetRate: 150, activeClients: 6, packageMonths: 3 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need, dflt) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = dflt || 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, mins = function (x) { return x >= 0 && x <= 600; };
    get('sessions', function (x) { return x > 0 && x <= 200; }, true); get('sessionMinutes', function (x) { return x > 0 && x <= 600; }, true);
    get('prepMinutes', mins); get('adminMinutes', mins); get('followUpMinutes', mins);
    get('packagePrice', function (x) { return x > 0 && x <= 1e7; }, true);
    get('instalments', function (x) { return x >= 1 && x <= 60 && Math.floor(x) === x; }, false, 1);
    get('planSharePct', pct); get('surchargePct', pct); get('missedPct', pct); get('feesPct', function (x) { return x >= 0 && x < 100; });
    get('discoveryCalls', function (x) { return x >= 0 && x <= 50; }); get('callMinutes', mins); get('renewalPct', pct);
    get('targetRate', money); get('activeClients', function (x) { return x >= 0 && x <= 1000; });
    get('packageMonths', function (x) { return x > 0 && x <= 36; }, false, 1);
    if (errors.length) return { valid: false, errors: errors };
    var perSession = v.sessionMinutes + v.prepMinutes + v.adminMinutes + v.followUpMinutes;
    var delivery = v.sessions * perSession / 60, discovery = v.discoveryCalls * v.callMinutes / 60 * (1 - v.renewalPct / 100), hours = delivery + discovery;
    var share = v.instalments > 1 ? v.planSharePct / 100 : 0, planPrice = v.packagePrice * (1 + v.surchargePct / 100);
    var billed = v.packagePrice * (1 - share) + share * planPrice, missed = share * planPrice * v.missedPct / 100;
    var collected = billed - missed, fees = collected * v.feesPct / 100, net = collected - fees, k = net / v.packagePrice;
    var perMonth = v.activeClients / v.packageMonths;
    return { valid: true, errors: [], inputs: v, minutesPerSession: perSession, deliveryHours: h(delivery), discoveryHours: h(discovery), hours: h(hours),
      contactHours: h(v.sessions * v.sessionMinutes / 60), contactRate: c(v.packagePrice / (v.sessions * v.sessionMinutes / 60)),
      planShare: share * 100, planPrice: c(planPrice), instalment: c(planPrice / v.instalments), surcharge: c(billed - v.packagePrice), billed: c(billed),
      missed: c(missed), fees: c(fees), net: c(net), effectiveRate: c(net / hours),
      priceNeeded: k > 0 ? c(v.targetRate * hours / k) : null, belowTarget: net / hours < v.targetRate,
      packagesPerMonth: h(perMonth), revenuePerMonth: c(perMonth * net), hoursPerMonth: h(perMonth * hours) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoachingPackageCalc = api;
})(this);
