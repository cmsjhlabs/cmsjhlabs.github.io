(function (root) {
  // Creator sponsorship rate and deal value (an estimate; rates vary a lot by niche and audience):
  //   base per deliverable = average views (or listens / opens) per piece / 1,000 x CPM
  //   uplift multiplier = 1 + usage-rights % + exclusivity % (the two uplifts are added, not compounded)
  //   mid fee per deliverable = base x multiplier (rounded to the cent); mid total = per deliverable x deliverables
  //   low / high total = mid total x (1 -/+ spread %), rounded to the cent
  //   agency / manager fee = total x fee % (rounded to the cent); net = total - fee
  //   effective CPM = CPM x multiplier
  // Pipeline: up to 12 deals, each with a stage, a value and a win chance %; weighted value = value x win chance.
  var MAXDEALS = 12, STAGES = ['lead', 'pitched', 'negotiating', 'agreed'];
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function cents(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)); }
  var DEFAULTS = { views: 20000, cpm: 25, deliverables: 3, usagePct: 20, exclPct: 10, feePct: 15, termsDays: 45, spreadPct: 20, deals: [
    { name: 'Skincare brand', stage: 'agreed', value: 2000, win: 90 }, { name: 'Camera gear shop', stage: 'negotiating', value: 1500, win: 60 },
    { name: 'App launch', stage: 'pitched', value: 3000, win: 25 }, { name: 'Online course', stage: 'pitched', value: 1200, win: 30 },
    { name: 'Snack box', stage: 'lead', value: 800, win: 10 }] };
  function calculate(input) {
    input = input || {};
    var errors = [], deals = [];
    var views = num(input.views), cpm = num(input.cpm), n = num(input.deliverables), up = num(input.usagePct), ex = num(input.exclPct), fee = num(input.feePct), days = num(input.termsDays), sp = num(input.spreadPct);
    if (up === null) up = 0; if (ex === null) ex = 0; if (fee === null) fee = 0; if (days === null) days = 0; if (sp === null) sp = 0;
    if (views === null || !(views >= 0 && views <= 1e9)) errors.push('views');
    if (cpm === null || !(cpm >= 0 && cpm <= 1e6)) errors.push('cpm');
    if (!(n >= 1 && n <= 100 && n === Math.floor(n))) errors.push('deliverables');
    if (!(up >= 0 && up <= 500)) errors.push('usagePct');
    if (!(ex >= 0 && ex <= 500)) errors.push('exclPct');
    if (!(fee >= 0 && fee < 100)) errors.push('feePct');
    if (!(days >= 0 && days <= 365 && days === Math.floor(days))) errors.push('termsDays');
    if (!(sp >= 0 && sp <= 100)) errors.push('spreadPct');
    (input.deals || []).slice(0, MAXDEALS).forEach(function (x, i) {
      x = x || {}; var name = blank(x.name) ? '' : String(x.name).trim(), v = num(x.value), w = num(x.win), st = blank(x.stage) ? 'lead' : String(x.stage).trim().toLowerCase();
      if (!name && v === null && w === null) return; // an empty row
      if (v === null) v = 0; if (w === null) w = 0;
      if (!(v >= 0) || !(w >= 0 && w <= 100) || STAGES.indexOf(st) < 0) { errors.push('deal' + (i + 1)); return; }
      deals.push({ row: i + 1, name: name || 'Deal ' + (i + 1), stage: st, value: v, win: w, weighted: cents(v * w / 100) / 100 });
    });
    if (errors.length) return { valid: false, errors: errors.filter(function (e, i, a) { return a.indexOf(e) === i; }) };
    var mult = 1 + up / 100 + ex / 100, per = cents(views / 1000 * cpm * mult), midC = per * n;
    function band(totalC) { var f = Math.round(totalC * fee / 100 + 1e-7); return { total: totalC / 100, perDeliverable: Math.round(totalC / n) / 100, fee: f / 100, net: (totalC - f) / 100, netPerDeliverable: Math.round((totalC - f) / n) / 100 }; }
    var lowC = Math.round(midC * (1 - sp / 100) + 1e-7), highC = Math.round(midC * (1 + sp / 100) + 1e-7);
    var by = {}, pipe = { value: 0, weighted: 0 };
    STAGES.forEach(function (s) { by[s] = { count: 0, value: 0, weighted: 0 }; });
    deals.forEach(function (d) { var b = by[d.stage]; b.count++; b.value += cents(d.value); b.weighted += cents(d.weighted); pipe.value += cents(d.value); pipe.weighted += cents(d.weighted); });
    STAGES.forEach(function (s) { by[s].value /= 100; by[s].weighted /= 100; });
    pipe.value /= 100; pipe.weighted /= 100;
    return { valid: true, errors: [], views: views, cpm: cpm, deliverables: n, usagePct: up, exclPct: ex, feePct: fee, termsDays: days, spreadPct: sp,
      base: cents(views / 1000 * cpm) / 100, multiplier: Math.round(mult * 1e6) / 1e6, effectiveCpm: cents(cpm * mult) / 100, totalViews: views * n,
      low: band(lowC), mid: band(midC), high: band(highC), weeks: Math.round(days / 7 * 10) / 10,
      deals: deals, count: deals.length, byStage: by, pipeline: pipe };
  }
  var api = { DEFAULTS: DEFAULTS, MAXDEALS: MAXDEALS, STAGES: STAGES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SponsorCalc = api;
})(this);
