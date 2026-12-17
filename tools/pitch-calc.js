(function (root) {
  // Freelance writing pitches (up to 20):
  //   fee = flat fee if one is entered, otherwise word count x rate per word
  //   won = Accepted + Paid;  acceptance rate = won / pitches with an answer (Accepted, Paid or Rejected)
  //   response days = response date - pitched date, averaged over pitches with both dates
  //   expected income = fees of won pitches;  paid income = fees of Paid pitches;  still to be paid = expected - paid
  //   rate per word = expected income from won pitches with a word count / their words;  rate per hour = expected income / all hours (pitching included)
  //   follow-up due = status Pitched, no response date, and (as-of date - pitched date) >= follow-up days
  var MAX = 20, DAY = 86400000, STATUSES = ['Pitched', 'Accepted', 'Paid', 'Rejected'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function date(v) {
    if (blank(v)) return null; var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim()); if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function status(v) { if (blank(v)) return null; var s = String(v).trim().toLowerCase(); for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].toLowerCase() === s) return STATUSES[i]; return NaN; }
  var P = function (name, st, words, rate, flat, pitched, response, hours) { return { name: name, status: st, words: words, rate: rate, flat: flat, pitched: pitched, response: response, hours: hours }; };
  var DEFAULTS = { asOf: '2026-12-17', followUp: 14, pitches: [
    P('Travel magazine: slow rail trips', 'Paid', 1200, 0.3, '', '2026-10-01', '2026-10-08', 6),
    P('Business blog: invoicing tips', 'Paid', 1500, '', 250, '2026-10-05', '2026-10-09', 5),
    P('Parenting site: screen time rules', 'Rejected', 1000, 0.25, '', '2026-10-10', '2026-10-24', 1),
    P('Food magazine: winter soups', 'Accepted', 1800, 0.4, '', '2026-11-02', '2026-11-12', 8),
    P('Tech newsletter: password habits', 'Rejected', 900, '', 150, '2026-11-05', '2026-11-07', 1),
    P('Garden magazine: seed saving', 'Pitched', 1200, 0.35, '', '2026-11-20', '', 1),
    P('Money site: side income ideas', 'Pitched', 1000, '', 300, '2026-12-08', '', 1),
    P('Local paper: market profile', 'Accepted', 800, 0.2, '', '2026-11-25', '2026-11-27', 4)] };
  function calculate(input) {
    input = input || {}; var errors = [], rows = [];
    var asOf = date(input.asOf), fu = num(input.followUp);
    if (fu === null) fu = 14;
    if (asOf !== null && isNaN(asOf)) errors.push('asOf');
    if (!(fu >= 1 && fu <= 365 && fu === Math.floor(fu))) errors.push('followUp');
    (input.pitches || []).slice(0, MAX).forEach(function (a, i) {
      a = a || {}; var name = blank(a.name) ? '' : String(a.name).trim(), st = status(a.status), w = num(a.words), r = num(a.rate), fl = num(a.flat), h = num(a.hours), pd = date(a.pitched), rd = date(a.response);
      if (!name && w === null && r === null && fl === null && h === null && pd === null && rd === null) return;
      if (st === null) st = 'Pitched';
      if (w === null) w = 0; if (h === null) h = 0;
      if (st !== st || !(w >= 0 && w <= 1e6) || !(r === null || (r >= 0 && r <= 1e4)) || !(fl === null || (fl >= 0 && fl <= 1e7)) || !(h >= 0 && h <= 1e4) ||
        (pd !== null && isNaN(pd)) || (rd !== null && isNaN(rd)) || (pd !== null && rd !== null && rd < pd)) { errors.push('pitch' + (i + 1)); return; }
      var fee = fl !== null ? c(fl) : c(w * (r || 0));
      rows.push({ row: i + 1, name: name || 'Pitch ' + (i + 1), status: st, words: w, rate: r, flat: fl !== null, fee: fee, hours: h, pitched: pd, response: rd });
    });
    if (!errors.length && !rows.length) errors.push('pitches');
    if (errors.length) return { valid: false, errors: errors };
    var T = { won: 0, answered: 0, paidN: 0, pending: 0, expected: 0, paid: 0, pipeline: 0, hours: 0, wonFeeW: 0, wonWords: 0, days: 0, daysN: 0 }, due = [];
    var list = rows.map(function (o) {
      var won = o.status === 'Accepted' || o.status === 'Paid', days = o.pitched !== null && o.response !== null ? Math.round((o.response - o.pitched) / DAY) : null;
      var waiting = o.status === 'Pitched' && o.pitched !== null && o.response === null && asOf !== null ? Math.round((asOf - o.pitched) / DAY) : null;
      var isDue = waiting !== null && waiting >= fu, dueOn = o.status === 'Pitched' && o.pitched !== null && o.response === null ? iso(o.pitched + fu * DAY) : null;
      T.hours += o.hours; if (o.status !== 'Pitched') T.answered++; if (o.status === 'Pitched') { T.pending++; T.pipeline = c(T.pipeline + o.fee); }
      if (won) { T.won++; T.expected = c(T.expected + o.fee); if (o.words > 0) { T.wonFeeW = c(T.wonFeeW + o.fee); T.wonWords += o.words; } }
      if (o.status === 'Paid') { T.paidN++; T.paid = c(T.paid + o.fee); }
      if (days !== null) { T.days += days; T.daysN++; }
      var out = { row: o.row, name: o.name, status: o.status, words: o.words, fee: o.fee, flat: o.flat, hours: o.hours, pitched: o.pitched === null ? '' : iso(o.pitched),
        response: o.response === null ? '' : iso(o.response), days: days, waiting: waiting, due: isDue, dueOn: dueOn, won: won };
      if (isDue) due.push(out);
      return out;
    });
    var next = null;
    list.forEach(function (o) { if (o.dueOn && !o.due && (next === null || o.dueOn < next.dueOn)) next = o; });
    return { valid: true, errors: [], pitches: list, count: list.length, answered: T.answered, won: T.won, paidCount: T.paidN, pending: T.pending,
      rejected: T.answered - T.won, acceptance: T.answered > 0 ? Math.round(T.won / T.answered * 1000) / 10 : null,
      avgDays: T.daysN > 0 ? Math.round(T.days / T.daysN * 10) / 10 : null, replies: T.daysN,
      expected: T.expected, paid: T.paid, owed: c(T.expected - T.paid), pipeline: T.pipeline, hours: Math.round(T.hours * 100) / 100, words: T.wonWords,
      perWord: T.wonWords > 0 ? Math.round(T.wonFeeW / T.wonWords * 1000) / 1000 : null, perHour: T.hours > 0 ? c(T.expected / T.hours) : null,
      followUp: fu, asOf: asOf === null ? null : iso(asOf), due: due.map(function (o) { return o.name; }), dueCount: due.length,
      nextDue: next ? { name: next.name, date: next.dueOn } : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, STATUSES: STATUSES, num: num, date: date, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PitchCalc = api;
})(this);
