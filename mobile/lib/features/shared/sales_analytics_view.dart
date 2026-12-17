import 'package:material_ui/material_ui.dart';

import '../../core/theme/efoy_theme.dart';
import '../../core/utils/etb_formatter.dart';
import '../../data/models/pos_models.dart';
import 'efoy_widgets.dart';

enum SalesDateRangePreset {
  today,
  yesterday,
  week,
  month,
  custom,
}

class SalesRangeWindow {
  const SalesRangeWindow({
    required this.preset,
    required this.start,
    required this.endExclusive,
    required this.label,
  });

  final SalesDateRangePreset preset;
  final DateTime start;
  final DateTime endExclusive;
  final String label;

  static const _months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  static const _monthsFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  static const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  static String formatDayLong(DateTime dt) {
    final local = dt.toLocal();
    final wd = _days[(local.weekday - 1).clamp(0, 6)];
    final mo = _months[(local.month - 1).clamp(0, 11)];
    return '$wd, ${local.day} $mo ${local.year}';
  }

  static String formatHhMm(DateTime dt) {
    final local = dt.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }

  static SalesRangeWindow compute(
    SalesDateRangePreset preset, {
    DateTime? customFrom,
    DateTime? customTo,
    DateTime? referenceNow,
  }) {
    final now = referenceNow ?? DateTime.now();
    final todayStart = DateTime(now.year, now.month, now.day);
    final tomorrowStart = todayStart.add(const Duration(days: 1));

    switch (preset) {
      case SalesDateRangePreset.today:
        return SalesRangeWindow(
          preset: preset,
          start: todayStart,
          endExclusive: tomorrowStart,
          label: formatDayLong(todayStart),
        );
      case SalesDateRangePreset.yesterday:
        final yStart = todayStart.subtract(const Duration(days: 1));
        return SalesRangeWindow(
          preset: preset,
          start: yStart,
          endExclusive: todayStart,
          label: formatDayLong(yStart),
        );
      case SalesDateRangePreset.week:
        final wStart = todayStart.subtract(const Duration(days: 6));
        final endIncl = tomorrowStart.subtract(const Duration(seconds: 1));
        return SalesRangeWindow(
          preset: preset,
          start: wStart,
          endExclusive: tomorrowStart,
          label:
              '${wStart.day} ${_months[wStart.month - 1]} – ${endIncl.day} ${_months[endIncl.month - 1]} ${endIncl.year}',
        );
      case SalesDateRangePreset.month:
        final mStart = DateTime(now.year, now.month, 1);
        return SalesRangeWindow(
          preset: preset,
          start: mStart,
          endExclusive: tomorrowStart,
          label: '${_monthsFull[now.month - 1]} ${now.year}',
        );
      case SalesDateRangePreset.custom:
        final f = customFrom ?? todayStart;
        final t = customTo ?? todayStart;
        final normStart = DateTime(f.year, f.month, f.day);
        final normEnd = DateTime(t.year, t.month, t.day).add(const Duration(days: 1));
        return SalesRangeWindow(
          preset: preset,
          start: normStart,
          endExclusive: normEnd,
          label: '${formatDayLong(normStart)} – ${formatDayLong(t)}',
        );
    }
  }

  bool contains(DateTime dt) {
    final local = dt.toLocal();
    return !local.isBefore(start) && local.isBefore(endExclusive);
  }
}

class SalesMetricsSummary {
  const SalesMetricsSummary({
    required this.salesSantim,
    required this.paidCount,
    required this.avgSantim,
    required this.tipsSantim,
    required this.cashSantim,
    required this.digitalSantim,
    required this.itemsSold,
    required this.daysWithSales,
    required this.firstSaleAt,
    required this.lastSaleAt,
    required this.busiestHour,
    required this.hourlyTotalsSantim,
    required this.topItems,
    required this.byMethodSantim,
    required this.pendingCount,
    required this.cancelledCount,
  });

  final BigInt salesSantim;
  final int paidCount;
  final BigInt avgSantim;
  final BigInt tipsSantim;
  final BigInt cashSantim;
  final BigInt digitalSantim;
  final int itemsSold;
  final int daysWithSales;
  final DateTime? firstSaleAt;
  final DateTime? lastSaleAt;
  final int? busiestHour;
  final List<BigInt> hourlyTotalsSantim;
  final List<MapEntry<String, int>> topItems;
  final List<MapEntry<String, BigInt>> byMethodSantim;
  final int pendingCount;
  final int cancelledCount;

  static SalesMetricsSummary compute(List<OrderModel> orders) {
    BigInt sales = BigInt.zero;
    BigInt tips = BigInt.zero;
    BigInt cash = BigInt.zero;
    BigInt digital = BigInt.zero;
    int paidCount = 0;
    int pendingCount = 0;
    int cancelledCount = 0;
    int itemsSold = 0;
    DateTime? firstAt;
    DateTime? lastAt;

    final daysSet = <String>{};
    final hours = List<BigInt>.filled(24, BigInt.zero);
    final topCounts = <String, int>{};
    final methodTotals = <String, BigInt>{};

    for (final o in orders) {
      if (o.status == 'AWAITING_PAYMENT' || o.status == 'PENDING' || o.status == 'DRAFT') {
        pendingCount++;
      } else if (o.status == 'CANCELLED' || o.status == 'EXPIRED' || o.status == 'FAILED') {
        cancelledCount++;
      } else if (o.status == 'PAID') {
        paidCount++;
        sales += o.baseAmountSantim;
        tips += o.tipAmountSantim;
        final methodKey = (o.settledProviderCode ?? 'CASH').toUpperCase();
        if (methodKey == 'CASH') {
          cash += o.baseAmountSantim;
        } else {
          digital += o.baseAmountSantim;
        }
        methodTotals[methodKey] =
            (methodTotals[methodKey] ?? BigInt.zero) + o.baseAmountSantim;

        for (final item in o.items) {
          itemsSold += item.quantity;
          topCounts[item.itemName] = (topCounts[item.itemName] ?? 0) + item.quantity;
        }

        final local = (o.paidAt ?? o.createdAt).toLocal();
        daysSet.add('${local.year}-${local.month}-${local.day}');
        hours[local.hour] = hours[local.hour] + o.baseAmountSantim;
        if (firstAt == null || local.isBefore(firstAt)) firstAt = local;
        if (lastAt == null || local.isAfter(lastAt)) lastAt = local;
      }
    }

    final avg = paidCount > 0 ? sales ~/ BigInt.from(paidCount) : BigInt.zero;
    BigInt maxHr = BigInt.zero;
    int? busiest;
    for (int h = 0; h < 24; h++) {
      if (hours[h] > maxHr) {
        maxHr = hours[h];
        busiest = h;
      }
    }

    final sortedTop = topCounts.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    final sortedMethods = methodTotals.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));

    return SalesMetricsSummary(
      salesSantim: sales,
      paidCount: paidCount,
      avgSantim: avg,
      tipsSantim: tips,
      cashSantim: cash,
      digitalSantim: digital,
      itemsSold: itemsSold,
      daysWithSales: daysSet.length,
      firstSaleAt: firstAt,
      lastSaleAt: lastAt,
      busiestHour: busiest,
      hourlyTotalsSantim: hours,
      topItems: sortedTop.take(5).toList(),
      byMethodSantim: sortedMethods,
      pendingCount: pendingCount,
      cancelledCount: cancelledCount,
    );
  }
}

class SalesMetricsSection extends StatefulWidget {
  const SalesMetricsSection({
    super.key,
    required this.orders,
  });

  final List<OrderModel> orders;

  @override
  State<SalesMetricsSection> createState() => _SalesMetricsSectionState();
}

class _SalesMetricsSectionState extends State<SalesMetricsSection> {
  int? _selectedHour;

  @override
  Widget build(BuildContext context) {
    final m = SalesMetricsSummary.compute(widget.orders);
    final textCol = EfoyColors.textPrimaryOf(context);
    final muted = EfoyColors.textSecondaryOf(context);
    final brandCol = EfoyColors.brandOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);
    final lineCol = EfoyColors.borderOf(context);

    final kpis = [
      (
        icon: Icons.trending_up_rounded,
        bg: EfoyColors.violetSoft,
        fg: EfoyColors.violet,
        label: 'Sales',
        val: EtbFormatter.formatEtb(m.salesSantim),
        highlight: true,
      ),
      (
        icon: Icons.receipt_long_outlined,
        bg: EfoyColors.emeraldSoft,
        fg: EfoyColors.emerald,
        label: 'Paid sales',
        val: '${m.paidCount}',
        highlight: false,
      ),
      (
        icon: Icons.functions_rounded,
        bg: EfoyColors.infoSoft,
        fg: EfoyColors.info,
        label: 'Average sale',
        val: EtbFormatter.formatEtb(m.avgSantim),
        highlight: false,
      ),
      (
        icon: Icons.volunteer_activism_outlined,
        bg: EfoyColors.warningSoft,
        fg: EfoyColors.warning,
        label: 'Tips',
        val: EtbFormatter.formatEtb(m.tipsSantim),
        highlight: false,
      ),
      (
        icon: Icons.payments_outlined,
        bg: lineCol,
        fg: muted,
        label: 'Cash',
        val: EtbFormatter.formatEtb(m.cashSantim),
        highlight: false,
      ),
      (
        icon: Icons.smartphone_rounded,
        bg: brandSoft,
        fg: brandCol,
        label: 'Digital',
        val: EtbFormatter.formatEtb(m.digitalSantim),
        highlight: false,
      ),
      (
        icon: Icons.shopping_bag_outlined,
        bg: EfoyColors.pinkSoft,
        fg: EfoyColors.pink,
        label: 'Items sold',
        val: '${m.itemsSold}',
        highlight: false,
      ),
      (
        icon: Icons.calendar_today_outlined,
        bg: EfoyColors.warningSoft,
        fg: EfoyColors.warning,
        label: 'Days with sales',
        val: '${m.daysWithSales}',
        highlight: false,
      ),
    ];

    final maxHourly = m.hourlyTotalsSantim.fold<BigInt>(
      BigInt.one,
      (prev, e) => e > prev ? e : prev,
    );
    final topMax = m.topItems.isNotEmpty ? m.topItems.first.value : 1;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GridView.builder(
          itemCount: kpis.length,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 2.15,
          ),
          itemBuilder: (context, idx) {
            final k = kpis[idx];
            return Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                child: Row(
                  children: [
                    Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: k.bg,
                        borderRadius: BorderRadius.circular(9),
                      ),
                      child: Icon(k.icon, size: 17, color: k.fg),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            k.label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 11, color: muted),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            k.val,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                              color: k.highlight ? EfoyColors.violet : textCol,
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    children: [
                      const Icon(Icons.wb_sunny_outlined, size: 20, color: EfoyColors.emerald),
                      const SizedBox(height: 3),
                      Text('First sale', style: TextStyle(fontSize: 11, color: muted)),
                      Text(
                        m.firstSaleAt == null ? '—' : SalesRangeWindow.formatHhMm(m.firstSaleAt!),
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: textCol),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: Column(
                    children: [
                      const Icon(Icons.nightlight_outlined, size: 20, color: EfoyColors.emerald),
                      const SizedBox(height: 3),
                      Text('Last sale', style: TextStyle(fontSize: 11, color: muted)),
                      Text(
                        m.lastSaleAt == null ? '—' : SalesRangeWindow.formatHhMm(m.lastSaleAt!),
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: textCol),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: Column(
                    children: [
                      const Icon(Icons.local_fire_department_outlined, size: 20, color: EfoyColors.emerald),
                      const SizedBox(height: 3),
                      Text('Busiest hour', style: TextStyle(fontSize: 11, color: muted)),
                      Text(
                        m.busiestHour == null
                            ? '—'
                            : '${m.busiestHour!.toString().padLeft(2, '0')}:00–${((m.busiestHour! + 1) % 24).toString().padLeft(2, '0')}:00',
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, color: textCol),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Sales by hour',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: textCol),
                ),
                const SizedBox(height: 2),
                Text(
                  'Tap a bar to see the amount for that hour',
                  style: TextStyle(fontSize: 12, color: muted),
                ),
                if (m.salesSantim == BigInt.zero) ...[
                  const SizedBox(height: 12),
                  Text('No sales in this period', style: TextStyle(fontSize: 13, color: muted)),
                ] else ...[
                  const SizedBox(height: 14),
                  Container(
                    height: 112,
                    decoration: BoxDecoration(
                      border: Border(bottom: BorderSide(color: lineCol)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: List.generate(24, (h) {
                        final v = m.hourlyTotalsSantim[h];
                        final frac = v == BigInt.zero
                            ? 0.03
                            : (v.toDouble() / maxHourly.toDouble()).clamp(0.06, 1.0);
                        final isSel = _selectedHour == h;
                        return Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() {
                              _selectedHour = _selectedHour == h ? null : h;
                            }),
                            child: Container(
                              margin: const EdgeInsets.symmetric(horizontal: 1.2),
                              height: 110 * frac,
                              decoration: BoxDecoration(
                                color: isSel
                                    ? EfoyColors.navyLight
                                    : v > BigInt.zero
                                        ? brandCol
                                        : brandSoft,
                                borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                border: isSel ? Border.all(color: EfoyColors.gold, width: 1.5) : null,
                              ),
                            ),
                          ),
                        );
                      }),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: ['00', '06', '12', '18', '23']
                        .map((lbl) => Text(lbl, style: TextStyle(fontSize: 10, color: muted)))
                        .toList(),
                  ),
                  if (_selectedHour != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      '${_selectedHour!.toString().padLeft(2, '0')}:00–${((_selectedHour! + 1) % 24).toString().padLeft(2, '0')}:00 · ${EtbFormatter.formatEtb(m.hourlyTotalsSantim[_selectedHour!])}',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                        color: brandCol,
                      ),
                    ),
                  ],
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Top items',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: textCol),
                ),
                if (m.topItems.isEmpty) ...[
                  const SizedBox(height: 10),
                  Text('No sales in this period', style: TextStyle(fontSize: 13, color: muted)),
                ] else
                  ...m.topItems.map(
                    (entry) => Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  entry.key,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(color: textCol),
                                ),
                              ),
                              Text(
                                '${entry.value}',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: textCol,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 5),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(9),
                            child: LinearProgressIndicator(
                              value: topMax > 0 ? entry.value / topMax : 0,
                              minHeight: 6,
                              backgroundColor: lineCol,
                              color: brandCol,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'By payment method',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: textCol),
                ),
                if (m.byMethodSantim.isEmpty) ...[
                  const SizedBox(height: 10),
                  Text('No sales in this period', style: TextStyle(fontSize: 13, color: muted)),
                ] else
                  ...m.byMethodSantim.map(
                    (entry) => Container(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      decoration: BoxDecoration(
                        border: Border(top: BorderSide(color: lineCol)),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(entry.key, style: TextStyle(color: textCol)),
                          Text(
                            EtbFormatter.formatEtb(entry.value),
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              color: textCol,
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Order outcomes',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: textCol),
                ),
                const SizedBox(height: 2),
                Text(
                  'All tickets started in this period',
                  style: TextStyle(fontSize: 12, color: muted),
                ),
                if (m.paidCount == 0 && m.pendingCount == 0 && m.cancelledCount == 0) ...[
                  const SizedBox(height: 14),
                  Text('No sales in this period', style: TextStyle(fontSize: 13, color: muted)),
                ] else ...[
                  const SizedBox(height: 10),
                  _OutcomeLine(label: 'Paid', value: '${m.paidCount}', color: EfoyColors.emerald),
                  Divider(height: 14, color: lineCol),
                  _OutcomeLine(label: 'Pending', value: '${m.pendingCount}', color: textCol),
                  Divider(height: 14, color: lineCol),
                  _OutcomeLine(label: 'Cancelled', value: '${m.cancelledCount}', color: EfoyColors.danger),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 18),
        Text(
          'Sales',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: textCol),
        ),
        const SizedBox(height: 2),
        Text(
          'Tap a sale to see what was sold',
          style: TextStyle(fontSize: 12, color: muted),
        ),
        const SizedBox(height: 10),
        Builder(
          builder: (context) {
            final paidSales = widget.orders
                .where((o) => o.status == 'PAID')
                .toList()
              ..sort(
                (a, b) => (b.paidAt ?? b.createdAt).compareTo(a.paidAt ?? a.createdAt),
              );
            if (paidSales.isEmpty) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(
                  'No sales in this period',
                  style: TextStyle(fontSize: 13, color: muted),
                ),
              );
            }
            return Column(
              children: paidSales.map((order) {
                final soldAt = SalesRangeWindow.formatHhMm(
                  order.paidAt ?? order.createdAt,
                );
                final method = (order.settledProviderCode ?? 'CASH').toUpperCase();
                final itemSummary = order.items.isEmpty
                    ? 'Sale item'
                    : order.items.map((i) => '${i.quantity}x ${i.itemName}').join(', ');
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => _showSaleItemsSheet(context, order),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 12,
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${order.referenceCode} · $method · $soldAt',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: textCol,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    itemSummary,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontSize: 12, color: muted),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 10),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  EtbFormatter.formatEtb(order.baseAmountSantim),
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: EfoyColors.emerald,
                                    fontFeatures: [FontFeature.tabularFigures()],
                                  ),
                                ),
                                Icon(
                                  Icons.chevron_right_rounded,
                                  size: 16,
                                  color: muted,
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            );
          },
        ),
      ],
    );
  }

  void _showSaleItemsSheet(BuildContext context, OrderModel order) {
    final textCol = EfoyColors.textPrimaryOf(context);
    final muted = EfoyColors.textSecondaryOf(context);
    final method = (order.settledProviderCode ?? 'CASH').toUpperCase();
    final soldAt = SalesRangeWindow.formatHhMm(order.paidAt ?? order.createdAt);

    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                order.referenceCode,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: textCol,
                ),
              ),
              Text(
                '$method · $soldAt',
                style: TextStyle(fontSize: 12.5, color: muted),
              ),
              const SizedBox(height: 14),
              if (order.items.isEmpty)
                Text('No item breakdown recorded', style: TextStyle(color: muted))
              else
                ...order.items.map(
                  (item) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            '${item.quantity} × ${item.itemName}',
                            style: TextStyle(
                              fontWeight: FontWeight.w600,
                              color: textCol,
                            ),
                          ),
                        ),
                        Text(
                          EtbFormatter.formatEtb(item.lineTotalSantim),
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: textCol,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              const Divider(height: 22),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Sale total', style: TextStyle(color: muted)),
                  Text(
                    EtbFormatter.formatEtb(order.baseAmountSantim),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      color: EfoyColors.emerald,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
              if (order.tipAmountSantim > BigInt.zero) ...[
                const SizedBox(height: 4),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Cashier tip', style: TextStyle(color: muted)),
                    Text(
                      EtbFormatter.formatEtb(order.tipAmountSantim),
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: textCol,
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _OutcomeLine extends StatelessWidget {
  const _OutcomeLine({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: TextStyle(color: EfoyColors.textPrimaryOf(context))),
        Text(
          value,
          style: TextStyle(
            fontWeight: FontWeight.w800,
            color: color,
            fontFeatures: const [FontFeature.tabularFigures()],
          ),
        ),
      ],
    );
  }
}

/// Full per-employee or self ("My sales") drilldown report with range pills and hourly bar metrics.
class EmployeeSalesReportScreen extends StatefulWidget {
  const EmployeeSalesReportScreen({
    super.key,
    required this.fullName,
    required this.roleLabel,
    required this.phone,
    required this.isActive,
    required this.orders,
    this.titleOverride,
  });

  final String fullName;
  final String roleLabel;
  final String phone;
  final bool isActive;
  final List<OrderModel> orders;
  final String? titleOverride;

  @override
  State<EmployeeSalesReportScreen> createState() =>
      _EmployeeSalesReportScreenState();
}

class _EmployeeSalesReportScreenState extends State<EmployeeSalesReportScreen> {
  SalesDateRangePreset _preset = SalesDateRangePreset.today;
  DateTime? _customFrom;
  DateTime? _customTo;

  Future<void> _pickDates() async {
    final now = DateTime.now();
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(now.year - 2),
      lastDate: now.add(const Duration(days: 1)),
      initialDateRange: _customFrom != null && _customTo != null
          ? DateTimeRange(start: _customFrom!, end: _customTo!)
          : DateTimeRange(
              start: now.subtract(const Duration(days: 6)),
              end: now,
            ),
    );
    if (picked != null) {
      setState(() {
        _customFrom = picked.start;
        _customTo = picked.end;
        _preset = SalesDateRangePreset.custom;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final win = SalesRangeWindow.compute(
      _preset,
      customFrom: _customFrom,
      customTo: _customTo,
    );
    final filtered = widget.orders.where((o) => win.contains(o.createdAt)).toList();
    final textCol = EfoyColors.textPrimaryOf(context);
    final muted = EfoyColors.textSecondaryOf(context);
    final brandCol = EfoyColors.brandOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);

    return Scaffold(
      appBar: AppBar(title: Text(widget.titleOverride ?? widget.fullName)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor: brandSoft,
                    child: Text(
                      widget.fullName.isNotEmpty
                          ? widget.fullName[0].toUpperCase()
                          : 'U',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: brandCol,
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.fullName,
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                            color: textCol,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${widget.roleLabel}${widget.phone.isNotEmpty ? ' · ${widget.phone}' : ''}',
                          style: TextStyle(fontSize: 12.5, color: muted),
                        ),
                      ],
                    ),
                  ),
                  OrderStatusPill(status: widget.isActive ? 'ACTIVE' : 'INACTIVE'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final item in const [
                  (SalesDateRangePreset.today, 'Today'),
                  (SalesDateRangePreset.yesterday, 'Yesterday'),
                  (SalesDateRangePreset.week, 'This Week'),
                  (SalesDateRangePreset.month, 'This Month'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(item.$2),
                      selected: _preset == item.$1,
                      onSelected: (_) => setState(() => _preset = item.$1),
                    ),
                  ),
                ActionChip(
                  avatar: const Icon(Icons.calendar_today_outlined, size: 15),
                  label: const Text('Pick dates'),
                  backgroundColor: _preset == SalesDateRangePreset.custom
                      ? brandSoft
                      : null,
                  onPressed: _pickDates,
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Text(
            win.label,
            style: TextStyle(fontWeight: FontWeight.w600, color: muted),
          ),
          const SizedBox(height: 12),
          SalesMetricsSection(orders: filtered),
        ],
      ),
    );
  }
}
