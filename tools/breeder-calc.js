(function (root) {
  // Dog litter cost and puppy price for one litter:
  //   puppies raised = whole puppies: floor(puppies born x expected survival %);  puppies for sale = raised - puppies you keep
  //   litter costs = stud fee + health tests + food and whelping supplies + advertising + other costs (once per litter)
  //   per-puppy costs = puppies raised x (vet checks and vaccinations + microchip and registration)  (kept puppies need them too)
  //   total cost = litter costs + per-puppy costs;  cost per puppy raised = total / raised;  cost per puppy sold = total / for sale
  //   revenue = puppies for sale x price per puppy;  profit = revenue - total cost;  profit per puppy sold = profit / for sale
  //   break-even price per puppy = total cost / puppies for sale;  puppies to sell to cover costs = ceil(total cost / price)
  //   deposit per puppy = price x deposit %;  deposits to collect = deposit per puppy x for sale;  balances = revenue - deposits
  // Money is rounded to the cent at each step.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  var DEFAULTS = { studFee: 1500, healthTests: 400, vetPerPuppy: 120, chipPerPuppy: 45, supplies: 600, advertising: 150, other: 250,
    born: 7, survival: 90, kept: 1, price: 2000, depositPct: 25 };
  // [min, max, value used when blank]
  var RULES = { studFee: [0, 1e6, 0], healthTests: [0, 1e6, 0], vetPerPuppy: [0, 1e5, 0], chipPerPuppy: [0, 1e5, 0], supplies: [0, 1e6, 0],
    advertising: [0, 1e6, 0], other: [0, 1e6, 0], survival: [0, 100, 100], depositPct: [0, 100, 0] };
  var LITTER = [['studFee', 'Stud fee'], ['healthTests', 'Health tests'], ['supplies', 'Food and whelping supplies'], ['advertising', 'Advertising'], ['other', 'Other costs']];
  var PUPPY = [['vetPerPuppy', 'Vet checks and vaccinations'], ['chipPerPuppy', 'Microchip and registration']];
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var born = num(input.born); if (born === null || !(born >= 1 && born <= 30 && born === Math.floor(born))) errors.push('born');
    Object.keys(RULES).forEach(function (k) { var x = num(input[k]), r = RULES[k]; if (x === null) x = r[2]; if (!(x >= r[0] && x <= r[1])) errors.push(k); else v[k] = x; });
    var kept = num(input.kept); if (kept === null) kept = 0; if (!(kept >= 0 && kept <= 30 && kept === Math.floor(kept))) errors.push('kept');
    var price = num(input.price); if (price === null || !(price >= 0 && price <= 1e6)) errors.push('price');
    if (errors.length) return { valid: false, errors: errors };
    var raised = Math.floor(born * v.survival / 100 + 1e-9);
    if (kept > raised) return { valid: false, errors: ['keptTooMany'] };
    var forSale = raised - kept;
    var litterLines = LITTER.map(function (x) { return { key: x[0], name: x[1], perPuppy: null, total: c(v[x[0]]) }; });
    var puppyLines = PUPPY.map(function (x) { return { key: x[0], name: x[1], perPuppy: c(v[x[0]]), total: c(raised * v[x[0]]) }; });
    var litterCosts = c(litterLines.reduce(function (t, l) { return t + l.total; }, 0)), puppyCosts = c(puppyLines.reduce(function (t, l) { return t + l.total; }, 0));
    var total = c(litterCosts + puppyCosts), p = c(price), revenue = c(forSale * p), profit = c(revenue - total), deposit = c(p * v.depositPct / 100);
    var deposits = c(deposit * forSale);
    return { valid: true, errors: [], born: born, survival: v.survival, raised: raised, lost: born - raised, kept: kept, forSale: forSale, price: p,
      costLines: litterLines.concat(puppyLines), litterCosts: litterCosts, puppyCosts: puppyCosts, perPuppyCost: c(v.vetPerPuppy + v.chipPerPuppy), total: total,
      costPerRaised: raised > 0 ? c(total / raised) : null, costPerSold: forSale > 0 ? c(total / forSale) : null,
      revenue: revenue, profit: profit, isLoss: profit < 0, profitPerPuppy: forSale > 0 ? c(profit / forSale) : null,
      margin: revenue > 0 ? r1(profit / revenue * 100) : null, breakEven: forSale > 0 ? c(total / forSale) : null,
      puppiesToCover: p > 0 ? Math.ceil(total / p - 1e-9) : null, depositPct: v.depositPct, deposit: deposit, deposits: deposits, balances: c(revenue - deposits) };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BreederCalc = api;
})(this);
