(function (root) {
  // Blank amounts count as 0; anything else must be a number of 0 or more (enter debts as positive balances).
  function parse(v) {
    if (v === undefined || v === null || String(v).trim() === '') return 0;
    var n = Number(String(v).replace(/[,\s$]/g, ''));
    return isFinite(n) && n >= 0 ? n : NaN;
  }
  // lines: [{ name, type: 'asset'|'liability', amount }]
  function calc(lines) {
    var assets = 0, liabilities = 0, invalid = [], rows = [];
    (lines || []).forEach(function (l, idx) {
      var a = parse(l.amount), type = l.type === 'liability' ? 'liability' : 'asset';
      if (isNaN(a)) { invalid.push(idx + 1); return; }
      rows.push({ name: l.name || '', type: type, amount: a });
      if (type === 'asset') assets += a; else liabilities += a;
    });
    var ratio = assets > 0 ? liabilities / assets : null;
    return { assets: assets, liabilities: liabilities, netWorth: assets - liabilities, debtToAsset: ratio,
      debtToAssetPct: ratio === null ? null : ratio * 100, invalid: invalid, rows: rows };
  }
  var api = { parse: parse, calc: calc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NetWorthCalc = api;
})(this);
