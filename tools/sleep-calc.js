(function (root) {
  // Sleep cycle estimate (not medical advice; cycle length varies by person, roughly 80 to 110 minutes):
  //   mode 'wake'     (wake-up time known):  bedtime   = wake - fall-asleep minutes - n x cycle, for n = 6, 5, 4 cycles
  //   mode 'bed'      (bedtime known):       wake time = bed + fall-asleep minutes + n x cycle
  //   mode 'duration' (both known):          time in bed = (wake - bed) mod 24 h, so 23:30 -> 06:45 = 7 h 15 min
  //                                          estimated sleep = time in bed - fall-asleep minutes; vs goal = sleep - goal
  // Times are minutes after midnight (0-1439) and wrap round midnight.
  var DAY = 1440, CYCLES = [6, 5, 4];
  var DEFAULTS = { mode: 'wake', wake: '06:30', bed: '22:30', fall: 15, cycle: 90, goal: 8 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function mod(a, n) { return ((a % n) + n) % n; }
  // '06:30', '6:30', '6.30', '18:05', '6:30 pm', '12:15am', '7pm' -> minutes after midnight; null if blank, NaN if invalid
  function parseTime(v) {
    if (blank(v)) return null;
    var m = String(v).trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?$/);
    if (!m) return NaN;
    var h = +m[1], mi = m[2] === undefined ? 0 : +m[2], ap = m[3] ? m[3].charAt(0) : '';
    if (m[2] === undefined && !ap) return NaN;
    if (mi > 59) return NaN;
    if (ap) { if (h < 1 || h > 12) return NaN; h = h % 12 + (ap === 'p' ? 12 : 0); } else if (h > 23) return NaN;
    return h * 60 + mi;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt24(t) { t = mod(Math.round(t), DAY); return pad(Math.floor(t / 60)) + ':' + pad(t % 60); }
  function fmt12(t) { t = mod(Math.round(t), DAY); var h = Math.floor(t / 60), h12 = h % 12 === 0 ? 12 : h % 12; return h12 + ':' + pad(t % 60) + (h < 12 ? ' am' : ' pm'); }
  function hm(mins) { var s = mins < 0 ? '-' : '', a = Math.round(Math.abs(mins)), h = Math.floor(a / 60), m = a % 60; return s + (h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min'); }
  function calculate(input) {
    input = input || {};
    var mode = input.mode || 'wake', errors = [];
    if (['wake', 'bed', 'duration'].indexOf(mode) < 0) return { valid: false, errors: ['mode'] };
    var wake = parseTime(input.wake), bed = parseTime(input.bed), fall = num(input.fall), cycle = num(input.cycle), goal = num(input.goal);
    if (fall === null) fall = 0;
    if (!(fall >= 0 && fall <= 120)) errors.push('fall');
    if (mode !== 'duration') { if (cycle === null) cycle = 90; if (!(cycle >= 60 && cycle <= 120)) errors.push('cycle'); }
    if (mode !== 'bed' && !(wake >= 0)) errors.push('wake');
    if (mode !== 'wake' && !(bed >= 0)) errors.push('bed');
    if (mode === 'duration') { if (goal === null) goal = 8; if (!(goal > 0 && goal <= 16)) errors.push('goal'); }
    if (errors.length) return { valid: false, errors: errors };
    var r = { valid: true, errors: [], mode: mode, fall: fall };
    if (mode === 'wake' || mode === 'bed') {
      r.cycle = cycle; r.options = CYCLES.map(function (n) {
        var sleep = n * cycle, t = mode === 'wake' ? mod(wake - fall - sleep, DAY) : mod(bed + fall + sleep, DAY);
        return { cycles: n, time: t, time24: fmt24(t), time12: fmt12(t), sleepMin: sleep, sleepHours: sleep / 60, inBedMin: sleep + fall };
      });
      if (mode === 'wake') { r.wake = wake; r.asleepBy = null; } else { r.bed = bed; r.asleepBy = mod(bed + fall, DAY); }
      return r;
    }
    var inBed = mod(wake - bed, DAY);
    if (inBed === 0) return { valid: false, errors: ['same'] };
    var sleep = Math.max(0, inBed - fall), goalMin = goal * 60;
    r.bed = bed; r.wake = wake; r.goal = goal; r.crossesMidnight = wake < bed;
    r.inBedMin = inBed; r.inBedHours = inBed / 60; r.sleepMin = sleep; r.sleepHours = sleep / 60;
    r.diffMin = sleep - goalMin; r.goalPct = sleep / goalMin * 100; r.cyclesApprox = sleep / 90;
    r.status = Math.abs(r.diffMin) < 0.5 ? 'ON GOAL' : r.diffMin < 0 ? 'SHORT' : 'OVER';
    return r;
  }
  var api = { DEFAULTS: DEFAULTS, CYCLES: CYCLES, num: num, parseTime: parseTime, fmt24: fmt24, fmt12: fmt12, hm: hm, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SleepCalc = api;
})(this);
