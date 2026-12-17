(function (root) {
  // Running pace and race time predictor (general fitness estimate):
  //   pace per km = time / km;  pace per mile = time / miles (1 mile = 1.609344 km);  speed = distance / hours
  //   Riegel prediction: T2 = T1 x (D2 / D1)^1.06 for 5K, 10K, half marathon (21.0975 km) and marathon (42.195 km)
  //   goal pace = goal time / goal distance;  even splits = split number x split length x goal pace (last split = the finish)
  var KM_PER_MILE = 1.609344, EXP = 1.06;
  var EVENTS = [{ key: '5k', name: '5K', km: 5 }, { key: '10k', name: '10K', km: 10 }, { key: 'half', name: 'Half marathon', km: 21.0975 }, { key: 'marathon', name: 'Marathon', km: 42.195 }];
  var DEFAULTS = { distUnit: 'km', distance: 10, time: '50:00', goalEvent: 'half', goalTime: '1:45:00', splitUnit: 'km' };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function r1(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10; }
  // "1:45:00" or "50:00" = h:mm:ss or mm:ss; a plain number = minutes. Returns seconds, null when blank, NaN when not a time.
  function parseTime(v) {
    if (blank(v)) return null;
    var s = String(v).trim(), parts = s.split(':');
    if (parts.length > 3 || parts.some(function (p) { return !/^\d+(\.\d+)?$/.test(p.trim()); })) return NaN;
    var n = parts.map(Number);
    if (n.length === 1) return n[0] * 60;
    for (var i = 1; i < n.length; i++) if (n[i] >= 60) return NaN;
    return n.length === 2 ? n[0] * 60 + n[1] : n[0] * 3600 + n[1] * 60 + n[2];
  }
  // seconds -> "h:mm:ss" (or "m:ss" under an hour), rounded to the nearest second
  function fmtTime(sec) {
    if (sec == null || !isFinite(sec)) return '-';
    var t = Math.round(sec + 1e-9), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60, ss = (s < 10 ? '0' : '') + s;
    return h ? h + ':' + (m < 10 ? '0' : '') + m + ':' + ss : m + ':' + ss;
  }
  function calculate(input) {
    input = input || {};
    var errors = [], unit = blank(input.distUnit) ? 'km' : String(input.distUnit), split = blank(input.splitUnit) ? 'km' : String(input.splitUnit);
    var d = num(input.distance), secs = parseTime(input.time), goal = parseTime(input.goalTime), ev = null;
    EVENTS.forEach(function (e) { if (e.key === String(input.goalEvent)) ev = e; });
    if (unit !== 'km' && unit !== 'mi') errors.push('distUnit');
    if (!(d > 0 && d <= 1000)) errors.push('distance');
    if (!(secs > 0 && secs <= 30 * 24 * 3600)) errors.push('time');
    if (goal !== null && !(goal > 0 && goal <= 30 * 24 * 3600)) errors.push('goalTime');
    if (!ev && (goal !== null || !blank(input.goalEvent))) errors.push('goalEvent');
    if (split !== 'km' && split !== 'mi') errors.push('splitUnit');
    if (errors.length) return { valid: false, errors: errors };
    var km = unit === 'mi' ? d * KM_PER_MILE : d, miles = km / KM_PER_MILE, paceKm = secs / km, kmh = km / (secs / 3600);
    var predictions = EVENTS.map(function (e) {
      var ratio = e.km / km, t = secs * Math.pow(ratio, EXP);
      return { key: e.key, name: e.name, km: e.km, time: Math.round(t + 1e-9), paceKm: t / e.km, paceMi: t / e.km * KM_PER_MILE, ratio: ratio, stretch: ratio > 4 || ratio < 0.25 };
    });
    var res = { valid: true, errors: [], distUnit: unit, distance: d, km: r2(km), miles: r2(miles), seconds: secs, paceKm: paceKm, paceMi: paceKm * KM_PER_MILE,
      kmh: r2(kmh), mph: r2(kmh / KM_PER_MILE), predictions: predictions, goal: null };
    if (goal !== null && ev) {
      var pred = predictions.filter(function (p) { return p.key === ev.key; })[0], len = split === 'mi' ? KM_PER_MILE : 1, pace = goal / ev.km, splits = [];
      var whole = Math.floor(ev.km / len + 1e-9);
      for (var i = 1; i <= whole; i++) splits.push({ label: String(i), dist: r2(i * len / (split === 'mi' ? KM_PER_MILE : 1)), time: i * len * pace, split: len * pace });
      var rest = ev.km - whole * len;
      if (rest > 0.0005) splits.push({ label: 'Finish', dist: split === 'mi' ? r2(ev.km / KM_PER_MILE) : ev.km, time: goal, split: rest * pace });
      else splits[splits.length - 1].label = whole + ' (finish)';
      var diff = goal - pred.time;
      res.goal = { key: ev.key, name: ev.name, km: ev.km, seconds: goal, paceKm: pace, paceMi: pace * KM_PER_MILE, kmh: r2(ev.km / (goal / 3600)), splitUnit: split,
        splits: splits, predicted: pred.time, diff: diff, diffPct: r1(diff / pred.time * 100) };
    }
    return res;
  }
  var api = { DEFAULTS: DEFAULTS, EVENTS: EVENTS, KM_PER_MILE: KM_PER_MILE, num: num, parseTime: parseTime, fmtTime: fmtTime, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RunCalc = api;
})(this);
