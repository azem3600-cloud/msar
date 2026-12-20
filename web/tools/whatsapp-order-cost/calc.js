// حاسبة تكلفة طلبات واتساب اليدوية — منطق حسابي فقط، بلا ادعاء نتائج
(function (root) {
  function clamp(n, min, max) { n = Number(n); if (!isFinite(n)) n = min; return Math.min(max, Math.max(min, n)); }
  function compute(input) {
    var ordersPerDay = clamp(input.ordersPerDay, 0, 100000);
    var minutesPerOrder = clamp(input.minutesPerOrder, 0, 240);
    var hourlyCost = clamp(input.hourlyCost, 0, 10000); // ريال/ساعة تكلفة الموظف الشاملة
    var errorPct = clamp(input.errorPct, 0, 100); // % طلبات تضيع/تتأخر/تروح فرع غلط
    var avgOrder = clamp(input.avgOrder, 0, 1000000);
    var days = clamp(input.daysPerMonth == null ? 30 : input.daysPerMonth, 1, 31);
    var monthlyOrders = ordersPerDay * days;
    var monthlyHours = monthlyOrders * minutesPerOrder / 60;
    var staffCost = monthlyHours * hourlyCost;
    var lostOrders = monthlyOrders * errorPct / 100;
    var lostRevenue = lostOrders * avgOrder;
    var total = staffCost + lostRevenue;
    var msarMonthly = 79; // باقة واتساب المعلنة، قبل أي رسوم أخرى
    return {
      monthlyOrders: monthlyOrders,
      monthlyHours: monthlyHours,
      staffCost: staffCost,
      lostOrders: lostOrders,
      lostRevenue: lostRevenue,
      total: total,
      msarMonthly: msarMonthly,
      // كم طلبًا ضائعًا واحدًا يغطي اشتراك الشهر؟ (مؤشر لا وعد)
      ordersToCoverMsar: avgOrder > 0 ? msarMonthly / avgOrder : null,
      totalVsMsar: msarMonthly > 0 ? total / msarMonthly : null
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { compute: compute };
  root.MsarCostCalc = { compute: compute };
})(typeof window !== 'undefined' ? window : globalThis);
