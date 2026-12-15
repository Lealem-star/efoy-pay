import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'payment_pending_screen.dart';
import 'receipt_screen.dart';

/// SCREEN 12 — Transaction History & My Sales Analytics
class TransactionHistoryScreen extends StatefulWidget {
  const TransactionHistoryScreen({super.key});

  @override
  State<TransactionHistoryScreen> createState() =>
      _TransactionHistoryScreenState();
}

class _TransactionHistoryScreenState extends State<TransactionHistoryScreen> {
  final _searchCtrl = TextEditingController();

  String _datePreset = 'ALL'; // TODAY | WEEK | MONTH | ALL
  String? _statusFilter;
  String? _methodFilter;
  List<OrderModel> _orders = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadOrders();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadOrders() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    DateTime? from;
    final now = DateTime.now();
    if (_datePreset == 'TODAY') {
      from = DateTime(now.year, now.month, now.day);
    } else if (_datePreset == 'WEEK') {
      from = now.subtract(const Duration(days: 7));
    } else if (_datePreset == 'MONTH') {
      from = DateTime(now.year, now.month, 1);
    }

    try {
      final app = context.read<AppController>();
      final res = await app.posRepo.listOrders(
        branchId: app.selectedBranch?.id,
        status: _statusFilter,
        settledProviderCode: _methodFilter,
        search: _searchCtrl.text.trim().isEmpty ? null : _searchCtrl.text.trim(),
        from: from,
        limit: 50,
      );
      if (mounted) {
        setState(() => _orders = res.items);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppController>().strings;

    BigInt totalPaidBase = BigInt.zero;
    BigInt totalCash = BigInt.zero;
    BigInt totalDigital = BigInt.zero;
    BigInt totalTips = BigInt.zero;
    int paidCount = 0;

    for (final o in _orders) {
      if (o.status == 'PAID') {
        paidCount++;
        totalPaidBase += o.baseAmountSantim;
        totalTips += o.tipAmountSantim;
        if (o.settledProviderCode == 'CASH') {
          totalCash += o.totalPayableSantim;
        } else {
          totalDigital += o.totalPayableSantim;
        }
      }
    }

    return Scaffold(
      appBar: AppBar(title: Text(s.t('my_sales'))),
      body: RefreshIndicator(
        onRefresh: _loadOrders,
        child: EfoyResponsiveContainer(
          maxWidth: 880,
          child: ListView(
            padding: EdgeInsets.all(EfoyResponsive.horizontalPadding(context)),
            children: [
            // Date filter pills
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final preset in const [
                    ('TODAY', 'Today'),
                    ('WEEK', 'This Week'),
                    ('MONTH', 'This Month'),
                    ('ALL', 'All Time'),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(preset.$2),
                        selected: _datePreset == preset.$1,
                        onSelected: (_) {
                          setState(() => _datePreset = preset.$1);
                          _loadOrders();
                        },
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            // Analytics grid (adaptive across compact phones & tablets)
            LayoutBuilder(
              builder: (context, constraints) {
                final w = constraints.maxWidth;
                final cols = w >= 680 ? 3 : 2;
                final ratio = w < 340 ? 1.55 : w >= 680 ? 2.4 : 1.95;
                return GridView.count(
                  crossAxisCount: cols,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  childAspectRatio: ratio,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  children: [
                    _StatCard(
                      icon: Icons.trending_up,
                      iconColor: EfoyColors.emerald,
                      label: 'Sales',
                      value: EtbFormatter.formatEtb(totalPaidBase),
                    ),
                    _StatCard(
                      icon: Icons.receipt_outlined,
                      iconColor: EfoyColors.navy,
                      label: 'Paid Sales',
                      value: '$paidCount',
                    ),
                    _StatCard(
                      icon: Icons.payments_outlined,
                      iconColor: const Color(0xFF0369A1),
                      label: 'Cash',
                      value: EtbFormatter.formatEtb(totalCash),
                    ),
                    _StatCard(
                      icon: Icons.smartphone_outlined,
                      iconColor: EfoyColors.emerald,
                      label: 'Digital',
                      value: EtbFormatter.formatEtb(totalDigital),
                    ),
                    _StatCard(
                      icon: Icons.volunteer_activism_outlined,
                      iconColor: EfoyColors.goldHover,
                      label: 'Tips',
                      value: EtbFormatter.formatEtb(totalTips),
                    ),
                    _StatCard(
                      icon: Icons.list_alt_outlined,
                      iconColor: EfoyColors.textSecondary,
                      label: 'All Tickets',
                      value: '${_orders.length}',
                    ),
                  ],
                );
              },
            ),
            const SizedBox(height: 16),
            // Search & filters
            TextField(
              controller: _searchCtrl,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _loadOrders(),
              decoration: InputDecoration(
                hintText: s.t('search_ref'),
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.clear),
                  onPressed: () {
                    _searchCtrl.clear();
                    _loadOrders();
                  },
                ),
              ),
            ),
            const SizedBox(height: 10),
            LayoutBuilder(
              builder: (context, constraints) {
                final statusDropdown = DropdownButtonFormField<String?>(
                  initialValue: _statusFilter,
                  decoration: const InputDecoration(
                    labelText: 'Status',
                    contentPadding:
                        EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  ),
                  items: const [
                    DropdownMenuItem(value: null, child: Text('All Statuses')),
                    DropdownMenuItem(value: 'PAID', child: Text('PAID')),
                    DropdownMenuItem(
                        value: 'AWAITING_PAYMENT', child: Text('AWAITING')),
                    DropdownMenuItem(
                        value: 'CANCELLED', child: Text('CANCELLED')),
                  ],
                  onChanged: (v) {
                    setState(() => _statusFilter = v);
                    _loadOrders();
                  },
                );
                final methodDropdown = DropdownButtonFormField<String?>(
                  initialValue: _methodFilter,
                  decoration: const InputDecoration(
                    labelText: 'Method',
                    contentPadding:
                        EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  ),
                  items: const [
                    DropdownMenuItem(value: null, child: Text('All Methods')),
                    DropdownMenuItem(value: 'CASH', child: Text('CASH')),
                    DropdownMenuItem(
                        value: 'TELEBIRR', child: Text('TELEBIRR')),
                    DropdownMenuItem(
                        value: 'CBE_BIRR', child: Text('CBE BIRR')),
                    DropdownMenuItem(value: 'MPESA', child: Text('M-PESA')),
                  ],
                  onChanged: (v) {
                    setState(() => _methodFilter = v);
                    _loadOrders();
                  },
                );
                if (constraints.maxWidth < 330) {
                  return Column(
                    children: [
                      statusDropdown,
                      const SizedBox(height: 10),
                      methodDropdown,
                    ],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: statusDropdown),
                    const SizedBox(width: 10),
                    Expanded(child: methodDropdown),
                  ],
                );
              },
            ),
            const SizedBox(height: 16),
            if (_error != null) ...[
              EfoyErrorBanner(message: _error!, onRetry: _loadOrders),
              const SizedBox(height: 12),
            ],
            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 32),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_orders.isEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    s.t('no_transactions'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: EfoyColors.textSecondary),
                  ),
                ),
              )
            else
              ..._orders.map(
                (o) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: ListTile(
                      onTap: () {
                        if (o.status == 'PAID') {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => ReceiptScreen(
                                orderId: o.id,
                              ),
                            ),
                          );
                        } else if (o.status == 'AWAITING_PAYMENT') {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => PaymentPendingScreen(
                                order: o,
                                providerCode:
                                    o.settledProviderCode ?? 'TELEBIRR',
                                triggerInitiation: false,
                              ),
                            ),
                          );
                        }
                      },
                      title: Text(
                        o.referenceCode,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          color: EfoyColors.navy,
                        ),
                      ),
                      subtitle: Text(
                        '${o.settledProviderCode ?? 'PENDING'} • ${o.createdAt.toLocal().toString().substring(0, 16)}',
                        style: const TextStyle(fontSize: 12),
                      ),
                      trailing: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            EtbFormatter.formatEtb(o.totalPayableSantim),
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                            ),
                          ),
                          const SizedBox(height: 4),
                          OrderStatusPill(status: o.status),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  const _StatCard({
    required this.icon,
    required this.iconColor,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final Color iconColor;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: EfoyColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: EfoyColors.border),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 16,
            backgroundColor: iconColor.withValues(alpha: 0.12),
            child: Icon(icon, size: 17, color: iconColor),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: EfoyColors.textSecondary,
                  ),
                ),
                Text(
                  value,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: EfoyColors.navy,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
