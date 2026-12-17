(function (root) {
  // Tattoo artist commission (split) vs booth rent calculator (an estimate for comparing the two deals):
  //   takings = weekly takings, or hours tattooing x hourly rate;  forfeited deposits are added to takings
  //   supplies = supplies cost per hour x hours tattooing (paid by the studio or the artist under the split; always by the artist on booth rent)
  //   split:      artist = (takings + deposits) x artist % + tips - supplies if the artist pays them;  studio = the rest of takings - supplies if it pays them
  //   booth rent: artist = takings + deposits + tips - booth rent - supplies;  studio = booth rent
  //   break-even takings (rent = split):  (takings + deposits) x (1 - artist %) = booth rent + supplies paid by the studio under the split
  //   yearly figures = weekly x weeks worked per year
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  var DEFAULTS = { mode: 'hours', takings: 2400, hours: 24, hourlyRate: 100, tips: 150, suppliesPerHour: 8, splitPct: 60, suppliesBy: 'studio',
    rent: 500, deposits: 100, weeks: 48 };
  // [min, max, value when blank]
  var RULES = { takings: [0, 1e7, null], hours: [0, 168, null], hourlyRate: [0, 1e5, null], tips: [0, 1e7, 0], suppliesPerHour: [0, 1e5, 0],
    splitPct: [0, 100, null], rent: [0, 1e7, null], deposits: [0, 1e7, 0], weeks: [1, 52, 48] };
  function calculate(input) {
    input = input || {};
    var errors = [], v = {}, mode = blank(input.mode) ? 'hours' : String(input.mode), by = blank(input.suppliesBy) ? 'studio' : String(input.suppliesBy);
    if (mode !== 'hours' && mode !== 'takings') errors.push('mode');
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; if (r[2] === null && !(k === 'takings' && mode !== 'takings') && !(k === 'hourlyRate' && mode !== 'hours')) errors.push(k); return; }
      if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x;
    });
    if (by !== 'studio' && by !== 'artist') errors.push('suppliesBy');
    if (errors.length) return { valid: false, errors: errors };
    var takings = mode === 'hours' ? r2(v.hours * v.hourlyRate) : v.takings, gross = r2(takings + v.deposits);
    if (!(gross > 0)) return { valid: false, errors: ['takingsZero'] };
    var s = v.splitPct / 100, supplies = r2(v.hours * v.suppliesPerHour), artistPays = by === 'artist';
    var splitShare = r2(gross * s), studioGross = r2(gross - splitShare);
    var split = { artist: r2(splitShare + v.tips - (artistPays ? supplies : 0)), studio: r2(studioGross - (artistPays ? 0 : supplies)), studioGross: studioGross };
    var rent = { artist: r2(gross + v.tips - v.rent - supplies), studio: r2(v.rent) };
    [split, rent].forEach(function (x) { x.year = r2(x.artist * v.weeks); x.studioYear = r2(x.studio * v.weeks); x.perHour = v.hours > 0 ? r2(x.artist / v.hours) : null; });
    var diff = r2(rent.artist - split.artist), better = diff > 0 ? 'rent' : diff < 0 ? 'split' : 'same';
    var be = null, beHours = null;
    if (s < 1) {
      be = r2((v.rent + (artistPays ? 0 : supplies)) / (1 - s) - v.deposits);
      if (be < 0) be = 0;
      if (mode === 'hours' && v.hourlyRate > 0) beHours = r1(be / v.hourlyRate);
    }
    return { valid: true, errors: [], mode: mode, takings: takings, deposits: v.deposits, gross: gross, tips: v.tips, hours: v.hours, supplies: supplies,
      suppliesBy: by, splitPct: v.splitPct, boothRent: v.rent, weeks: v.weeks, split: split, rent: rent, diff: diff, diffYear: r2(diff * v.weeks), better: better,
      breakEven: be, breakEvenHours: beHours, aboveBreakEven: be === null ? false : takings > be };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TattooCalc = api;
})(this);
