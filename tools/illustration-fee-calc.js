(function (root) {
  // Illustration commission price and licence fee (an estimate).
  //   base fee = estimated hours x hourly rate x complexity multiplier
  //   first-year usage fee = base fee x (usage multiplier - 1)   (personal 1, editorial 1.5, commercial 2, advertising 3 unless you enter your own)
  //   licence fee = first-year usage fee x (1 + per-year % x (licence years - 1))
  //   exclusivity fee = (base fee + licence fee) x exclusivity %; rush fee = base fee x rush %
  //   total quote = base + licence + exclusivity + rush; deposit = total x deposit %; balance = total - deposit
  //   effective hourly rate = total / hours; if hours overrun by X%: total / (hours x (1 + X%)); creative-only rate = (base + rush) / hours
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function h(x) { return Math.round(x * 100) / 100; }
  var USAGE = { personal: 1, editorial: 1.5, commercial: 2, advertising: 3 };
  var USAGE_NAMES = { personal: 'Personal', editorial: 'Editorial', commercial: 'Commercial', advertising: 'Advertising' };
  var DEFAULTS = { hours: 12, hourlyRate: 50, complexity: 1.25, usage: 'commercial', usageMultiplier: 2, years: 2, perYearPct: 50,
    exclusivityPct: 20, rushPct: 25, depositPct: 50, overrunPct: 25 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, pct5 = function (x) { return x >= 0 && x <= 500; };
    v.usage = USAGE[input.usage] ? input.usage : 'commercial';
    if (blank(input.usageMultiplier)) input = Object.assign({}, input, { usageMultiplier: USAGE[v.usage] });
    get('hours', function (x) { return x > 0 && x <= 1e4; }, true); get('hourlyRate', money, true); get('complexity', function (x) { return x >= 0.1 && x <= 10; }, true);
    get('usageMultiplier', function (x) { return x >= 1 && x <= 20; }); get('years', function (x) { return x >= 1 && x <= 99; }, true);
    get('perYearPct', pct5); get('exclusivityPct', pct5); get('rushPct', pct5); get('depositPct', pct); get('overrunPct', function (x) { return x >= 0 && x <= 500; });
    if (errors.length) return { valid: false, errors: errors };
    var base = v.hours * v.hourlyRate * v.complexity, usage1 = base * (v.usageMultiplier - 1), licence = usage1 * (1 + v.perYearPct / 100 * (v.years - 1));
    var excl = (base + licence) * v.exclusivityPct / 100, rush = base * v.rushPct / 100, total = base + licence + excl + rush;
    var deposit = c(total * v.depositPct / 100), overH = v.hours * (1 + v.overrunPct / 100);
    return { valid: true, errors: [], inputs: v, usageName: USAGE_NAMES[v.usage], baseFee: c(base), usageYear1: c(usage1), licenceFee: c(licence),
      exclusivityFee: c(excl), rushFee: c(rush), total: c(total), deposit: deposit, balance: c(c(total) - deposit),
      licenceSharePct: total > 0 ? c((licence + excl) / total * 100) : 0, effectiveRate: c(total / v.hours), overrunHours: h(overH),
      overrunRate: c(total / overH), creativeRate: c((base + rush) / v.hours), creativeOverrunRate: c((base + rush) / overH) };
  }
  var api = { DEFAULTS: DEFAULTS, USAGE: USAGE, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IllustrationFeeCalc = api;
})(this);
