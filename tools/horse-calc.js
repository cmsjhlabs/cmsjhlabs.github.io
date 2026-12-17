(function (root) {
  // Horse ownership cost (record-keeping estimate for one horse):
  //   monthly items x 12 = yearly: board or livery, feed and hay, bedding, lessons and competitions, transport
  //   farrier per year = 52 / weeks between visits x cost per visit;  dentist per year = 12 / months between visits x cost per visit
  //   yearly items: worming, vaccinations, vet allowance, insurance, saddlery and equipment
  //   yearly total = sum of categories;  monthly = yearly / 12;  per day = yearly / 365
  //   share = total / (1 + sharers), with up to 3 sharers splitting the cost equally with the owner
  //   5-year total = sum over years 1-5 of yearly total x (1 + inflation %)^(year - 1), each year rounded to the cent
  // Money is rounded to the cent and shares of the total to 1 decimal place.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var YEARS = 5, MAX_SHARERS = 3;
  var CATS = [
    ['board', 'Board or livery', 'month'], ['feed', 'Feed and hay', 'month'], ['bedding', 'Bedding', 'month'], ['farrier', 'Farrier', 'visit'],
    ['dentist', 'Dentist', 'visit'], ['worming', 'Worming', 'year'], ['vaccinations', 'Vaccinations', 'year'], ['vet', 'Vet allowance', 'year'],
    ['insurance', 'Insurance', 'year'], ['saddlery', 'Saddlery and equipment', 'year'], ['lessons', 'Lessons and competitions', 'month'], ['transport', 'Transport', 'month']];
  var DEFAULTS = { board: 400, feed: 120, bedding: 50, farrier: 90, farrierWeeks: 6, dentist: 120, dentistMonths: 12, worming: 80, vaccinations: 110,
    vet: 600, insurance: 450, saddlery: 300, lessons: 100, transport: 40, sharers: 1, inflationPct: 3 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    CATS.forEach(function (k) { var x = num(input[k[0]]); if (x === null) x = 0; if (!(x >= 0 && x <= 1e7)) { errors.push(k[0]); x = NaN; } v[k[0]] = x; });
    var fw = num(input.farrierWeeks), dm = num(input.dentistMonths);
    if (fw === null ? v.farrier > 0 : !(fw >= 1 && fw <= 52)) errors.push('farrierWeeks');
    if (dm === null ? v.dentist > 0 : !(dm >= 1 && dm <= 60)) errors.push('dentistMonths');
    var sharers = num(input.sharers); if (sharers === null) sharers = 0;
    if (!(sharers >= 0 && sharers <= MAX_SHARERS && sharers === Math.floor(sharers))) errors.push('sharers');
    var infl = num(input.inflationPct); if (infl === null) infl = 0;
    if (!(infl >= 0 && infl <= 50)) errors.push('inflationPct');
    if (errors.length) return { valid: false, errors: errors };
    var visits = { farrier: v.farrier > 0 ? 52 / fw : 0, dentist: v.dentist > 0 ? 12 / dm : 0 };
    var lines = CATS.map(function (k) {
      var key = k[0], yearly = k[2] === 'month' ? v[key] * 12 : k[2] === 'year' ? v[key] : visits[key] * v[key];
      return { key: key, name: k[1], per: k[2], entered: c(v[key]), visitsPerYear: k[2] === 'visit' ? Math.round(visits[key] * 100) / 100 : null, yearly: c(yearly), monthly: c(yearly / 12) };
    });
    var yearly = c(lines.reduce(function (s, l) { return s + l.yearly; }, 0));
    if (!(yearly > 0)) return { valid: false, errors: ['total'] };
    lines.forEach(function (l) { l.pct = r1(l.yearly / yearly * 100); });
    var top = lines.slice().sort(function (a, b) { return b.yearly - a.yearly; })[0];
    var people = 1 + sharers, yearRows = [], cum = 0;
    for (var y = 1; y <= YEARS; y++) { var cost = c(yearly * Math.pow(1 + infl / 100, y - 1)); cum = c(cum + cost); yearRows.push({ year: y, yearly: cost, monthly: c(cost / 12), cumulative: cum }); }
    return { valid: true, errors: [], lines: lines, yearly: yearly, monthly: c(yearly / 12), weekly: c(yearly / 52), perDay: c(yearly / 365), top: top,
      farrierVisits: lines[3].visitsPerYear, dentistVisits: lines[4].visitsPerYear,
      sharers: sharers, people: people, shareMonthly: c(yearly / 12 / people), shareYearly: c(yearly / people), sharersPayMonthly: c(yearly / 12 / people * sharers),
      inflationPct: infl, yearRows: yearRows, fiveYear: cum };
  }
  var api = { DEFAULTS: DEFAULTS, CATS: CATS, YEARS: YEARS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HorseCalc = api;
})(this);
