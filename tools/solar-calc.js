(function (root) {
  // Solar panel and home battery payback (an estimate from the figures entered).
  //   annual generation = system kW x kWh per kW a day x 365 (year 1); each later year x (1 - degradation %)
  //   self-used kWh = generation x self-consumption %, capped at the household usage (kWh a day x 365); exported = the rest
  //   import price rises by the annual price rise % each year; the feed-in tariff is held flat
  //   solar savings in a year = self-used x import price + exported x feed-in tariff
  //   net cost = system cost - rebate;  simple payback = net cost / year-1 savings
  //   payback with rises = the point where cumulative savings reach the net cost (part years interpolated)
  //   battery: shifted kWh = generation x extra self-consumption %, capped at usable kWh x 365 and at the usage not yet covered
  //     battery savings = shifted x (import price - feed-in tariff);  battery payback = battery cost / year-1 battery savings
  // Money is rounded to the cent, kWh to 0.1 and percentages to 2 decimals. Totals are rounded once, from unrounded years.
  var YEARS = 25;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function k1(x) { return Math.round(x * 10 + 1e-7) / 10; }
  var DEFAULTS = { systemKw: 6.6, genPerKw: 4, systemCost: 8000, rebate: 2000, usage: 20, selfPct: 40, importPrice: 0.30, feedIn: 0.06,
    priceRise: 3, degradation: 0.5, batteryKwh: 10, batteryCost: 9000, batteryExtraPct: 30 };
  function payback(cost, series) {
    if (cost <= 0) return 0; var cum = 0;
    for (var i = 0; i < series.length; i++) { if (series[i] > 0 && cum + series[i] >= cost - 1e-9) return c(i + (cost - cum) / series[i]); cum += series[i]; }
    return null;
  }
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e8; }, pct = function (x) { return x >= 0 && x <= 100; }, price = function (x) { return x >= 0 && x <= 100; };
    get('systemKw', function (x) { return x > 0 && x <= 10000; }, true);
    get('genPerKw', function (x) { return x > 0 && x <= 12; }, true);
    get('systemCost', money, true); get('rebate', money);
    get('usage', function (x) { return x > 0 && x <= 1e6; }, true);
    get('selfPct', pct, true);
    get('importPrice', price, true); get('feedIn', price);
    get('priceRise', function (x) { return x >= -20 && x <= 50; }); get('degradation', function (x) { return x >= 0 && x <= 20; });
    get('batteryKwh', function (x) { return x >= 0 && x <= 10000; }); get('batteryCost', money); get('batteryExtraPct', pct);
    if (!errors.length && v.rebate > v.systemCost) errors.push('rebate');
    if (errors.length) return { valid: false, errors: errors };
    var hasBattery = v.batteryKwh > 0, usageYear = v.usage * 365, gen1 = v.systemKw * v.genPerKw * 365;
    var rows = [], solar = [], batt = [], cum = 0, cumB = 0, totGen = 0, totSelf = 0, totExp = 0;
    for (var y = 1; y <= YEARS; y++) {
      var gen = gen1 * Math.pow(1 - v.degradation / 100, y - 1), self = Math.min(gen * v.selfPct / 100, usageYear), exp = gen - self;
      var imp = v.importPrice * Math.pow(1 + v.priceRise / 100, y - 1), save = self * imp + exp * v.feedIn;
      var shift = hasBattery ? Math.max(0, Math.min(gen * v.batteryExtraPct / 100, v.batteryKwh * 365, usageYear - self, exp)) : 0;
      var bsave = shift * (imp - v.feedIn);
      cum += save; cumB += bsave; solar.push(save); batt.push(bsave); totGen += gen; totSelf += self; totExp += exp;
      rows.push({ year: y, generation: k1(gen), selfUsed: k1(self), exported: k1(exp), importPrice: Math.round(imp * 10000) / 10000, savings: c(save), cumulative: c(cum),
        batteryShift: k1(shift), batterySavings: c(bsave), cumulativeBattery: c(cumB) });
    }
    var netCost = c(v.systemCost - v.rebate), r1 = rows[0], save1 = c(solar[0]);
    var self1 = gen1 * v.selfPct / 100, capped = self1 > usageYear;
    var out = { valid: true, errors: [], inputs: v, years: YEARS, rows: rows,
      annualGeneration: k1(gen1), dailyGeneration: k1(gen1 / 365), selfUsed: r1.selfUsed, exported: r1.exported, usageYear: k1(usageYear), capped: capped,
      solarShareOfUsage: c(Math.min(gen1 * v.selfPct / 100, usageYear) / usageYear * 100),
      selfSavings1: c(Math.min(self1, usageYear) * v.importPrice), exportIncome1: c((gen1 - Math.min(self1, usageYear)) * v.feedIn),
      year1Savings: save1, netCost: netCost,
      simplePayback: save1 > 0 ? c(netCost / solar[0]) : null, paybackWithRises: payback(netCost, solar),
      total: c(cum), netBenefit: c(cum - netCost), totalGeneration: k1(totGen), totalSelfUsed: k1(totSelf), totalExported: k1(totExp),
      battery: null };
    if (hasBattery) {
      out.battery = { kwh: v.batteryKwh, cost: c(v.batteryCost), shift1: r1.batteryShift, cyclesYear: c(rows[0].batteryShift / v.batteryKwh), year1Savings: c(batt[0]),
        simplePayback: batt[0] > 0 ? c(v.batteryCost / batt[0]) : null, paybackWithRises: payback(v.batteryCost, batt), total: c(cumB), netBenefit: c(cumB - v.batteryCost),
        combinedYear1: c(solar[0] + batt[0]), combinedPayback: (solar[0] + batt[0]) > 0 ? c((netCost + v.batteryCost) / (solar[0] + batt[0])) : null };
    }
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, YEARS: YEARS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SolarCalc = api;
})(this);
