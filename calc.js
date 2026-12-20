/* Let's Budget calculation engine. 2026 US federal rules, simple state estimate. */
(function (root) {
  var BR = {
    single: { std: 16100, b: [[12400, .10], [50400, .12], [105700, .22], [201775, .24], [256225, .32], [640600, .35], [Infinity, .37]] },
    mfj: { std: 32200, b: [[24800, .10], [100800, .12], [211400, .22], [403550, .24], [512450, .32], [768700, .35], [Infinity, .37]] },
    hoh: { std: 24150, b: [[17700, .10], [67450, .12], [105700, .22], [201750, .24], [256200, .32], [640600, .35], [Infinity, .37]] }
  };
  var SS_BASE = 184500;
  var PAY = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 };
  var PER = { week: 52, biweek: 26, month: 12, quarter: 4, year: 1 };

  var TYPE = {
    'Rent or mortgage': 'need', 'Utilities': 'need', 'Internet': 'need', 'Cell phone': 'need',
    'Car insurance': 'need', 'Other insurance': 'need', 'Loan or debt payment': 'need', 'Childcare': 'need',
    'Streaming and subscriptions': 'want', 'Gym or classes': 'want', 'Other fixed bill': 'need',
    'Groceries': 'need', 'Gas and transit': 'need', 'Medical and pharmacy': 'need', 'Pets': 'need',
    'Dining out': 'want', 'Shopping and clothes': 'want', 'Entertainment': 'want', 'Travel': 'want',
    'Gifts and donations': 'want', 'Personal care': 'want', 'Other spending': 'want',
    'Home maintenance and repairs': 'need', 'Car maintenance': 'need', 'Car replacement fund': 'need',
    'Martial arts or sports': 'want', 'Education and tuition': 'need', 'Tolls and E-ZPass': 'need',
    'Laundry': 'need', 'Haircuts': 'need', 'Dates and social': 'want', 'Unplanned and miscellaneous': 'need'
  };

  function num(v) { v = parseFloat(v); return isFinite(v) && v > 0 ? v : 0; }
  function yearly(amt, per) { return num(amt) * (PER[per] || 12); }

  function fedTax(taxable, status) {
    var t = BR[status] || BR.single, tax = 0, prev = 0;
    taxable = Math.max(0, taxable - t.std);
    for (var i = 0; i < t.b.length; i++) {
      var top = t.b[i][0];
      if (taxable > prev) tax += (Math.min(taxable, top) - prev) * t.b[i][1];
      prev = top;
    }
    return tax;
  }

  function compute(inp) {
    var salary = num(inp.salary);
    var ret = salary * num(inp.retPct) / 100;
    var health = num(inp.healthMonthly) * 12;
    var taxable = Math.max(0, salary - ret - health);
    var fed = fedTax(taxable, inp.status);
    var state = taxable * num(inp.stateRate) / 100;
    var fw = Math.max(0, salary - health);
    var thr = inp.status === 'mfj' ? 250000 : 200000;
    var fica = Math.min(fw, SS_BASE) * 0.062 + fw * 0.0145 + Math.max(0, fw - thr) * 0.009;
    var takeHome = salary - fed - state - fica - ret - health;
    var perCheck = takeHome / (PAY[inp.freq] || 26);

    var needs = health, wants = 0, found = 0, items = [];
    function pass(list) {
      (list || []).forEach(function (r) {
        var now = yearly(r.now, r.per);
        var hasCould = r.could !== '' && r.could !== null && r.could !== undefined;
        var could = hasCould ? yearly(r.could, r.per) : now;
        if (TYPE[r.cat] === 'want') wants += now; else needs += now;
        var save = Math.max(0, now - could);
        if (save > 0) { found += save; items.push({ cat: r.cat, save: save }); }
      });
    }
    pass(inp.fixed); pass(inp.variable);
    var set = 0;
    (inp.savings || []).forEach(function (r) { set += yearly(r.now, r.per); });
    var savings = set + ret;
    var base = takeHome + ret + health;
    var left = base - needs - wants - savings;
    items.sort(function (a, b) { return b.save - a.save; });
    var fee = inp.fee == null ? 200 : inp.fee;
    var pct = function (x) { return base > 0 ? x / base * 100 : 0; };
    return {
      salary: salary, fed: fed, state: state, fica: fica, ret: ret, health: health,
      takeHome: takeHome, monthly: takeHome / 12, perCheck: perCheck,
      needs: needs, wants: wants, savings: savings, left: left, base: base,
      shares: { needs: pct(needs), wants: pct(wants), savings: pct(savings) },
      found: found, foundMonthly: found / 12, fee: fee, net: found - fee,
      payback: found > 0 ? fee / (found / 12) : null,
      top: items.slice(0, 3)
    };
  }

  var api = { compute: compute, fedTax: fedTax, TYPE: TYPE, PAY: PAY, PER: PER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LB = api;
})(typeof window !== 'undefined' ? window : this);
