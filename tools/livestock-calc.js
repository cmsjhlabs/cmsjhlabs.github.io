(function (root) {
  // Livestock cost per head and break-even sale price (one group bought, held and sold):
  //   purchase = head x purchase price;  feed = head x feed per head per month x months;  vet = head x vet/drench per head
  //   shared = shared costs per month x months (fencing, water, fuel, agistment for the whole group);  total = purchase + feed + vet + shared
  //   (every head bought carries the full feed and vet cost: a simple, cautious estimate when some die part-way through)
  //   cost per head = total / head;  surviving head = head x (1 - mortality %);  cost per surviving head = total / surviving head
  //   break-even per head = cost per surviving head;  break-even per kg = break-even per head / sale weight kg (to 3 decimals)
  //   sale per head = sale weight x price per kg;  sales = surviving head x sale per head;  profit = sales - total
  //   profit per head sold = profit / surviving head;  margin = profit / sales;  cost per head per month = total / head / months
  var DEFAULTS = { head: 20, purchase: 800, months: 8, feed: 35, vet: 25, shared: 150, mortality: 5, weight: 480, pricePerKg: 3.2 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,%\s]/g, '')); return isFinite(n) ? n : NaN; }
  function c(x) { return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; }
  function c3(x) { return Math.round(x * 1000 + (x >= 0 ? 1e-7 : -1e-7)) / 1000; }
  function r1(x) { return Math.round(x * 10 + (x >= 0 ? 1e-7 : -1e-7)) / 10; }
  function inR(v, lo, hi) { return v >= lo && v <= hi; }
  function calculate(input) {
    input = input || {}; var errors = [], v = {};
    var head = num(input.head); if (head === null || !inR(head, 1, 1e6)) errors.push('head');
    var LIM = { purchase: 1e7, months: 120, feed: 1e6, vet: 1e6, shared: 1e7, mortality: 99 };
    Object.keys(LIM).forEach(function (k) { var n = num(input[k]); if (n === null) n = 0; if (!inR(n, 0, LIM[k])) errors.push(k); v[k] = n; });
    var weight = num(input.weight); if (weight === null || !inR(weight, 0.1, 1e5)) errors.push('weight');
    var ppk = num(input.pricePerKg); if (ppk !== null && !inR(ppk, 0, 1e5)) errors.push('pricePerKg');
    if (errors.length) return { valid: false, errors: errors };
    var cats = [
      { key: 'purchase', name: 'Purchase', total: head * v.purchase },
      { key: 'feed', name: 'Feed', total: head * v.feed * v.months },
      { key: 'vet', name: 'Vet and drench', total: head * v.vet },
      { key: 'shared', name: 'Shared costs', total: v.shared * v.months }];
    var total = cats.reduce(function (s, x) { return s + x.total; }, 0);
    if (!(total > 0)) return { valid: false, errors: ['costs'] };
    var surv = head * (1 - v.mortality / 100), perSurv = total / surv;
    var lines = cats.map(function (x) { return { key: x.key, name: x.name, total: c(x.total), perHead: c(x.total / head), perSurvivor: c(x.total / surv), share: r1(x.total / total * 100) }; });
    var out = { valid: true, errors: [], lines: lines, head: head, months: v.months, mortality: v.mortality, survivors: Math.round(surv * 100) / 100, lost: Math.round((head - surv) * 100) / 100,
      total: c(total), costPerHead: c(total / head), costPerSurvivor: c(perSurv), perHeadMonth: v.months > 0 ? c(total / head / v.months) : null,
      breakEvenHead: c(perSurv), breakEvenKg: c3(perSurv / weight), weight: weight, pricePerKg: ppk };
    if (ppk !== null) {
      var salePerHead = weight * ppk, sales = surv * salePerHead, profit = sales - total;
      out.sale = { perHead: c(salePerHead), sales: c(sales), profit: c(profit), profitPerHead: c(profit / surv), margin: sales > 0 ? r1(profit / sales * 100) : null,
        headroomKg: c3(ppk - perSurv / weight), headroomPct: r1((ppk - perSurv / weight) / (perSurv / weight) * 100), loss: profit < 0 };
    } else out.sale = null;
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LivestockCalc = api;
})(this);
