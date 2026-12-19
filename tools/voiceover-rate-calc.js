(function (root) {
  // Voice-over rate and usage fee quote (an estimate).
  //   base fee = session fee x sessions (session basis) or rate per finished minute x finished minutes (minute basis)
  //   usage fee = base fee x (usage multiplier - 1) (multiplier mode) or a flat usage add-on (flat mode)
  //   total quote = base fee + usage fee; commission = total quote x agent commission %
  //   studio costs = studio / equipment cost per session x sessions
  //   net = total quote - commission - studio costs; net per finished minute = net / finished minutes
  //   net per hour = net / (session hours + editing hours)
  //   renewal fee = total quote x renewal %, charged if the licence is renewed after the licence term; net renewal = renewal fee less commission
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var BASES = { session: 'a session fee', minute: 'a rate per finished minute' };
  var USAGE = { multiplier: 'a multiplier on the base fee', flat: 'a flat usage add-on' };
  var DEFAULTS = { rateBasis: 'session', sessionFee: 300, perMinuteRate: 80, finishedMinutes: 4, sessions: 1, usageMode: 'multiplier', usageMultiplier: 1.5,
    usageFlat: 200, termMonths: 12, renewalPct: 50, studioCost: 40, commissionPct: 10, sessionHours: 2, editHours: 1.5 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e6; }, count = function (x) { return x > 0 && x <= 1e4; }, pct = function (x) { return x >= 0 && x <= 100; },
      count0 = function (x) { return x >= 0 && x <= 1e4; }, mult = function (x) { return x >= 1 && x <= 50; }, months = function (x) { return x > 0 && x <= 600; };
    v.rateBasis = BASES[input.rateBasis] ? input.rateBasis : 'session';
    v.usageMode = USAGE[input.usageMode] ? input.usageMode : 'multiplier';
    if (v.rateBasis === 'session') { get('sessionFee', money, true); v.perMinuteRate = num(input.perMinuteRate) || 0; }
    else { get('perMinuteRate', money, true); v.sessionFee = num(input.sessionFee) || 0; }
    get('finishedMinutes', count, true); get('sessions', count0, true);
    if (v.usageMode === 'multiplier') { get('usageMultiplier', mult, true); v.usageFlat = num(input.usageFlat) || 0; }
    else { get('usageFlat', money, true); v.usageMultiplier = num(input.usageMultiplier) || 1; }
    get('termMonths', months, true); get('renewalPct', function (x) { return x >= 0 && x <= 500; }); get('studioCost', money); get('commissionPct', pct);
    get('sessionHours', count0, true); get('editHours', count0);
    if (errors.indexOf('sessionHours') < 0 && errors.indexOf('editHours') < 0 && v.sessionHours + v.editHours <= 0) errors.push('sessionHours');
    if (errors.length) return { valid: false, errors: errors };
    var base = v.rateBasis === 'session' ? v.sessionFee * v.sessions : v.perMinuteRate * v.finishedMinutes;
    var usage = v.usageMode === 'multiplier' ? base * (v.usageMultiplier - 1) : v.usageFlat;
    var total = base + usage, commission = total * v.commissionPct / 100, studio = v.studioCost * v.sessions, net = total - commission - studio;
    var hours = v.sessionHours + v.editHours, renewal = total * v.renewalPct / 100, renewalNet = renewal * (1 - v.commissionPct / 100);
    return { valid: true, errors: [], inputs: v, basisName: BASES[v.rateBasis], usageName: USAGE[v.usageMode],
      baseFee: c(base), usageFee: c(usage), total: c(total), commission: c(commission), studio: c(studio), net: c(net),
      netPerMinute: c(net / v.finishedMinutes), grossPerMinute: c(total / v.finishedMinutes), hours: hours, netPerHour: c(net / hours),
      usagePerMonth: c(usage / v.termMonths), renewal: c(renewal), renewalNet: c(renewalNet), netWithRenewal: c(net + renewalNet),
      usageSharePct: c(total > 0 ? usage / total * 100 : 0), isLoss: net < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, BASES: BASES, USAGE: USAGE, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VoiceOverCalc = api;
})(this);
