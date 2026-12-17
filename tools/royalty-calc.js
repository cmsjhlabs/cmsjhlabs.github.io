(function (root) {
  // Book royalties for a self-published title, all per month:
  //   royalty per copy = fixed royalty if one is entered, otherwise list price x royalty % - print cost (print cost only for paperback and hardcover)
  //   format royalties = units x royalty per copy;  page-read royalties = pages read x rate per page
  //   total royalties = all formats + page reads;  net = total royalties - ad spend
  //   ad ROI = (royalties - ad spend) / ad spend;  royalties per 1 of ads = royalties / ad spend
  //   production costs = editing + cover + narration + other;  months to break even = production costs / net (only when net > 0)
  var FORMATS = [['ebook', 'Ebook', false], ['paper', 'Paperback', true], ['hard', 'Hardcover', true], ['audio', 'Audiobook', false]];
  var COSTS = ['editing', 'cover', 'narration', 'other'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function inR(v, lo, hi) { return v >= lo && v <= hi; }
  var DEFAULTS = {
    ebookPrice: 4.99, ebookPct: 70, ebookFixed: '', ebookUnits: 120,
    paperPrice: 14.99, paperPct: 60, paperFixed: '', paperPrint: 4.2, paperUnits: 30,
    hardPrice: 24.99, hardPct: 60, hardFixed: '', hardPrint: 7.5, hardUnits: 5,
    audioPrice: 19.99, audioPct: '', audioFixed: 5.25, audioUnits: 10,
    pages: 15000, perPage: 0.0045, ads: 250, editing: 900, cover: 350, narration: 1200, other: '' };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, lo, hi) { var n = num(input[k]); if (n === null) n = 0; if (!inR(n, lo, hi)) errors.push(k); v[k] = n; }
    FORMATS.forEach(function (f) {
      var k = f[0]; get(k + 'Price', 0, 1e4); get(k + 'Pct', 0, 100);
      var fx = num(input[k + 'Fixed']); if (fx !== null && !inR(fx, 0, 1e4)) errors.push(k + 'Fixed'); v[k + 'Fixed'] = fx;
      if (f[2]) get(k + 'Print', 0, 1e4); get(k + 'Units', 0, 1e7);
    });
    get('pages', 0, 1e9); get('perPage', 0, 1); get('ads', 0, 1e7);
    COSTS.forEach(function (k) { get(k, 0, 1e7); });
    if (errors.length) return { valid: false, errors: errors };
    var formats = [], fmt = 0, units = 0, negative = [];
    FORMATS.forEach(function (f) {
      var k = f[0], fixed = v[k + 'Fixed'] !== null, print = f[2] ? v[k + 'Print'] : 0;
      var per = fixed ? v[k + 'Fixed'] : v[k + 'Price'] * v[k + 'Pct'] / 100 - print, u = v[k + 'Units'], tot = c(u * per);
      if (per < 0) negative.push(f[1]);
      fmt = c(fmt + tot); units += u;
      formats.push({ key: k, label: f[1], fixed: fixed, perCopy: Math.round(per * 1000 + (per >= 0 ? 1e-7 : -1e-7)) / 1000, print: print, units: u, royalties: tot });
    });
    var pageR = c(v.pages * v.perPage), total = c(fmt + pageR), net = c(total - v.ads), prod = 0;
    COSTS.forEach(function (k) { prod = c(prod + v[k]); });
    formats.forEach(function (f) { f.share = total > 0 ? r1(f.royalties / total * 100) : null; });
    var top = null; formats.forEach(function (f) { if (f.royalties > 0 && (!top || f.royalties > top.royalties)) top = f; });
    return { valid: true, errors: [], formats: formats, units: units, formatRoyalties: fmt, pages: v.pages, perPage: v.perPage, pageRoyalties: pageR,
      pageShare: total > 0 ? r1(pageR / total * 100) : null, royalties: total, ads: c(v.ads), net: net, loss: net < 0,
      roi: v.ads > 0 ? r1((total - v.ads) / v.ads * 100) : null, roas: v.ads > 0 ? c(total / v.ads) : null,
      perUnit: units > 0 ? c(fmt / units) : null, production: prod,
      costs: { editing: c(v.editing), cover: c(v.cover), narration: c(v.narration), other: c(v.other) },
      breakEven: prod === 0 ? 0 : net > 0 ? r1(prod / net) : null, breakEvenMonth: prod === 0 ? 0 : net > 0 ? Math.ceil(prod / net - 1e-9) : null,
      top: top ? top.label : null, negative: negative,
      year: { royalties: c(total * 12), ads: c(v.ads * 12), net: c(net * 12), afterProduction: c(net * 12 - prod) } };
  }
  var api = { DEFAULTS: DEFAULTS, FORMATS: FORMATS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RoyaltyCalc = api;
})(this);
