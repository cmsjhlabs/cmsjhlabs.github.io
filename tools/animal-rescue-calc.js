(function (root) {
  // Animal rescue cost per animal vs adoption fees (an estimate). Figures are per month.
  //   mix: dogs %, cats %, other animals % = 100 - dogs - cats
  //   vet cost per animal = dogs % x dog vet + cats % x cat vet + other % x other vet (vaccines, desexing, average treatment)
  //   foster cost per animal = days in foster x supply cost per day; cost per animal = vet + foster + transport
  //   costs = animals taken in x cost per animal; adopted = animals taken in x adoption rate %
  //   average adoption fee = dogs % x dog fee + cats % x cat fee + other % x other fee; fee income = adopted x average fee
  //   cost per adopted animal = costs / adopted; gap per adopted animal = cost per adopted animal - average fee
  //   surplus (or deficit) = fee income + donations and grants - costs
  //   average fee to break even = (costs - donations) / adopted (0 if donations cover everything); each type's fee moves by the same share
  //   donations needed to break even = costs - fee income (0 if fees cover everything)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { intake: 20, dogPct: 40, catPct: 50, vetDog: 250, vetCat: 180, vetOther: 60, fosterDays: 30, fosterCostDay: 4, transport: 15,
    adoptionPct: 85, feeDog: 300, feeCat: 150, feeOther: 50, donations: 2000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('intake', function (x) { return x > 0 && x <= 1e5; }, true); get('dogPct', pct); get('catPct', pct);
    get('vetDog', money); get('vetCat', money); get('vetOther', money);
    get('fosterDays', function (x) { return x >= 0 && x <= 730; }); get('fosterCostDay', money); get('transport', money);
    get('adoptionPct', pct, true); get('feeDog', money); get('feeCat', money); get('feeOther', money); get('donations', money);
    if (errors.indexOf('dogPct') < 0 && errors.indexOf('catPct') < 0 && v.dogPct + v.catPct > 100 + 1e-9) errors.push('catPct');
    if (errors.length) return { valid: false, errors: errors };
    var d = v.dogPct / 100, k = v.catPct / 100, o = Math.max(0, 1 - d - k);
    var vetEach = d * v.vetDog + k * v.vetCat + o * v.vetOther, fosterEach = v.fosterDays * v.fosterCostDay;
    var perAnimal = vetEach + fosterEach + v.transport;
    var vet = v.intake * vetEach, foster = v.intake * fosterEach, transport = v.intake * v.transport, costs = vet + foster + transport;
    var adopted = v.intake * v.adoptionPct / 100, avgFee = d * v.feeDog + k * v.feeCat + o * v.feeOther, feeIncome = adopted * avgFee;
    var income = feeIncome + v.donations, surplus = income - costs;
    var perAdopted = adopted > 0 ? costs / adopted : null;
    var feeNeeded = adopted > 0 ? Math.max(0, (costs - v.donations) / adopted) : null;
    var scale = feeNeeded != null && avgFee > 0 ? feeNeeded / avgFee : null;
    return { valid: true, errors: [], inputs: v, otherPct: Math.round(o * 1000) / 10,
      dogs: Math.round(v.intake * d * 100) / 100, cats: Math.round(v.intake * k * 100) / 100, others: Math.round(v.intake * o * 100) / 100,
      vetPerAnimal: c(vetEach), fosterPerAnimal: c(fosterEach), costPerAnimal: c(perAnimal),
      dogCost: c(v.vetDog + fosterEach + v.transport), catCost: c(v.vetCat + fosterEach + v.transport), otherCost: c(v.vetOther + fosterEach + v.transport),
      vet: c(vet), foster: c(foster), transportCost: c(transport), costs: c(costs), fosterDaysTotal: Math.round(v.intake * v.fosterDays * 100) / 100,
      adopted: Math.round(adopted * 100) / 100, avgFee: c(avgFee), feeIncome: c(feeIncome), income: c(income), surplus: c(surplus),
      costPerAdopted: c(perAdopted), gapPerAdopted: perAdopted == null ? null : c(perAdopted - avgFee),
      feeNeeded: c(feeNeeded), breakEvenScale: scale == null ? null : Math.round(scale * 10000 + 1e-7) / 10000,
      dogFeeNeeded: scale == null ? null : c(v.feeDog * scale), catFeeNeeded: scale == null ? null : c(v.feeCat * scale), otherFeeNeeded: scale == null ? null : c(v.feeOther * scale),
      donationsNeeded: c(Math.max(0, costs - feeIncome)), feeCoverPct: costs > 0 ? Math.round(feeIncome / costs * 1000 + 1e-7) / 10 : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AnimalRescueCalc = api;
})(this);
