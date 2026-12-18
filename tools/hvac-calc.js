(function (root) {
  // HVAC and plumbing service job price, profit and technician hours (an estimate from the figures entered).
  //   labour charge = labour hours x charge rate;  travel charge = travel hours x charge rate when travel is charged, else 0
  //   parts price = parts cost x (1 + markup %); with tiers, the markup of the first band whose "up to" limit covers the
  //     parts cost (a blank limit covers everything; costs above the last limit use the last band)
  //   job price = call-out fee + labour charge + travel charge + parts price (before any sales tax)
  //   labour cost = (labour hours + travel hours) x technician cost rate;  callback allowance = callback rate % x average callback cost
  //   labour margin = labour charge + travel charge - labour cost;  parts margin = parts price - parts cost
  //   gross profit = job price - labour cost - parts cost - callback allowance;  overhead = overhead % x job price
  //   net profit = gross profit - overhead;  effective hourly rate = (job price - parts cost - callback allowance) / (labour + travel hours)
  //   price for a target net margin = direct costs / (1 - overhead % - target %)
  //   billable hours a week for a target monthly profit = target / (net profit / labour hours) / (52 / 12)
  // Money is rounded to the cent and percentages and hours to 2 decimals.
  var MAX_TIERS = 3, WEEKS_PER_MONTH = 52 / 12;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { labourHours: 3, techCost: 35, chargeRate: 110, callout: 90, partsCost: 240, markupMode: 'flat', markupPct: 40,
    tiers: [{ upTo: 100, pct: 60 }, { upTo: 500, pct: 40 }, { upTo: '', pct: 25 }],
    travelHours: 0.5, travelCharged: 'yes', callbackPct: 5, callbackCost: 150, overheadPct: 20, targetPct: 40, targetProfit: 8000 };
  function yes(x, d) { x = String(x == null ? d : x).toLowerCase(); return !(x === 'no' || x === 'n' || x === 'false'); }
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('labourHours', function (x) { return x > 0 && x <= 200; }, true);
    get('techCost', money); get('chargeRate', money, true); get('callout', money); get('partsCost', money);
    var tiered = String(input.markupMode || 'flat').toLowerCase() === 'tiered', tiers = [];
    if (tiered) {
      var last = -1, open = false;
      (input.tiers || []).slice(0, MAX_TIERS).forEach(function (t, i) {
        t = t || {}; var u = num(t.upTo), p = num(t.pct);
        if (u === null && p === null) return;
        if (p === null || !(p >= 0 && p <= 1000) || open || (u !== null && !(u > last && u <= 1e7))) { errors.push('tier' + (i + 1)); return; }
        if (u === null) open = true; else last = u; tiers.push({ n: i + 1, upTo: u, pct: p });
      });
      if (!tiers.length && !errors.length) errors.push('tiers');
    } else get('markupPct', function (x) { return x >= 0 && x <= 1000; });
    get('travelHours', function (x) { return x >= 0 && x <= 48; });
    var travelCharged = yes(input.travelCharged, 'yes');
    get('callbackPct', pct); get('callbackCost', money); get('overheadPct', function (x) { return x >= 0 && x < 100; });
    var tp = num(input.targetPct); if (tp !== null && !(tp >= 0 && tp < 100)) errors.push('targetPct');
    var tm = num(input.targetProfit); if (tm !== null && !(tm >= 0 && tm <= 1e8)) errors.push('targetProfit');
    if (!errors.length && tp !== null && v.overheadPct + tp >= 100) errors.push('targetPct');
    if (errors.length) return { valid: false, errors: errors };
    var band = null, markup = v.markupPct;
    if (tiered) { band = tiers[tiers.length - 1]; for (var i = 0; i < tiers.length; i++) if (tiers[i].upTo === null || v.partsCost <= tiers[i].upTo) { band = tiers[i]; break; } markup = band.pct; }
    var labourCharge = c(v.labourHours * v.chargeRate), travelCharge = travelCharged ? c(v.travelHours * v.chargeRate) : 0;
    var partsPrice = c(v.partsCost * (1 + markup / 100)), price = c(v.callout + labourCharge + travelCharge + partsPrice);
    var hours = v.labourHours + v.travelHours, labourCost = c(hours * v.techCost), callback = c(v.callbackPct / 100 * v.callbackCost);
    var direct = c(labourCost + v.partsCost + callback), gross = c(price - direct), overhead = c(price * v.overheadPct / 100), net = c(gross - overhead);
    var perHour = net / v.labourHours, out = { valid: true, errors: [], inputs: v, tiered: tiered, band: band, markupPct: markup, travelCharged: travelCharged,
      labourCharge: labourCharge, travelCharge: travelCharge, partsPrice: partsPrice, price: price, hours: hours,
      labourCost: labourCost, callback: callback, directCost: direct,
      labourMargin: c(labourCharge + travelCharge - labourCost), labourMarginPct: labourCharge + travelCharge > 0 ? c((labourCharge + travelCharge - labourCost) / (labourCharge + travelCharge) * 100) : null,
      partsMargin: c(partsPrice - v.partsCost), partsMarginPct: partsPrice > 0 ? c((partsPrice - v.partsCost) / partsPrice * 100) : null,
      grossProfit: gross, grossPct: price > 0 ? c(gross / price * 100) : null, overhead: overhead, netProfit: net, netPct: price > 0 ? c(net / price * 100) : null, isLoss: net < 0,
      effectiveHourly: hours > 0 ? c((price - v.partsCost - callback) / hours) : null, netPerBillableHour: c(perHour),
      target: null, weekly: null };
    if (tp !== null) { var tPrice = c(direct / (1 - v.overheadPct / 100 - tp / 100)); out.target = { pct: tp, price: tPrice, change: c(tPrice - price) }; }
    if (tm !== null && tm > 0) {
      if (perHour > 0) { var h = tm / perHour / WEEKS_PER_MONTH; out.weekly = { profit: tm, hoursMonth: c(tm / perHour), hoursWeek: c(h), jobsWeek: c(h / v.labourHours) }; }
      else out.weekly = { profit: tm, hoursMonth: null, hoursWeek: null, jobsWeek: null };
    }
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, MAX_TIERS: MAX_TIERS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HvacCalc = api;
})(this);
