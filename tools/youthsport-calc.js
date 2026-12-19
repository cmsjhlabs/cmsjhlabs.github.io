(function (root) {
  // Youth sports club season fees and costs (an estimate). Figures are per season.
  //   paying players = players - hardship waiver places (they pay no fee)
  //   gross fees = paying players x season fee; sibling discount = gross fees x sibling share % x sibling discount %
  //   instalment surcharges = paying players x instalment share % x surcharge per player
  //   income = gross fees - sibling discount + instalment surcharges + sponsorship
  //   fixtures = teams x fixtures per team; ground hire and referee fees = fixtures x the fee per fixture
  //   kit = players x kit cost when kit is included in the fee (otherwise families buy it and it is not a club cost)
  //   insurance and affiliation = players x cost per player
  //   surplus (or deficit) = income - costs; cost per player = costs / players; profit per team = surplus / teams
  //   season fee to break even = (costs - sponsorship - instalment surcharges) / (paying players x (1 - sibling share x sibling discount))
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { players: 120, seasonFee: 150, siblingPct: 20, siblingDiscountPct: 10, hardshipPlaces: 6, instalmentPct: 30, instalmentSurcharge: 12,
    kitCost: 35, kitIncluded: 'yes', teams: 8, fixturesPerTeam: 10, groundHire: 60, refereeFee: 40, sponsorship: 2000, insurancePerPlayer: 18 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, count = function (x) { return x >= 0 && x <= 1e5; };
    get('players', function (x) { return x > 0 && x <= 1e5; }, true); get('seasonFee', money, true); get('siblingPct', pct); get('siblingDiscountPct', pct);
    get('hardshipPlaces', count); get('instalmentPct', pct); get('instalmentSurcharge', money); get('kitCost', money);
    get('teams', function (x) { return x > 0 && x <= 1000; }, true); get('fixturesPerTeam', function (x) { return x >= 0 && x <= 500; });
    get('groundHire', money); get('refereeFee', money); get('sponsorship', money); get('insurancePerPlayer', money);
    v.kitIncluded = String(input.kitIncluded == null ? 'yes' : input.kitIncluded).toLowerCase() === 'no' ? 'no' : 'yes';
    if (errors.indexOf('players') < 0 && errors.indexOf('hardshipPlaces') < 0 && v.hardshipPlaces > v.players) errors.push('hardshipPlaces');
    if (errors.length) return { valid: false, errors: errors };
    var paying = v.players - v.hardshipPlaces, sd = (v.siblingPct / 100) * (v.siblingDiscountPct / 100);
    var gross = paying * v.seasonFee, sibling = gross * sd, surcharges = paying * (v.instalmentPct / 100) * v.instalmentSurcharge;
    var fees = gross - sibling + surcharges, income = fees + v.sponsorship;
    var fixtures = v.teams * v.fixturesPerTeam, ground = fixtures * v.groundHire, referees = fixtures * v.refereeFee;
    var kit = v.kitIncluded === 'yes' ? v.players * v.kitCost : 0, insurance = v.players * v.insurancePerPlayer;
    var costs = ground + referees + kit + insurance, surplus = income - costs;
    var base = paying * (1 - sd), feeNeeded = base > 0 ? Math.max(0, (costs - v.sponsorship - surcharges) / base) : null;
    return { valid: true, errors: [], inputs: v, paying: paying, grossFees: c(gross), siblingDiscount: c(sibling), surcharges: c(surcharges),
      hardshipValue: c(v.hardshipPlaces * v.seasonFee), fees: c(fees), income: c(income), fixtures: fixtures, ground: c(ground), referees: c(referees),
      perFixture: c(v.groundHire + v.refereeFee), kit: c(kit), insurance: c(insurance), costs: c(costs), surplus: c(surplus),
      costPerPlayer: c(costs / v.players), feePerPaying: paying > 0 ? c(fees / paying) : null, profitPerTeam: c(surplus / v.teams),
      playersPerTeam: Math.round(v.players / v.teams * 10) / 10, feeNeeded: feeNeeded == null ? null : c(feeNeeded) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YouthSportCalc = api;
})(this);
