(function (root) {
  // Growth rate calculator, three independent parts:
  //  1. CAGR (compound growth per period) from a start value, an end value and the number of periods:
  //       rate = (end / start)^(1 / periods) - 1   (Excel: =(end/start)^(1/n)-1 or =RRI(n, start, end))
  //     If the periods are quarters or months, the annualised rate = (1 + rate)^(periods per year) - 1.
  //  2. A monthly (month-over-month) growth rate turned into the annual rate it compounds to: (1 + m)^12 - 1,
  //     plus the reverse, an annual rate to the equivalent monthly rate: (1 + a)^(1/12) - 1.
  //  3. A value projected forward at a constant rate: value x (1 + rate)^periods, with a period-by-period table.
  var PER_YEAR = { year: 1, quarter: 4, month: 12 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return x === null ? null : Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
  function cagr(start, end, periods) { return Math.pow(end / start, 1 / periods) - 1; }
  function annualise(rate, perYear) { return Math.pow(1 + rate, perYear) - 1; }
  function monthlyToAnnual(m) { return Math.pow(1 + m, 12) - 1; }
  function annualToMonthly(a) { return Math.pow(1 + a, 1 / 12) - 1; }
  function project(value, rate, periods) { return value * Math.pow(1 + rate, periods); }
  // periods to double at a growth rate (null if not growing)
  function doublingTime(rate) { return rate > 0 ? Math.log(2) / Math.log(1 + rate) : null; }
  // tidy number for a formula string: no thousands separators, up to 6 decimals
  function fx(n) { return String(Math.round(n * 1e6) / 1e6); }
  var DEFAULTS = { start: 50000, end: 80000, periods: 5, unit: 'year', monthly: 2, projStart: 10000, projRate: 8, projPeriods: 10 };
  function calculate(input) {
    input = input || {};
    var v = {}, errors = [];
    ['start', 'end', 'periods', 'monthly', 'projStart', 'projRate', 'projPeriods'].forEach(function (k) { v[k] = num(input[k]); });
    var unit = PER_YEAR[input.unit] ? input.unit : 'year', ppy = PER_YEAR[unit];
    var out = { unit: unit, perYear: ppy, growth: null, monthly: null, projection: null };
    // 1. CAGR
    var e1 = [];
    if (v.start === null || !(v.start > 0)) e1.push('start');
    if (v.end === null || !(v.end >= 0)) e1.push('end');
    if (v.periods === null || !(v.periods > 0) || v.periods > 1000) e1.push('periods');
    if (!e1.length) {
      var rate = cagr(v.start, v.end, v.periods), ann = annualise(rate, ppy);
      out.growth = { start: v.start, end: v.end, periods: v.periods, rate: rate, annual: ann, monthlyEquivalent: v.end > 0 ? annualToMonthly(ann) : -1,
        totalGrowth: v.end / v.start - 1, multiple: v.end / v.start, simpleAverage: (v.end / v.start - 1) / v.periods, doubling: doublingTime(rate),
        formula: '=(' + fx(v.end) + '/' + fx(v.start) + ')^(1/' + fx(v.periods) + ')-1', rri: '=RRI(' + fx(v.periods) + ',' + fx(v.start) + ',' + fx(v.end) + ')' };
    }
    // 2. monthly growth to annual (blank = skip)
    if (v.monthly !== null) {
      if (!(v.monthly > -100) || v.monthly > 1000) e1.push('monthly');
      else { var m = v.monthly / 100; out.monthly = { monthly: m, annual: monthlyToAnnual(m), naive: m * 12, formula: '=(1+' + fx(v.monthly) + '%)^12-1' }; }
    }
    // 3. projection (blank start = skip)
    if (v.projStart !== null) {
      var e3 = [];
      if (!(v.projStart >= 0)) e3.push('projStart');
      if (v.projRate === null || !(v.projRate > -100) || v.projRate > 1000) e3.push('projRate');
      if (v.projPeriods === null || !(v.projPeriods >= 1) || v.projPeriods > 100 || Math.floor(v.projPeriods) !== v.projPeriods) e3.push('projPeriods');
      if (!e3.length) {
        var pr = v.projRate / 100, rows = [], prev = v.projStart;
        for (var i = 1; i <= v.projPeriods; i++) { var val = project(v.projStart, pr, i); rows.push({ period: i, value: val, change: val - prev }); prev = val; }
        var fin = rows[rows.length - 1].value;
        out.projection = { start: v.projStart, rate: pr, periods: v.projPeriods, final: fin, gain: fin - v.projStart, multiple: Math.pow(1 + pr, v.projPeriods), rows: rows,
          formula: '=' + fx(v.projStart) + '*(1+' + fx(v.projRate) + '%)^' + fx(v.projPeriods) };
      }
      errors = e1.concat(e3);
    } else errors = e1;
    out.valid = errors.length === 0; out.errors = errors;
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, PER_YEAR: PER_YEAR, num: num, r2: r2, cagr: cagr, annualise: annualise, monthlyToAnnual: monthlyToAnnual, annualToMonthly: annualToMonthly,
    project: project, doublingTime: doublingTime, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CagrCalc = api;
})(this);
