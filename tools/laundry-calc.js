(function (root) {
  // Laundromat machine revenue, utility cost per cycle and monthly profit (an estimate from the figures entered).
  //   cycles a month = machines x average cycles per machine per day x open days
  //   revenue = cycles x price per cycle (+ optional wash-and-fold or other income a month)
  //   utility per wash cycle = water per wash x water price + electricity per wash x electricity price
  //   utility per dry cycle = dryer energy (gas or electricity units) per cycle x price per unit
  //   gross margin per cycle = price - utility per cycle;  monthly profit = revenue - utilities - fixed costs
  //   utilisation = cycles per machine per day x cycle minutes / (open hours x 60)
  //   break-even cycles per machine per day: scale today's washer and dryer cycles by
  //     k = (fixed costs - wash-and-fold income) / (cycle margin a month), at today's wash/dry mix
  // Money is rounded to the cent and percentages to 2 decimals.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function p2(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function c4(x) { return Math.round(x * 10000 + 1e-7) / 10000; }
  var FIXED = ['rent', 'staff', 'repairs', 'insurance', 'supplies'];
  var DEFAULTS = { washers: 12, dryers: 10, washPrice: 5, dryPrice: 3, washCycles: 5, dryCycles: 6, openDays: 30, openHours: 14,
    washMinutes: 35, dryMinutes: 45, waterPerWash: 60, waterPrice: 0.005, elecPerWash: 0.5, elecPrice: 0.3, dryEnergy: 2, dryEnergyPrice: 0.15,
    rent: 4000, staff: 3200, repairs: 500, insurance: 250, supplies: 350, washFold: 1200 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var whole = function (x) { return x >= 0 && x <= 10000 && Math.floor(x) === x; }, money = function (x) { return x >= 0 && x <= 1e8; };
    get('washers', whole); get('dryers', whole);
    get('washPrice', money, num(input.washers) > 0); get('dryPrice', money, num(input.dryers) > 0);
    get('washCycles', function (x) { return x >= 0 && x <= 48; }, num(input.washers) > 0); get('dryCycles', function (x) { return x >= 0 && x <= 48; }, num(input.dryers) > 0);
    get('openDays', function (x) { return x >= 1 && x <= 31; }, true);
    get('openHours', function (x) { return x >= 0 && x <= 24; });
    get('washMinutes', function (x) { return x >= 0 && x <= 300; }); get('dryMinutes', function (x) { return x >= 0 && x <= 300; });
    ['waterPerWash', 'waterPrice', 'elecPerWash', 'elecPrice', 'dryEnergy', 'dryEnergyPrice'].forEach(function (k) { get(k, function (x) { return x >= 0 && x <= 1e6; }); });
    FIXED.concat(['washFold']).forEach(function (k) { get(k, money); });
    if (errors.indexOf('washers') < 0 && errors.indexOf('dryers') < 0 && v.washers + v.dryers === 0) errors.push('machines');
    var openMin = (v.openHours || 0) * 60;
    if (openMin > 0 && errors.indexOf('washCycles') < 0 && v.washers > 0 && v.washCycles * v.washMinutes > openMin + 1e-9) errors.push('washTime');
    if (openMin > 0 && errors.indexOf('dryCycles') < 0 && v.dryers > 0 && v.dryCycles * v.dryMinutes > openMin + 1e-9) errors.push('dryTime');
    if (errors.length) return { valid: false, errors: errors };
    function side(n, price, perDay, utility, minutes) {
      var s = { machines: n, price: price, perDay: n > 0 ? perDay : 0, utility: c4(utility) };
      s.cycles = n * s.perDay * v.openDays; s.revenue = c(s.cycles * price); s.utilityCost = c(s.cycles * utility);
      s.utilityRounded = c(utility); s.margin = c(price - utility); s.marginPct = price > 0 ? p2((price - utility) / price * 100) : null;
      s.marginMonth = c(s.cycles * (price - utility)); s.revPerMachineDay = n > 0 ? c(s.perDay * price) : null;
      s.utilisation = n > 0 && openMin > 0 && minutes > 0 ? p2(s.perDay * minutes / openMin * 100) : null;
      s.machineMinutes = n * s.perDay * minutes; return s;
    }
    var W = side(v.washers, v.washPrice, v.washCycles, v.waterPerWash * v.waterPrice + v.elecPerWash * v.elecPrice, v.washMinutes);
    var Dr = side(v.dryers, v.dryPrice, v.dryCycles, v.dryEnergy * v.dryEnergyPrice, v.dryMinutes);
    W.water = c4(v.waterPerWash * v.waterPrice); W.elec = c4(v.elecPerWash * v.elecPrice);
    var machines = v.washers + v.dryers, cycles = W.cycles + Dr.cycles;
    var machineRevenue = c(W.revenue + Dr.revenue), revenue = c(machineRevenue + v.washFold), utilities = c(W.utilityCost + Dr.utilityCost);
    var fixed = c(FIXED.reduce(function (a, k) { return a + v[k]; }, 0)), cycleMargin = c(W.marginMonth + Dr.marginMonth);
    var profit = c(revenue - utilities - fixed);
    var need = fixed - v.washFold, k = need <= 0 ? 0 : (cycleMargin > 0 ? need / cycleMargin : null);
    var cyclesPerMachineDay = cycles / (machines * v.openDays);
    var util = null; if (openMin > 0 && (W.machineMinutes + Dr.machineMinutes) > 0) util = p2((W.machineMinutes + Dr.machineMinutes) / (machines * openMin) * 100);
    var withMinutes = (v.washers > 0 ? v.washMinutes > 0 : true) && (v.dryers > 0 ? v.dryMinutes > 0 : true); if (!withMinutes) util = null;
    return { valid: true, errors: [], inputs: v, washers: W, dryers: Dr, machines: machines, cycles: cycles,
      machineRevenue: machineRevenue, washFold: c(v.washFold), revenue: revenue, revenueYear: c(revenue * 12),
      revPerMachineDay: c(machineRevenue / (machines * v.openDays)), cyclesPerMachineDay: c(cyclesPerMachineDay),
      utilities: utilities, utilityPerCycle: cycles > 0 ? c(utilities / cycles) : null, utilityPct: revenue > 0 ? p2(utilities / revenue * 100) : null,
      marginPerCycle: cycles > 0 ? c(cycleMargin / cycles) : null, cycleMargin: cycleMargin,
      fixed: fixed, fixedPerCycle: cycles > 0 ? c(fixed / cycles) : null, fixedLines: FIXED.map(function (x) { return [x, c(v[x])]; }),
      profit: profit, profitYear: c(profit * 12), profitPct: revenue > 0 ? p2(profit / revenue * 100) : null, isLoss: profit < 0,
      utilisation: util, breakEvenFactor: k,
      breakEven: k === null ? null : c(cyclesPerMachineDay * k),
      breakEvenWash: k === null || !v.washers ? null : c(W.perDay * k), breakEvenDry: k === null || !v.dryers ? null : c(Dr.perDay * k) };
  }
  var api = { DEFAULTS: DEFAULTS, FIXED: FIXED, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LaundryCalc = api;
})(this);
