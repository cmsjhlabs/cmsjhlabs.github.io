(function (root) {
  // School fundraising event profit (an estimate) for a fair, fete, disco or similar event.
  //   spend per head = food + games + raffle + sales spend per attendee; takings = attendees x spend per head (each stall = attendees x its spend)
  //   card takings = takings x card share %; card fees = card takings x card fee %; cash takings = takings - card takings
  //   cash in the tins at the end = cash takings + float (the float is returned, so it is not income or a cost)
  //   costs = stock + raffle prizes bought + hire + card fees; net profit = takings - costs
  //   volunteer hours = volunteers x hours each; profit per volunteer hour = net profit / volunteer hours
  //   break-even attendance = (stock + prizes + hire) / (spend per head x (1 - card share x card fee %)), rounded up
  //   raffle tickets to cover prizes = prizes / ticket price, rounded up
  // Money is rounded to the cent.
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return x == null ? null : Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  var DEFAULTS = { attendees: 400, foodSpend: 4.5, gamesSpend: 2, raffleSpend: 1.5, salesSpend: 2.5, cardPct: 40, cardFeePct: 1.9, float: 200,
    stockCosts: 600, prizeCosts: 300, hireCosts: 450, ticketPrice: 2, volunteers: 25, hoursEach: 4 };
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    function get(k, ok, need) { var x = num(input[k]); if (x === null) { if (need) { errors.push(k); return; } x = 0; } if (!ok(x)) errors.push(k); v[k] = x; }
    var money = function (x) { return x >= 0 && x <= 1e7; }, pct = function (x) { return x >= 0 && x <= 100; };
    get('attendees', function (x) { return x > 0 && x <= 1e6; }, true); get('foodSpend', money); get('gamesSpend', money); get('raffleSpend', money); get('salesSpend', money);
    get('cardPct', pct); get('cardFeePct', function (x) { return x >= 0 && x <= 20; }); get('float', money); get('stockCosts', money); get('prizeCosts', money);
    get('hireCosts', money); get('ticketPrice', money); get('volunteers', function (x) { return x >= 0 && x <= 1e4; }); get('hoursEach', function (x) { return x >= 0 && x <= 48; });
    if (errors.length) return { valid: false, errors: errors };
    var a = v.attendees, perHead = v.foodSpend + v.gamesSpend + v.raffleSpend + v.salesSpend;
    var food = a * v.foodSpend, games = a * v.gamesSpend, raffle = a * v.raffleSpend, sales = a * v.salesSpend, takings = a * perHead;
    var card = takings * v.cardPct / 100, cardFees = card * v.cardFeePct / 100, cash = takings - card;
    var fixed = v.stockCosts + v.prizeCosts + v.hireCosts, costs = fixed + cardFees, profit = takings - costs;
    var hours = v.volunteers * v.hoursEach, netPerHead = perHead * (1 - (v.cardPct / 100) * (v.cardFeePct / 100));
    return { valid: true, errors: [], inputs: v, perHead: c(perHead), food: c(food), games: c(games), raffle: c(raffle), sales: c(sales), takings: c(takings),
      cardTakings: c(card), cardFees: c(cardFees), cashTakings: c(cash), cashInTins: c(cash + v.float), fixedCosts: c(fixed), costs: c(costs), profit: c(profit),
      profitPerAttendee: c(profit / a), marginPct: takings > 0 ? Math.round(profit / takings * 1000 + (profit >= 0 ? 1e-7 : -1e-7)) / 10 : null,
      volunteerHours: hours, profitPerHour: hours > 0 ? c(profit / hours) : null,
      breakEvenAttendance: netPerHead > 0 ? Math.max(0, Math.ceil(fixed / netPerHead - 1e-9)) : null,
      raffleTicketsForPrizes: v.ticketPrice > 0 ? Math.ceil(v.prizeCosts / v.ticketPrice - 1e-9) : null,
      raffleTicketsExpected: v.ticketPrice > 0 ? Math.floor(raffle / v.ticketPrice + 1e-9) : null };
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PtaFundraisingCalc = api;
})(this);
