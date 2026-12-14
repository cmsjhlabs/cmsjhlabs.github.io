(function (root) {
  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  // Parse a clock time to minutes after midnight: "17:30", "9:05", "9", "5:30 pm", "12am". Blank -> null, invalid -> NaN.
  function parseTime(v) {
    if (blank(v)) return null;
    var m = String(v).trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a|p)?$/);
    if (!m) return NaN;
    var h = +m[1], mi = m[2] ? +m[2] : 0, ap = m[3];
    if (mi > 59) return NaN;
    if (ap) { if (h < 1 || h > 12) return NaN; h = h % 12 + (ap[0] === 'p' ? 12 : 0); }
    else if (h > 23) return NaN;
    return h * 60 + mi;
  }
  // Minutes worked in one shift. An end time earlier than the start means the shift ran past midnight,
  // the same as Excel's =MOD(end-start,1). Equal start and end counts as 0.
  function shiftMinutes(startMin, endMin) { return ((endMin - startMin) % 1440 + 1440) % 1440; }
  // Minutes -> "h:mm" (hours are not wrapped at 24, so a week shows 47:45).
  function hm(min) { var m = Math.round(min); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
  // o: { days: [{ start, end, brk }] (up to 7), rate (optional), otAfter (optional weekly hours), otMult (default 1.5) }
  function calc(o) {
    o = o || {};
    var days = o.days || [], rows = [], errors = [], total = 0, worked = 0;
    for (var d = 0; d < days.length && d < 7; d++) {
      var x = days[d] || {}, s = parseTime(x.start), e = parseTime(x.end), b = blank(x.brk) ? 0 : parseFloat(x.brk);
      var row = { day: DAYS[d], blank: false, overnight: false, minutes: 0, hours: 0, error: null };
      if (s === null && e === null) { row.blank = true; if (!blank(x.brk) && b !== 0) row.error = 'time'; }
      else if (s === null || e === null || isNaN(s) || isNaN(e)) row.error = 'time';
      else if (!isFinite(b) || b < 0) row.error = 'break';
      else {
        var span = shiftMinutes(s, e);
        if (b > span) row.error = 'break';
        else { row.overnight = e < s; row.minutes = span - b; row.hours = row.minutes / 60; total += row.minutes; if (row.minutes > 0) worked++; }
      }
      if (row.error) errors.push({ day: d, field: row.error });
      rows.push(row);
    }
    var rate = blank(o.rate) ? null : parseFloat(o.rate), otAfter = blank(o.otAfter) ? null : parseFloat(o.otAfter);
    var otMult = blank(o.otMult) ? 1.5 : parseFloat(o.otMult);
    if (rate !== null && !(rate >= 0)) errors.push({ day: null, field: 'rate' });
    if (otAfter !== null && !(otAfter >= 0)) errors.push({ day: null, field: 'otAfter' });
    if (!(otMult >= 1)) errors.push({ day: null, field: 'otMult' });
    var hours = total / 60, regular = otAfter === null ? hours : Math.min(hours, otAfter), overtime = hours - regular;
    var pay = rate === null ? null : rate * regular + rate * otMult * overtime;
    return { valid: errors.length === 0, errors: errors, rows: rows, minutes: total, hours: hours, hm: hm(total), daysWorked: worked,
      regularHours: regular, overtimeHours: overtime, rate: rate, otAfter: otAfter, otMult: otMult,
      regularPay: rate === null ? null : rate * regular, overtimePay: rate === null ? null : rate * otMult * overtime, pay: pay };
  }
  var api = { DAYS: DAYS, parseTime: parseTime, shiftMinutes: shiftMinutes, hm: hm, calc: calc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TimeCardCalc = api;
})(this);
