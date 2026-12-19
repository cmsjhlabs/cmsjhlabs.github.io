(function (root) {
  // Choir and community group subs and concert budget (an estimate). Figures are per year.
  //   average sub = full sub x (1 - concession share %) + concession sub x concession share %
  //   sub income = members x average sub x terms per year
  //   rehearsals = rehearsals per term x terms; rehearsal costs = rehearsals x (director + accompanist + venue hire per rehearsal)
  //   concert income = tickets sold x ticket price + raffle and bake sale income
  //   total costs = rehearsal costs + music and licence costs + concert costs
  //   surplus (or deficit) = sub income + concert income - total costs
  //   full sub to break even = ((total costs - concert income) / (members x terms) - concession share x concession sub) / (1 - concession share)
  //   concert break-even tickets = (concert costs - raffle income) / ticket price, rounded up
  //   months of reserve = reserve held / (total costs / 12)
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { members: 40, fullSub: 90, concessionSub: 60, concessionPct: 25, termsPerYear: 3, directorFee: 120, accompanistFee: 70,
    rehearsalsPerTerm: 12, venueHire: 45, musicCosts: 800, ticketsSold: 150, ticketPrice: 12, raffleIncome: 350, concertCosts: 1400, reserve: 3000 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; }, count = function (x) { return x >= 0 && x <= 1e5; };
    get('members', function (x) { return x > 0 && x <= 1e5; }, true); get('fullSub', money, true); get('concessionSub', money); get('concessionPct', pct);
    get('termsPerYear', function (x) { return x > 0 && x <= 12; }, true); get('directorFee', money); get('accompanistFee', money);
    get('rehearsalsPerTerm', function (x) { return x >= 0 && x <= 100; }); get('venueHire', money); get('musicCosts', money);
    get('ticketsSold', count); get('ticketPrice', money); get('raffleIncome', money); get('concertCosts', money); get('reserve', money);
    if (errors.length === 0 && v.concessionSub > v.fullSub) errors.push('concessionSub');
    if (errors.length) return { valid: false, errors: errors };
    var cs = v.concessionPct / 100, avgSub = v.fullSub * (1 - cs) + v.concessionSub * cs, subs = v.members * avgSub * v.termsPerYear;
    var rehearsals = v.rehearsalsPerTerm * v.termsPerYear, perRehearsal = v.directorFee + v.accompanistFee + v.venueHire, rehearsalCosts = rehearsals * perRehearsal;
    var tickets = v.ticketsSold * v.ticketPrice, concertIncome = tickets + v.raffleIncome, concertNet = concertIncome - v.concertCosts;
    var costs = rehearsalCosts + v.musicCosts + v.concertCosts, income = subs + concertIncome, surplus = income - costs;
    var perMemberTerm = (costs - concertIncome) / (v.members * v.termsPerYear);
    var subNeeded = cs < 1 ? Math.max(0, (perMemberTerm - cs * v.concessionSub) / (1 - cs)) : null;
    return { valid: true, errors: [], inputs: v, avgSub: c(avgSub), subs: c(subs), rehearsals: rehearsals, perRehearsal: c(perRehearsal),
      rehearsalCosts: c(rehearsalCosts), ticketIncome: c(tickets), concertIncome: c(concertIncome), concertNet: c(concertNet),
      costs: c(costs), income: c(income), surplus: c(surplus), perMemberTerm: c(perMemberTerm), subNeeded: subNeeded == null ? null : c(subNeeded),
      costPerRehearsalPerMember: c(perRehearsal / v.members),
      concertBreakEvenTickets: v.ticketPrice > 0 ? Math.max(0, Math.ceil((v.concertCosts - v.raffleIncome) / v.ticketPrice - 1e-9)) : null,
      monthsReserve: costs > 0 ? Math.round(v.reserve / (costs / 12) * 100 + 1e-7) / 100 : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChoirCalc = api;
})(this);
