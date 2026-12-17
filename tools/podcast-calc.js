(function (root) {
  // Podcast sponsorship rate and CPM calculator (estimate):
  //   revenue per ad read = downloads per episode (at 30 days) / 1,000 x CPM, for pre-roll, mid-roll and post-roll
  //   per episode (gross) = sum of reads x slots x fill rate;  commission = gross x agency/network %;  net = gross - commission
  //   per month = per episode x episodes per month;  per year = per month x 12
  //   flat-fee equivalent = what every slot in one episode is worth at your CPMs (100% filled)
  //   downloads needed = monthly target / (net per download per month), rounded up
  var SLOTS = [{ key: 'pre', name: 'Pre-roll' }, { key: 'mid', name: 'Mid-roll' }, { key: 'post', name: 'Post-roll' }];
  var DEFAULTS = { downloads: 5000, cpmPre: 18, cpmMid: 25, cpmPost: 10, slotsPre: 1, slotsMid: 2, slotsPost: 1, episodes: 4, fillPct: 75, commissionPct: 30, target: 2000 };
  // [min, max, value when blank, whole number]
  var RULES = { downloads: [0, 1e9, null], cpmPre: [0, 1e4, 0], cpmMid: [0, 1e4, 0], cpmPost: [0, 1e4, 0], slotsPre: [0, 10, 0, 1], slotsMid: [0, 10, 0, 1], slotsPost: [0, 10, 0, 1],
    episodes: [0, 31, null], fillPct: [0, 100, 100], commissionPct: [0, 99.9, 0], target: [0, 1e9, null] };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function r2(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function calculate(input) {
    input = input || {};
    var errors = [], v = {};
    Object.keys(RULES).forEach(function (k) {
      var x = num(input[k]), r = RULES[k];
      if (x === null) { v[k] = r[2]; if (r[2] === null && k !== 'target') errors.push(k); return; }
      if (!(x >= r[0] && x <= r[1]) || (r[3] && Math.floor(x) !== x)) errors.push(k); else v[k] = x;
    });
    if (errors.indexOf('downloads') < 0 && !(v.downloads > 0)) errors.push('downloads');
    if (errors.indexOf('episodes') < 0 && !(v.episodes > 0)) errors.push('episodes');
    if (errors.length) return { valid: false, errors: errors };
    var fill = v.fillPct / 100, keep = 1 - v.commissionPct / 100, eps = v.episodes;
    var lines = SLOTS.map(function (s) {
      var cap = s.key.charAt(0).toUpperCase() + s.key.slice(1), cpm = v['cpm' + cap], n = v['slots' + cap], read = r2(v.downloads / 1000 * cpm);
      var ep = r2(read * n * fill);
      return { key: s.key, name: s.name, slots: n, cpm: cpm, read: read, full: r2(read * n), episode: ep, month: r2(ep * keep * eps) };
    });
    var slots = lines.reduce(function (s, l) { return s + l.slots; }, 0), flat = r2(lines.reduce(function (s, l) { return s + l.full; }, 0));
    if (!(slots > 0)) return { valid: false, errors: ['slots'] };
    if (!(flat > 0)) return { valid: false, errors: ['cpm'] };
    var gross = r2(flat * fill), commission = r2(gross * v.commissionPct / 100), net = r2(gross - commission);
    var month = r2(net * eps), grossMonth = r2(gross * eps), commMonth = r2(commission * eps);
    var perDl = flat / v.downloads * fill * keep * eps, need = null;
    if (v.target !== null && v.target > 0 && perDl > 0) need = Math.ceil(v.target / perDl - 1e-9);
    return { valid: true, errors: [], downloads: v.downloads, episodes: eps, fillPct: v.fillPct, commissionPct: v.commissionPct, lines: lines, slots: slots,
      avgRead: r2(flat / slots), flat: flat, effectiveCpm: r2(flat / v.downloads * 1000), adsSold: r2(slots * fill * eps),
      gross: gross, commission: commission, net: net, grossMonth: grossMonth, commissionMonth: commMonth, month: month, year: r2(month * 12), grossYear: r2(grossMonth * 12),
      target: v.target, needed: need, neededRatio: need === null ? null : r2(need / v.downloads), onTarget: need !== null && need <= v.downloads,
      gap: v.target === null ? null : r2(v.target - month), perThousandMonth: r2(perDl * 1000) };
  }
  var api = { DEFAULTS: DEFAULTS, SLOTS: SLOTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PodcastCalc = api;
})(this);
