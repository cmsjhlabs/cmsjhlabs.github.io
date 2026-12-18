(function (root) {
  // Landscaping project progress claim and margin (an estimate from the figures entered).
  //   revised contract = contract value + approved variations;  up to 6 stages, each with a value and % complete
  //   earned value = sum of stage value x % complete;  % complete = earned / sum of stage values
  //   over (+) or under (-) claimed = claimed to date - earned
  //   this claim (gross) = earned - claimed (0 if over-claimed);  retention on it = gross x retention %
  //   next claim = earned - claimed - retention;  tax on the claim = next claim x tax %;  retention held to date = earned x retention %
  //   cash position = received - costs to date
  //   forecast cost at completion = costs to date / % complete;  forecast profit = revised contract - forecast cost
  //   original margin = (contract - original estimated cost) / contract;  forecast margin = forecast profit / revised contract
  //   margin fade = forecast margin - original margin (percentage points)
  // Money is rounded to the cent.
  var MAX_STAGES = 6;
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { contract: 120000, variations: 6000, estCost: 90000,
    stages: [{ name: 'Site preparation and demolition', value: 12000, pct: 100 }, { name: 'Drainage and retaining walls', value: 30000, pct: 100 },
      { name: 'Paving and hardscape', value: 36000, pct: 60 }, { name: 'Irrigation', value: 10000, pct: 50 },
      { name: 'Planting and turf', value: 24000, pct: 0 }, { name: 'Lighting and variation works', value: 14000, pct: 25 }],
    claimed: 60000, received: 57000, costs: 58500, retentionPct: 5, taxPct: 10 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e9; };
    get('contract', function (x) { return x > 0 && x <= 1e9; }, true); get('variations', function (x) { return x >= -1e9 && x <= 1e9; });
    get('estCost', money, true);
    var stages = [];
    (input.stages || []).slice(0, MAX_STAGES).forEach(function (s, i) {
      s = s || {}; var nm = String(s.name == null ? '' : s.name).trim(), val = num(s.value), pct = num(s.pct);
      if (val === null && pct === null) { if (nm) errors.push('stage' + (i + 1)); return; }
      if (pct === null) pct = 0;
      if (val === null || !(val > 0 && val <= 1e9) || !(pct >= 0 && pct <= 100)) { errors.push('stage' + (i + 1)); return; }
      stages.push({ name: nm || 'Stage ' + (i + 1), value: val, pct: pct });
    });
    if (!stages.length && !errors.length) errors.push('stages');
    get('claimed', money); get('received', money); get('costs', money);
    get('retentionPct', function (x) { return x >= 0 && x <= 50; }); get('taxPct', function (x) { return x >= 0 && x <= 50; });
    if (!errors.length && v.contract + v.variations <= 0) errors.push('variations');
    if (errors.length) return { valid: false, errors: errors };
    var revised = v.contract + v.variations, total = 0, earned = 0;
    var rows = stages.map(function (s) { var e = s.value * s.pct / 100; total += s.value; earned += e; return { name: s.name, value: s.value, pct: s.pct, earned: c(e), remaining: c(s.value - e) }; });
    var pct = earned / total, over = v.claimed - earned, gross = Math.max(0, earned - v.claimed), ret = gross * v.retentionPct / 100, net = gross - ret, tax = net * v.taxPct / 100;
    var fcost = pct > 0 ? v.costs / pct : null, fprofit = fcost === null ? null : revised - fcost;
    var origProfit = v.contract - v.estCost, origMargin = origProfit / v.contract * 100, fmargin = fprofit === null ? null : fprofit / revised * 100;
    return { valid: true, errors: [], inputs: v, rows: rows, revisedContract: c(revised), stageTotal: c(total), stageGap: c(total - revised),
      earned: c(earned), pctComplete: c(pct * 100), remaining: c(revised - earned), overClaimed: c(over), isOverClaimed: over > 0.005,
      claimGross: c(gross), claimRetention: c(ret), nextClaim: c(net), claimTax: c(tax), nextClaimInclTax: c(net + tax),
      retentionHeld: c(earned * v.retentionPct / 100), cashPosition: c(v.received - v.costs), unpaidClaims: c(v.claimed * (1 - v.retentionPct / 100) - v.received),
      forecastCost: fcost === null ? null : c(fcost), forecastProfit: fprofit === null ? null : c(fprofit), forecastMarginPct: fmargin === null ? null : c(fmargin),
      originalProfit: c(origProfit), originalMarginPct: c(origMargin), marginFade: fmargin === null ? null : c(fmargin - origMargin),
      profitFade: fprofit === null ? null : c(fprofit - origProfit), costToComplete: fcost === null ? null : c(fcost - v.costs) };
  }
  var api = { DEFAULTS: DEFAULTS, MAX_STAGES: MAX_STAGES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LandscapeClaimCalc = api;
})(this);
