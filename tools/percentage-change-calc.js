(function (root) {
  function val(v) { if (v === null || v === undefined || String(v).trim() === '') return null; var n = parseFloat(v); return isFinite(n) ? n : null; }
  // Every function returns null when an input is missing or the answer is undefined (division by zero).
  // % change from A to B = (B - A) / |A| x 100
  function change(a, b) { a = val(a); b = val(b); if (a === null || b === null || a === 0) return null; return (b - a) / Math.abs(a) * 100; }
  // P% of X = P / 100 x X
  function percentOf(p, x) { p = val(p); x = val(x); if (p === null || x === null) return null; return p / 100 * x; }
  // X is what % of Y = X / Y x 100
  function whatPercent(x, y) { x = val(x); y = val(y); if (x === null || y === null || y === 0) return null; return x / y * 100; }
  // Increase X by P%: X x (1 + P/100); decrease: X x (1 - P/100)
  function applyChange(x, p, dir) { x = val(x); p = val(p); if (x === null || p === null) return null; return x * (1 + (dir === 'decrease' ? -p : p) / 100); }
  // Original before a P% increase: final / (1 + P/100); before a decrease: final / (1 - P/100)
  function reverse(fin, p, dir) {
    fin = val(fin); p = val(p); if (fin === null || p === null) return null;
    var f = 1 + (dir === 'decrease' ? -p : p) / 100; if (f === 0) return null; return fin / f;
  }
  var api = { change: change, percentOf: percentOf, whatPercent: whatPercent, applyChange: applyChange, reverse: reverse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PercentageChangeCalc = api;
})(this);
