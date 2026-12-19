(function (root) {
  // Phone and tablet repair price and warranty cost (an estimate).
  //   labour = bench minutes / 60 x technician rate
  //   direct cost = part cost + supplier shipping per part + labour
  //   cost per warranty return = return part cost + return bench minutes / 60 x technician rate
  //   expected warranty cost per repair = warranty return rate % x cost per return
  //   price for target (before warranty) = direct cost / (1 - card fee % - target margin %)
  //   price for target after warranty = (direct cost + expected warranty cost) / (1 - card fee % - target margin %)
  //   repair price = your price, or the price for target after warranty if left blank
  //   card fee = price x card fee %; margin = price - card fee - direct cost; margin after warranty = margin - expected warranty cost
  //   margin per bench hour = margin after warranty / (bench minutes / 60)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  // Typical part cost and bench minutes by repair type (edit the fields to suit your shop and suppliers).
  var REPAIRS = { screen: { name: 'Phone screen replacement', part: 60, minutes: 45 }, battery: { name: 'Phone battery replacement', part: 20, minutes: 25 },
    port: { name: 'Charging port repair', part: 12, minutes: 40 }, backglass: { name: 'Back glass replacement', part: 25, minutes: 60 },
    tablet: { name: 'Tablet screen replacement', part: 80, minutes: 75 }, custom: { name: 'Other repair', part: null, minutes: null } };
  var DEFAULTS = { repairType: 'screen', partCost: 60, shipping: 5, benchMinutes: 45, techRate: 40, cardFeePct: 2, targetMarginPct: 35,
    warrantyPct: 5, returnPartCost: 65, returnMinutes: 30, yourPrice: 150 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e5; }, mins = function (x) { return x > 0 && x <= 6000; }, mins0 = function (x) { return x >= 0 && x <= 6000; },
      pct = function (x) { return x >= 0 && x < 100; }, pct100 = function (x) { return x >= 0 && x <= 100; };
    v.repairType = REPAIRS[input.repairType] ? input.repairType : 'custom';
    get('partCost', money); get('shipping', money); get('benchMinutes', mins, true); get('techRate', money); get('cardFeePct', pct);
    get('targetMarginPct', pct); get('warrantyPct', pct100); get('returnPartCost', money); get('returnMinutes', mins0); get('yourPrice', money);
    if (errors.indexOf('cardFeePct') < 0 && errors.indexOf('targetMarginPct') < 0 && v.cardFeePct + v.targetMarginPct >= 100) errors.push('targetMarginPct');
    if (errors.length) return { valid: false, errors: errors };
    var hours = v.benchMinutes / 60, labour = hours * v.techRate, direct = v.partCost + v.shipping + labour;
    var perReturn = v.returnPartCost + v.returnMinutes / 60 * v.techRate, warranty = v.warrantyPct / 100 * perReturn;
    var keep = 1 - v.cardFeePct / 100 - v.targetMarginPct / 100, targetBefore = direct / keep, targetAfter = (direct + warranty) / keep;
    var usedTarget = !(v.yourPrice > 0), price = usedTarget ? c(targetAfter) : v.yourPrice;
    var fee = price * v.cardFeePct / 100, margin = price - fee - direct, after = margin - warranty;
    return { valid: true, errors: [], inputs: v, repairName: REPAIRS[v.repairType].name, usedTarget: usedTarget, hours: hours, labour: c(labour),
      direct: c(direct), perReturn: c(perReturn), warranty: c(warranty), price: c(price), cardFee: c(fee), margin: c(margin),
      marginPct: c(price > 0 ? margin / price * 100 : 0), marginAfter: c(after), marginAfterPct: c(price > 0 ? after / price * 100 : 0),
      perHour: c(after / hours), priceTargetBefore: c(targetBefore), priceTarget: c(targetAfter), targetGap: c(targetAfter - price),
      meetsTarget: price >= targetAfter - 0.005, isLoss: after < 0 };
  }
  var api = { DEFAULTS: DEFAULTS, REPAIRS: REPAIRS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PhoneRepairCalc = api;
})(this);
