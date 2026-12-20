// حاسبة عمولة تطبيقات التوصيل مقابل الطلب المباشر — أرقام الزائر فقط، تقدير لا وعد
(function (root) {
  function clamp(n, min, max) { n = Number(n); if (!isFinite(n)) n = min; return Math.min(max, Math.max(min, n)); }
  function compute(input) {
    var ordersPerDay = clamp(input.ordersPerDay, 0, 100000);      // طلبات عبر التطبيقات يوميًا
    var avgOrder = clamp(input.avgOrder, 0, 1000000);              // متوسط قيمة الطلب ريال
    var commissionPct = clamp(input.commissionPct, 0, 100);        // عمولة التطبيق % (يدخلها التاجر من عقده)
    var shiftPct = clamp(input.shiftPct, 0, 100);                  // % طلبات يقدر يحوّلها لطلب مباشر
    var directCostPerOrder = clamp(input.directCostPerOrder, 0, 100000); // كلفة الطلب المباشر: مندوب/تشغيل
    var msarMonthly = clamp(input.msarMonthly == null ? 79 : input.msarMonthly, 0, 100000);
    var days = clamp(input.daysPerMonth == null ? 30 : input.daysPerMonth, 1, 31);

    var monthlyOrders = ordersPerDay * days;
    var monthlySales = monthlyOrders * avgOrder;
    var commissionPerOrder = avgOrder * commissionPct / 100;
    var monthlyCommission = monthlyOrders * commissionPerOrder;

    var shiftedOrders = monthlyOrders * shiftPct / 100;
    var commissionSaved = shiftedOrders * commissionPerOrder;
    var directCost = shiftedOrders * directCostPerOrder;
    var netMonthly = commissionSaved - directCost - msarMonthly;
    var netPerShiftedOrder = commissionPerOrder - directCostPerOrder;
    // كم طلبًا محوّلًا شهريًا يغطي اشتراك مسار؟ null إذا الطلب المباشر أغلى من العمولة
    var breakEvenOrders = netPerShiftedOrder > 0 ? msarMonthly / netPerShiftedOrder : null;

    return {
      monthlyOrders: monthlyOrders,
      monthlySales: monthlySales,
      commissionPerOrder: commissionPerOrder,
      monthlyCommission: monthlyCommission,
      annualCommission: monthlyCommission * 12,
      shiftedOrders: shiftedOrders,
      commissionSaved: commissionSaved,
      directCost: directCost,
      msarMonthly: msarMonthly,
      netMonthly: netMonthly,
      netAnnual: netMonthly * 12,
      netPerShiftedOrder: netPerShiftedOrder,
      breakEvenOrdersPerMonth: breakEvenOrders,
      breakEvenOrdersPerDay: breakEvenOrders == null ? null : breakEvenOrders / days
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { compute: compute };
  root.MsarCommissionCalc = { compute: compute };
})(typeof window !== 'undefined' ? window : globalThis);
