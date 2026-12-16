(function (root) {
  // Contractor bid win rate and markup tracker (up to 30 bids; an estimate, not financial advice):
  //   outcome is Won, Lost or Pending (blank = Pending); win rate by count = won / (won + lost), pending excluded
  //   win rate by value = value won / (value won + value lost)
  //   average markup (simple average of the markups entered) on wins and on losses
  //   markup is on cost, so profit on a won bid = amount x markup / (1 + markup), to the cent; average profit per win = mean of those
  //   price gap on a lost bid with a winning price = amount - winning price, and as a % of the winning price
  //   break-even win rate = estimating cost per bid / average profit per won job (capped at 100 on display)
  //   expected profit per bid = win rate x average profit per win - estimating cost per bid
  //   estimating spend per win = estimating cost per bid / win rate
  var MAX = 30;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function rc(x) { return Math.round(x + (x >= 0 ? 1e-7 : -1e-7)); }
  function r2(x) { return rc(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function outcome(v) { var s = blank(v) ? 'pending' : String(v).trim().toLowerCase(); if (s === 'won' || s === 'w') return 'Won'; if (s === 'lost' || s === 'l') return 'Lost'; if (s === 'pending' || s === 'p' || s === 'open') return 'Pending'; return null; }
  var DEFAULTS = { estCost: 1200, bids: [
    { name: 'Kitchen renovation', amount: 48000, markup: 18, outcome: 'Won' },
    { name: 'Deck and pergola', amount: 22500, markup: 22, outcome: 'Lost', winPrice: 19800 },
    { name: 'Bathroom refit', amount: 31000, markup: 20, outcome: 'Won' },
    { name: 'Office fit-out', amount: 96000, markup: 15, outcome: 'Lost', winPrice: 89500 },
    { name: 'Roof replacement', amount: 18400, markup: 25, outcome: 'Lost', winPrice: 16900 },
    { name: 'Garage conversion', amount: 41000, markup: 18, outcome: 'Won' },
    { name: 'School repaint', amount: 27500, markup: 12, outcome: 'Won' },
    { name: 'Shopfront', amount: 64000, markup: 20, outcome: 'Lost', winPrice: 58000 },
    { name: 'Warehouse slab', amount: 120000, markup: 14, outcome: 'Pending' },
    { name: 'Fence and gates', amount: 9800, markup: 24, outcome: 'Pending' }] };
  function calculate(input) {
    input = input || {};
    var errors = [], rows = [], est = num(input.estCost);
    if (est === null) est = 0;
    if (!(est >= 0 && est <= 1e9)) errors.push('estCost');
    (input.bids || []).slice(0, MAX).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim();
      var am = num(x.amount), mk = num(x.markup), wp = num(x.winPrice), oc = outcome(x.outcome);
      if (!name && am === null && mk === null && wp === null && blank(x.outcome)) return; // an empty row
      var ok = am !== null && am > 0 && am <= 1e10 && (mk === null || (mk >= 0 && mk <= 1000)) && (wp === null || (wp > 0 && wp <= 1e10)) && oc !== null;
      if (!ok) { errors.push('bid' + (i + 1)); return; }
      rows.push({ row: i + 1, name: name || 'Bid ' + (i + 1), amount: am, markup: mk, outcome: oc, winPrice: oc === 'Lost' ? wp : null });
    });
    if (!errors.length && !rows.length) errors.push('bids');
    if (errors.length) return { valid: false, errors: errors };
    var n = { Won: 0, Lost: 0, Pending: 0 }, v = { Won: 0, Lost: 0, Pending: 0 }, mS = { Won: 0, Lost: 0 }, mN = { Won: 0, Lost: 0 };
    var profC = 0, profN = 0, gapC = 0, gapP = 0, gapN = 0;
    rows.forEach(function (b) {
      var aC = rc(b.amount * 100); n[b.outcome]++; v[b.outcome] += aC;
      if (b.markup !== null && b.outcome !== 'Pending') { mS[b.outcome] += b.markup; mN[b.outcome]++; }
      b.profit = null; b.gap = null; b.gapPct = null;
      if (b.outcome === 'Won' && b.markup !== null) { b.profit = rc(aC * b.markup / (100 + b.markup)) / 100; profC += rc(aC * b.markup / (100 + b.markup)); profN++; }
      if (b.winPrice !== null) { var gC = aC - rc(b.winPrice * 100); b.gap = gC / 100; b.gapPct = r1(gC / (b.winPrice * 100) * 100); gapC += gC; gapP += gC / (b.winPrice * 100) * 100; gapN++; }
    });
    var dec = n.Won + n.Lost, decV = v.Won + v.Lost;
    var avgProfit = profN ? r2(profC / profN / 100) : null;
    var winRate = dec ? r1(n.Won / dec * 100) : null, wr = dec ? n.Won / dec : null;
    var be = avgProfit !== null && avgProfit > 0 ? r1(est / avgProfit * 100) : null;
    return { valid: true, errors: [], estCost: est, bids: rows, count: rows.length, won: n.Won, lost: n.Lost, pending: n.Pending, decided: dec,
      wonValue: v.Won / 100, lostValue: v.Lost / 100, pendingValue: v.Pending / 100, decidedValue: decV / 100,
      winRate: winRate, valueRate: decV ? r1(v.Won / decV * 100) : null,
      avgMarkupWon: mN.Won ? r1(mS.Won / mN.Won) : null, avgMarkupLost: mN.Lost ? r1(mS.Lost / mN.Lost) : null,
      markupDiff: mN.Won && mN.Lost ? r1(mS.Lost / mN.Lost - mS.Won / mN.Won) : null,
      avgProfitWon: avgProfit, breakEven: be, breakEvenMet: be === null || winRate === null ? null : winRate >= be - 1e-9,
      expectedPerBid: wr !== null && avgProfit !== null ? r2(wr * avgProfit - est) : null,
      spendPerWin: wr ? r2(est / wr) : null,
      gapCount: gapN, avgGap: gapN ? r2(gapC / gapN / 100) : null, avgGapPct: gapN ? r1(gapP / gapN) : null };
  }
  var api = { DEFAULTS: DEFAULTS, MAX: MAX, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BidCalc = api;
})(this);
