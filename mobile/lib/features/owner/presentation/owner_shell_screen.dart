import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/auth_models.dart';
import '../../../data/models/pos_models.dart';
import '../../../data/models/wallet_models.dart';
import '../../../state/app_controller.dart';
import '../../pos/presentation/payment_pending_screen.dart';
import '../../pos/presentation/pos_home_screen.dart';
import '../../pos/presentation/receipt_screen.dart';
import '../../profile/presentation/mobile_settings_screen.dart';
import '../../shared/efoy_widgets.dart';
import '../../shared/sales_analytics_view.dart';
import 'cashier_credentials_dialog.dart';

/// 5-Tab Business Owner Shell (Home, Sales, Wallet, Team, Catalog)
/// matching the Efoy Pay mobile design system and workflow.
class OwnerShellScreen extends StatefulWidget {
  const OwnerShellScreen({
    super.key,
    this.initialTabIndex = 0,
  });

  final int initialTabIndex;

  @override
  State<OwnerShellScreen> createState() => _OwnerShellScreenState();
}

class _OwnerShellScreenState extends State<OwnerShellScreen> {
  late int _tabIndex = widget.initialTabIndex.clamp(0, 4);

  // Sales tab filter state
  bool _salesMetricsMode = false;
  SalesDateRangePreset _salesRange = SalesDateRangePreset.week;
  DateTime? _customFrom;
  DateTime? _customTo;
  String _salesEmpId = 'ALL'; // 'ALL' or userId
  String _salesStatus = 'ALL'; // ALL | PAID | AWAITING_PAYMENT | CANCELLED

  void _switchTab(int index) {
    setState(() => _tabIndex = index);
  }

  void _openPosMode() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => const PosHomeScreen(
          isPushedFromOwner: true,
        ),
      ),
    );
  }

  void _openSettings() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => const MobileSettingsScreen(),
      ),
    );
  }

  Future<void> _showAccountSheet() async {
    final c = context.read<AppController>();
    final user = c.user!;
    final textCol = EfoyColors.textPrimaryOf(context);
    final muted = EfoyColors.textSecondaryOf(context);

    await showModalBottomSheet<void>(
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
                user.fullName,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: textCol,
                ),
              ),
              Text(
                '${user.role}${user.phone != null ? ' · ${user.phone}' : ''}',
                style: TextStyle(fontSize: 13, color: muted),
              ),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  c.lockApp();
                },
                icon: const Icon(Icons.lock_outline_rounded),
                label: Text(c.strings.t('lock_app')),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  _openSettings();
                },
                icon: const Icon(Icons.tune_rounded),
                label: Text(c.strings.t('settings')),
              ),
              const SizedBox(height: 10),
              TextButton.icon(
                onPressed: () async {
                  Navigator.of(ctx).pop();
                  if (c.biometricEnabled) {
                    await c.exitToLogin();
                  } else {
                    await c.logout();
                  }
                },
                icon: const Icon(Icons.logout_rounded, color: EfoyColors.danger),
                label: Text(
                  c.strings.t('logout'),
                  style: const TextStyle(color: EfoyColors.danger),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _showInviteCashierDialog() async {
    final c = context.read<AppController>();
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    String? branchId = c.branches.isNotEmpty
        ? c.branches.first.id
        : null;
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Add Employee'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (err != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text(
                      err!,
                      style: const TextStyle(
                        color: EfoyColors.danger,
                        fontSize: 12.5,
                      ),
                    ),
                  ),
                TextField(
                  controller: nameCtrl,
                  autofocus: true,
                  decoration: const InputDecoration(
                    labelText: 'Full Name',
                    prefixIcon: Icon(Icons.person_outline),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Phone number (09... / 07...)',
                    prefixIcon: Icon(Icons.phone_android_rounded),
                  ),
                ),
                const SizedBox(height: 12),
                if (c.branches.isNotEmpty)
                  DropdownButtonFormField<String>(
                    initialValue: branchId,
                    decoration: const InputDecoration(labelText: 'Branch'),
                    items: c.branches
                        .map(
                          (b) => DropdownMenuItem(
                            value: b.id,
                            child: Text(b.name),
                          ),
                        )
                        .toList(),
                    onChanged: (v) => setModalState(() => branchId = v),
                  ),
                const SizedBox(height: 10),
                const Text(
                  'An initial 6-digit POS PIN will be generated so you can copy it or send it to the cashier via SMS or WhatsApp.',
                  style: TextStyle(fontSize: 12, color: EfoyColors.textSecondary),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(c.strings.t('cancel')),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(100, 44)),
              onPressed: saving || branchId == null
                  ? null
                  : () async {
                      setModalState(() {
                        saving = true;
                        err = null;
                      });
                      try {
                        final created = await c.merchantRepo.createCashier(
                          fullName: nameCtrl.text,
                          phone: phoneCtrl.text,
                          branchId: branchId!,
                        );
                        await c.refreshHomeData(silent: true);
                        final selectedBranchName = c.branches
                            .where((b) => b.id == branchId)
                            .map((b) => b.name)
                            .firstOrNull;
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        final initialPin = created['initialPin'] as String?;
                        if (mounted && initialPin != null && initialPin.isNotEmpty) {
                          await showCashierCredentialsDialog(
                            context,
                            fullName: (created['fullName'] as String?) ?? nameCtrl.text.trim(),
                            phone: (created['phone'] as String?) ?? phoneCtrl.text.trim(),
                            initialPin: initialPin,
                            branchName: (created['branchName'] as String?) ?? selectedBranchName,
                          );
                        }
                      } catch (e) {
                        setModalState(() {
                          saving = false;
                          err = AppController.formatError(e);
                        });
                      }
                    },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showCreateCategoryDialog() async {
    final c = context.read<AppController>();
    final nameCtrl = TextEditingController();
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('New category'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (err != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(err!,
                      style: const TextStyle(color: EfoyColors.danger)),
                ),
              TextField(
                controller: nameCtrl,
                autofocus: true,
                decoration: const InputDecoration(
                  labelText: 'Category Name (e.g. Breakfast)',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(c.strings.t('cancel')),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(100, 44)),
              onPressed: saving
                  ? null
                  : () async {
                      if (nameCtrl.text.trim().isEmpty) {
                        setModalState(() => err = 'Enter a category name.');
                        return;
                      }
                      setModalState(() {
                        saving = true;
                        err = null;
                      });
                      try {
                        await c.merchantRepo
                            .createCategory(nameCtrl.text.trim());
                        await c.refreshHomeData(silent: true);
                        if (ctx.mounted) Navigator.of(ctx).pop();
                      } catch (e) {
                        setModalState(() {
                          saving = false;
                          err = AppController.formatError(e);
                        });
                      }
                    },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showAddItemDialog(CatalogCategory category) async {
    final c = context.read<AppController>();
    final nameCtrl = TextEditingController();
    final priceCtrl = TextEditingController();
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: Text('New item · ${category.name}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (err != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(err!,
                      style: const TextStyle(color: EfoyColors.danger)),
                ),
              TextField(
                controller: nameCtrl,
                autofocus: true,
                decoration: const InputDecoration(labelText: 'Item name (e.g. Kitfo)'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: priceCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Price (ETB)'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(c.strings.t('cancel')),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(100, 44)),
              onPressed: saving
                  ? null
                  : () async {
                      final santim =
                          EtbFormatter.tryParseEtbInputToSantim(priceCtrl.text);
                      if (nameCtrl.text.trim().isEmpty || santim == null) {
                        setModalState(
                          () => err = 'Enter an item name and price > 0.',
                        );
                        return;
                      }
                      setModalState(() {
                        saving = true;
                        err = null;
                      });
                      try {
                        await c.merchantRepo.createCatalogItem(
                          categoryId: category.id,
                          name: nameCtrl.text.trim(),
                          priceSantim: santim,
                        );
                        await c.refreshHomeData(silent: true);
                        if (ctx.mounted) Navigator.of(ctx).pop();
                      } catch (e) {
                        setModalState(() {
                          saving = false;
                          err = AppController.formatError(e);
                        });
                      }
                    },
              child: const Text('Add'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showWithdrawSheet(WalletSummary? wallet) async {
    String selectedMethod = 'TELEBIRR';
    final amountCtrl = TextEditingController();
    final destCtrl = TextEditingController();
    String? err;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final isBank = selectedMethod == 'CBE_BANK';
          final avail = wallet?.availableSantim ?? BigInt.zero;
          final brandSoft = EfoyColors.brandSoftOf(context);
          final brandCol = EfoyColors.brandOf(context);

          return SafeArea(
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                4,
                20,
                MediaQuery.of(ctx).viewInsets.bottom + 20,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Withdraw Proceeds',
                    style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Available business balance: ${EtbFormatter.formatEtb(avail)}',
                    style: const TextStyle(
                      fontSize: 13,
                      color: EfoyColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      for (final m in const [
                        ('TELEBIRR', Icons.phone_android_rounded, 'Telebirr'),
                        ('CBE_BIRR', Icons.account_balance_wallet_outlined, 'CBE Birr'),
                        ('CBE_BANK', Icons.account_balance_outlined, 'CBE Bank'),
                      ])
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 3),
                            child: InkWell(
                              onTap: () => setModalState(() {
                                selectedMethod = m.$1;
                                err = null;
                              }),
                              borderRadius: BorderRadius.circular(12),
                              child: Container(
                                padding: const EdgeInsets.symmetric(vertical: 10),
                                decoration: BoxDecoration(
                                  color: selectedMethod == m.$1
                                      ? brandCol
                                      : brandSoft,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Column(
                                  children: [
                                    Icon(
                                      m.$2,
                                      size: 20,
                                      color: selectedMethod == m.$1
                                          ? Colors.white
                                          : brandCol,
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      m.$3,
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: selectedMethod == m.$1
                                            ? Colors.white
                                            : brandCol,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: amountCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(
                      labelText: 'Amount (ETB)',
                      prefixIcon: Icon(Icons.payments_outlined),
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: destCtrl,
                    keyboardType: TextInputType.number,
                    decoration: InputDecoration(
                      labelText: isBank ? 'Account Number' : 'Phone Number (+251)',
                      hintText: isBank ? '1000XXXXXXXXX' : '09XXXXXXXX',
                    ),
                  ),
                  if (err != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      err!,
                      style: const TextStyle(
                        color: EfoyColors.danger,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: EfoyColors.warningSoft,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Text(
                      'Automated merchant disbursements activate once live AddisPay payout gateway credentials are verified. No simulated payouts are executed.',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: EfoyColors.warning,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: () {
                      final reqSantim = EtbFormatter.tryParseEtbInputToSantim(
                        amountCtrl.text,
                      );
                      if (reqSantim == null) {
                        setModalState(() => err = 'Enter an amount greater than 0.');
                        return;
                      }
                      if (reqSantim > avail) {
                        setModalState(
                          () => err =
                              'Insufficient business balance (available: ${EtbFormatter.formatEtb(avail)}).',
                        );
                        return;
                      }
                      Navigator.of(ctx).pop();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'Payout gateway verification pending AddisPay configuration.',
                          ),
                        ),
                      );
                    },
                    child: const Text('Continue'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Future<void> _showOrderSheet(OrderModel order) async {
    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);

    await showModalBottomSheet<void>(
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
                'Order #${order.orderNumber}',
                style: TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w800,
                  color: textCol,
                ),
              ),
              Text(
                '${SalesRangeWindow.formatDayLong(order.createdAt)} · ${SalesRangeWindow.formatHhMm(order.createdAt)}',
                style: TextStyle(fontSize: 12.5, color: muted),
              ),
              const SizedBox(height: 12),
              _OrderSheetKv(
                label: 'Status',
                trailing: OrderStatusPill(status: order.status),
              ),
              _OrderSheetKv(
                label: 'Cashier',
                value: order.cashierName ?? 'Owner',
              ),
              _OrderSheetKv(
                label: 'Items',
                value: order.items.isEmpty
                    ? (order.isOneTimeSale ? 'One-time sale' : 'Order items')
                    : order.items.map((i) => '${i.quantity}× ${i.itemName}').join(', '),
              ),
              _OrderSheetKv(
                label: 'Paid with',
                value: order.settledProviderCode ?? '—',
              ),
              _OrderSheetKv(label: 'Reference', value: order.referenceCode),
              _OrderSheetKv(
                label: 'Sale Proceeds',
                value: EtbFormatter.formatEtb(order.baseAmountSantim),
                bold: true,
              ),
              _OrderSheetKv(
                label: 'Customer Fee',
                value: EtbFormatter.formatEtb(order.feeAmountSantim),
              ),
              _OrderSheetKv(
                label: 'Tip (Cashier-Owned)',
                value: EtbFormatter.formatEtb(order.tipAmountSantim),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  if (order.status == 'AWAITING_PAYMENT' || order.status == 'DRAFT')
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () async {
                          final app = context.read<AppController>();
                          await app.posRepo.cancelOrder(
                            orderId: order.id,
                            reason: 'Cancelled by merchant owner',
                          );
                          await app.refreshHomeData(silent: true);
                          if (ctx.mounted) Navigator.of(ctx).pop();
                        },
                        child: const Text(
                          'Cancel Order',
                          style: TextStyle(color: EfoyColors.danger),
                        ),
                      ),
                    ),
                  if (order.status == 'PAID')
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => ReceiptScreen(
                                orderId: order.id,
                              ),
                            ),
                          );
                        },
                        icon: const Icon(Icons.receipt_long_outlined),
                        label: const Text('Digital Receipt'),
                      ),
                    )
                  else ...[
                    if (order.status == 'AWAITING_PAYMENT' || order.status == 'DRAFT')
                      const SizedBox(width: 10),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          if (order.status == 'AWAITING_PAYMENT') {
                            Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => PaymentPendingScreen(
                                  order: order,
                                  providerCode: order.settledProviderCode ?? 'TELEBIRR',
                                ),
                              ),
                            );
                          }
                        },
                        child: Text(
                          order.status == 'AWAITING_PAYMENT'
                              ? 'Inspect Payment'
                              : 'Close',
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<AppController>();
    final s = c.strings;
    final user = c.user;

    if (user == null || !user.isOwner) {
      return Scaffold(
        appBar: AppBar(title: Text(s.t('owner_title'))),
        body: const Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: EfoyErrorBanner(
              message: 'Access Denied: Only Business Owners can access this workspace.',
            ),
          ),
        ),
      );
    }

    final textCol = EfoyColors.textPrimaryOf(context);
    final brandCol = EfoyColors.brandOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);

    Widget? fab;
    if (_tabIndex == 3) {
      fab = FloatingActionButton(
        onPressed: _showInviteCashierDialog,
        backgroundColor: EfoyColors.gold,
        foregroundColor: EfoyColors.navyDeep,
        tooltip: 'Add Employee',
        child: const Icon(Icons.person_add_alt_1_rounded),
      );
    } else if (_tabIndex == 4) {
      fab = FloatingActionButton(
        onPressed: _showCreateCategoryDialog,
        backgroundColor: EfoyColors.gold,
        foregroundColor: EfoyColors.navyDeep,
        tooltip: 'Add Category',
        child: const Icon(Icons.add_rounded),
      );
    }

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            const EfoyLogoMark(size: 32),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                s.t('app_name'),
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: textCol,
                ),
              ),
            ),
          ],
        ),
        actions: [
          const LanguageSwitchButton(compact: true),
          const SizedBox(width: 8),
          InkWell(
            onTap: _showAccountSheet,
            borderRadius: BorderRadius.circular(999),
            child: Container(
              height: 34,
              padding: const EdgeInsets.only(left: 4, right: 12),
              decoration: BoxDecoration(
                color: brandSoft,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircleAvatar(
                    radius: 13,
                    backgroundColor: brandCol,
                    child: Text(
                      user.fullName.isNotEmpty
                          ? user.fullName[0].toUpperCase()
                          : 'O',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (!EfoyResponsive.isCompactPhone(context)) ...[
                    const SizedBox(width: 6),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 96),
                      child: Text(
                        user.fullName.split(' ').first,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          color: brandCol,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(width: 12),
        ],
      ),
      body: EfoyResponsiveContainer(
        maxWidth: 860,
        child: IndexedStack(
          index: _tabIndex,
          children: [
            _buildHomeTab(context, c, user),
            _buildSalesTab(context, c),
            _buildWalletTab(context, c),
            _buildTeamTab(context, c),
            _buildCatalogTab(context, c),
          ],
        ),
      ),
      floatingActionButton: fab,
      bottomNavigationBar: EfoyFloatingNavBar(
        currentIndex: _tabIndex,
        onTap: _switchTab,
        items: [
          EfoyFloatingNavItem(label: s.t('nav_home'), icon: Icons.home_outlined),
          EfoyFloatingNavItem(label: s.t('nav_sales'), icon: Icons.receipt_long_outlined),
          EfoyFloatingNavItem(label: s.t('nav_wallet'), icon: Icons.account_balance_wallet_outlined),
          EfoyFloatingNavItem(label: s.t('nav_team'), icon: Icons.group_outlined),
          EfoyFloatingNavItem(label: s.t('nav_catalog'), icon: Icons.grid_view_outlined),
        ],
      ),
    );
  }

  Widget _buildHomeTab(BuildContext context, AppController c, UserProfile user) {
    final s = c.strings;
    final merchant = c.merchant;
    final w = c.primaryWallet;
    final todayWin = SalesRangeWindow.compute(SalesDateRangePreset.today);
    final todayOrders = c.recentOrders.where((o) => todayWin.contains(o.createdAt)).toList();
    final todayMetrics = SalesMetricsSummary.compute(todayOrders);

    final totalTeamTipsSantim = c.teamTips.fold<BigInt>(
      BigInt.zero,
      (sum, t) => sum + t.availableTipSantim,
    );

    final memberRows = <({
      String id,
      String name,
      bool isOwner,
      int paidCount,
      BigInt revenueSantim,
    })>[
      () {
        final myPaid = todayOrders
            .where((o) => o.cashierUserId == user.id && o.status == 'PAID')
            .toList();
        return (
          id: user.id,
          name: user.fullName,
          isOwner: true,
          paidCount: myPaid.length,
          revenueSantim: myPaid.fold<BigInt>(
            BigInt.zero,
            (sum, o) => sum + o.baseAmountSantim,
          ),
        );
      }(),
      for (final staff in c.staffMembers.where((st) => st.status == 'ACTIVE'))
        () {
          final staffPaid = todayOrders
              .where((o) => o.cashierUserId == staff.id && o.status == 'PAID')
              .toList();
          return (
            id: staff.id,
            name: staff.fullName,
            isOwner: false,
            paidCount: staffPaid.length,
            revenueSantim: staffPaid.fold<BigInt>(
              BigInt.zero,
              (sum, o) => sum + o.baseAmountSantim,
            ),
          );
        }(),
    ];

    final totalTodayCount = memberRows.fold<int>(0, (sum, r) => sum + r.paidCount);
    final totalTodayRev = memberRows.fold<BigInt>(
      BigInt.zero,
      (sum, r) => sum + r.revenueSantim,
    );

    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);
    final lineCol = EfoyColors.borderOf(context);
    final brandCol = EfoyColors.brandOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);

    return RefreshIndicator(
      onRefresh: () => c.refreshHomeData(),
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          EfoyResponsive.horizontalPadding(context),
          8,
          EfoyResponsive.horizontalPadding(context),
          24,
        ),
        children: [
          if (merchant != null && !merchant.isActive)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: EfoyColors.warningSoft,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: EfoyColors.warning.withValues(alpha: 0.35)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.hourglass_top_rounded, color: EfoyColors.warning),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Merchant status: ${merchant.status}. Sales activation completes after Super Admin approval.',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: EfoyColors.warning,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          if (c.homeError != null) ...[
            EfoyErrorBanner(
              message: c.homeError!,
              retryLabel: s.t('retry'),
              onRetry: () => c.refreshHomeData(),
            ),
            const SizedBox(height: 12),
          ],
          if (c.branches.length > 1 && c.selectedBranch != null) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                child: Row(
                  children: [
                    Icon(Icons.storefront_outlined, size: 18, color: brandCol),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: c.selectedBranch!.id,
                          isExpanded: true,
                          items: c.branches
                              .map(
                                (b) => DropdownMenuItem(
                                  value: b.id,
                                  child: Text(
                                    '${b.name} (${b.code})',
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                      color: textCol,
                                    ),
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: (nextId) {
                            if (nextId == null) return;
                            final found = c.branches.where((b) => b.id == nextId);
                            if (found.isNotEmpty) {
                              c.selectBranch(found.first);
                            }
                          },
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          EfoyHeroCard(
            greeting: '${s.t('hello')}, ${user.fullName}',
            roleBadge: 'OWNER',
            balanceLabel: s.t('business_balance'),
            balanceValue: EtbFormatter.formatAmount(
              w?.availableSantim ?? BigInt.zero,
            ),
            balanceHidden: c.balanceHidden,
            onToggleHidden: c.toggleBalanceHidden,
            subtitle:
                'Business ${c.balanceHidden ? '••••' : EtbFormatter.formatAmount(w?.availableSantim ?? BigInt.zero)} · Team Tips ${c.balanceHidden ? '••••' : EtbFormatter.formatAmount(totalTeamTipsSantim)}',
            stats: [
              EfoyHeroStat(
                label: s.t('withdrawn_today'),
                value: EtbFormatter.formatAmount(BigInt.zero),
              ),
              EfoyHeroStat(
                label: s.t('tips_today'),
                value: EtbFormatter.formatAmount(todayMetrics.tipsSantim),
              ),
              EfoyHeroStat(
                label: s.t('cash_today'),
                value: EtbFormatter.formatAmount(todayMetrics.cashSantim),
              ),
              EfoyHeroStat(
                label: s.t('sales_today'),
                value: EtbFormatter.formatAmount(todayMetrics.salesSantim),
              ),
            ],
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth >= 620 ? 6 : 3;
              return GridView.count(
                crossAxisCount: cols,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: cols == 6 ? 1.0 : 1.12,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  EfoyQuickTile(
                    icon: Icons.point_of_sale_rounded,
                    iconBg: brandSoft,
                    iconColor: brandCol,
                    label: s.t('pos_mode'),
                    onTap: _openPosMode,
                  ),
                  EfoyQuickTile(
                    icon: Icons.account_balance_wallet_outlined,
                    iconBg: brandSoft,
                    iconColor: brandCol,
                    label: s.t('my_wallet'),
                    onTap: () => _switchTab(2),
                  ),
                  EfoyQuickTile(
                    icon: Icons.receipt_long_outlined,
                    iconBg: EfoyColors.infoSoft,
                    iconColor: EfoyColors.info,
                    label: s.t('transactions'),
                    onTap: () => _switchTab(1),
                  ),
                  EfoyQuickTile(
                    icon: Icons.group_outlined,
                    iconBg: EfoyColors.warningSoft,
                    iconColor: EfoyColors.warning,
                    label: s.t('my_team'),
                    onTap: () => _switchTab(3),
                  ),
                  EfoyQuickTile(
                    icon: Icons.grid_view_outlined,
                    iconBg: brandSoft,
                    iconColor: brandCol,
                    label: s.t('nav_catalog'),
                    onTap: () => _switchTab(4),
                  ),
                  EfoyQuickTile(
                    icon: Icons.tune_rounded,
                    iconBg: lineCol,
                    iconColor: muted,
                    label: s.t('settings'),
                    onTap: _openSettings,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 18),
          Padding(
            padding: const EdgeInsets.only(left: 2, bottom: 8),
            child: Text(
              s.t('sales_breakdown_today').toUpperCase(),
              style: TextStyle(
                fontSize: 11,
                letterSpacing: 0.9,
                fontWeight: FontWeight.w700,
                color: muted,
              ),
            ),
          ),
          Card(
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          s.t('team_member'),
                          style: TextStyle(fontSize: 12, color: muted),
                        ),
                      ),
                      SizedBox(
                        width: 48,
                        child: Text(
                          s.t('nav_sales'),
                          textAlign: TextAlign.right,
                          style: TextStyle(fontSize: 12, color: muted),
                        ),
                      ),
                      SizedBox(
                        width: 96,
                        child: Text(
                          s.t('revenue'),
                          textAlign: TextAlign.right,
                          style: TextStyle(fontSize: 12, color: muted),
                        ),
                      ),
                    ],
                  ),
                ),
                for (final row in memberRows)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      border: Border(top: BorderSide(color: lineCol)),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Row(
                            children: [
                              Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(
                                  color: brandSoft,
                                  borderRadius: BorderRadius.circular(11),
                                ),
                                child: Center(
                                  child: Text(
                                    row.name.isNotEmpty
                                        ? row.name[0].toUpperCase()
                                        : 'U',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w700,
                                      color: brandCol,
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Flexible(
                                          child: Text(
                                            row.name,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontWeight: FontWeight.w700,
                                              color: textCol,
                                            ),
                                          ),
                                        ),
                                        if (row.isOwner) ...[
                                          const SizedBox(width: 5),
                                          Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 6,
                                              vertical: 1,
                                            ),
                                            decoration: BoxDecoration(
                                              color: brandSoft,
                                              borderRadius: BorderRadius.circular(999),
                                            ),
                                            child: Text(
                                              'Owner',
                                              style: TextStyle(
                                                fontSize: 10,
                                                fontWeight: FontWeight.w700,
                                                color: brandCol,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                    Text(
                                      row.paidCount > 0
                                          ? '${row.paidCount} paid ${row.paidCount == 1 ? 'sale' : 'sales'}'
                                          : 'No sales today',
                                      style: TextStyle(fontSize: 11, color: muted),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        SizedBox(
                          width: 48,
                          child: Text(
                            '${row.paidCount}',
                            textAlign: TextAlign.right,
                            style: TextStyle(
                              fontWeight: FontWeight.w600,
                              color: textCol,
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ),
                        SizedBox(
                          width: 96,
                          child: Text(
                            EtbFormatter.formatEtb(row.revenueSantim),
                            textAlign: TextAlign.right,
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              color: row.revenueSantim > BigInt.zero
                                  ? EfoyColors.emerald
                                  : textCol,
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                Container(
                  color: brandSoft,
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          s.t('total'),
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            color: textCol,
                          ),
                        ),
                      ),
                      SizedBox(
                        width: 48,
                        child: Text(
                          '$totalTodayCount',
                          textAlign: TextAlign.right,
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            color: textCol,
                          ),
                        ),
                      ),
                      SizedBox(
                        width: 96,
                        child: Text(
                          EtbFormatter.formatEtb(totalTodayRev),
                          textAlign: TextAlign.right,
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.emerald,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSalesTab(BuildContext context, AppController c) {
    final s = c.strings;
    final user = c.user!;
    final win = SalesRangeWindow.compute(
      _salesRange,
      customFrom: _customFrom,
      customTo: _customTo,
    );

    final baseOrders = c.recentOrders.where((o) {
      if (!win.contains(o.createdAt)) return false;
      if (_salesEmpId != 'ALL' && o.cashierUserId != _salesEmpId) return false;
      return true;
    }).toList();

    final filteredOrders = baseOrders.where((o) {
      if (_salesStatus == 'ALL') return true;
      if (_salesStatus == 'PENDING') {
        return o.status == 'AWAITING_PAYMENT' || o.status == 'DRAFT';
      }
      if (_salesStatus == 'CANCELLED') {
        return o.status == 'CANCELLED' || o.status == 'EXPIRED' || o.status == 'FAILED';
      }
      return o.status == _salesStatus;
    }).toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));

    final summary = SalesMetricsSummary.compute(baseOrders);
    final staffOptions = <(String id, String label)>[
      ('ALL', 'All employees'),
      (user.id, '${user.fullName} (Owner)'),
      for (final st in c.staffMembers)
        (st.id, '${st.fullName} · ${st.phone.length >= 4 ? st.phone.substring(st.phone.length - 4) : st.phone}'),
    ];

    final grouped = <DateTime, List<OrderModel>>{};
    for (final o in filteredOrders) {
      final d = o.createdAt.toLocal();
      final key = DateTime(d.year, d.month, d.day);
      grouped.putIfAbsent(key, () => []).add(o);
    }
    final dayKeys = grouped.keys.toList()..sort((a, b) => b.compareTo(a));

    final brandSoft = EfoyColors.brandSoftOf(context);
    final brandCol = EfoyColors.brandOf(context);
    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);

    return RefreshIndicator(
      onRefresh: () => c.refreshHomeData(),
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          EfoyResponsive.horizontalPadding(context),
          8,
          EfoyResponsive.horizontalPadding(context),
          24,
        ),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                FilterChip(
                  avatar: Icon(
                    Icons.trending_up_rounded,
                    size: 16,
                    color: _salesMetricsMode ? Colors.white : brandCol,
                  ),
                  label: Text(s.t('metrics')),
                  selected: _salesMetricsMode,
                  onSelected: (_) =>
                      setState(() => _salesMetricsMode = !_salesMetricsMode),
                ),
                const SizedBox(width: 8),
                for (final r in [
                  (SalesDateRangePreset.today, s.t('today')),
                  (SalesDateRangePreset.yesterday, s.t('yesterday')),
                  (SalesDateRangePreset.week, s.t('this_week')),
                  (SalesDateRangePreset.month, s.t('this_month')),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(r.$2),
                      selected: _salesRange == r.$1,
                      onSelected: (_) => setState(() => _salesRange = r.$1),
                    ),
                  ),
                ActionChip(
                  avatar: const Icon(Icons.calendar_today_outlined, size: 15),
                  label: Text(s.t('pick_dates')),
                  backgroundColor:
                      _salesRange == SalesDateRangePreset.custom ? brandSoft : null,
                  onPressed: () async {
                    final now = DateTime.now();
                    final picked = await showDateRangePicker(
                      context: context,
                      firstDate: DateTime(now.year - 2),
                      lastDate: now.add(const Duration(days: 1)),
                    );
                    if (picked != null) {
                      setState(() {
                        _customFrom = picked.start;
                        _customTo = picked.end;
                        _salesRange = SalesDateRangePreset.custom;
                      });
                    }
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                Container(
                  height: 36,
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  decoration: BoxDecoration(
                    color: brandSoft,
                    borderRadius: BorderRadius.circular(11),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: staffOptions.any((opt) => opt.$1 == _salesEmpId)
                          ? _salesEmpId
                          : 'ALL',
                      icon: Icon(Icons.keyboard_arrow_down, size: 18, color: brandCol),
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: brandCol,
                      ),
                      items: staffOptions
                          .map(
                            (opt) => DropdownMenuItem(
                              value: opt.$1,
                              child: Text(opt.$2),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setState(() => _salesEmpId = v);
                      },
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                for (final st in const [
                  ('ALL', 'All'),
                  ('PAID', 'Paid'),
                  ('PENDING', 'Pending'),
                  ('CANCELLED', 'Cancelled'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(st.$2),
                      selected: _salesStatus == st.$1,
                      onSelected: (_) => setState(() => _salesStatus = st.$1),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          if (_salesMetricsMode) ...[
            Text(
              win.label,
              style: TextStyle(fontWeight: FontWeight.w600, color: muted),
            ),
            const SizedBox(height: 10),
            SalesMetricsSection(orders: baseOrders),
          ] else ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: brandSoft,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Paid sales', style: TextStyle(fontSize: 11, color: muted)),
                        Text(
                          EtbFormatter.formatEtb(summary.salesSantim),
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.emerald,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Paid / all', style: TextStyle(fontSize: 11, color: muted)),
                        Text(
                          '${summary.paidCount} / ${baseOrders.length}',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                            color: textCol,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Tips', style: TextStyle(fontSize: 11, color: muted)),
                        Text(
                          EtbFormatter.formatEtb(summary.tipsSantim),
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                            color: textCol,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            if (filteredOrders.isEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(36),
                  child: Column(
                    children: [
                      Icon(Icons.receipt_long_outlined, size: 42, color: muted),
                      const SizedBox(height: 10),
                      Text(
                        'No orders found',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: textCol,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Try another date range or status filter.',
                        style: TextStyle(fontSize: 12, color: muted),
                      ),
                    ],
                  ),
                ),
              )
            else
              for (final day in dayKeys) ...[
                Padding(
                  padding: const EdgeInsets.only(top: 6, bottom: 8),
                  child: Text(
                    SalesRangeWindow.formatDayLong(day),
                    style: TextStyle(fontWeight: FontWeight.w600, color: muted),
                  ),
                ),
                for (final o in grouped[day]!)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Card(
                      child: InkWell(
                        onTap: () => _showOrderSheet(o),
                        borderRadius: BorderRadius.circular(16),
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
                                    Row(
                                      children: [
                                        Text(
                                          SalesRangeWindow.formatHhMm(o.createdAt),
                                          style: TextStyle(
                                            fontSize: 12.5,
                                            color: textCol,
                                            fontFeatures: const [
                                              FontFeature.tabularFigures(),
                                            ],
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Text(
                                          '#${o.orderNumber}',
                                          style: TextStyle(
                                            fontWeight: FontWeight.w800,
                                            color: textCol,
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        OrderStatusPill(status: o.status),
                                        const Spacer(),
                                        Text(
                                          EtbFormatter.formatEtb(
                                            o.baseAmountSantim,
                                          ),
                                          style: TextStyle(
                                            fontWeight: FontWeight.w800,
                                            color: textCol,
                                            fontFeatures: const [
                                              FontFeature.tabularFigures(),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      '${o.cashierName ?? 'Owner'} · ${o.settledProviderCode ?? '—'}',
                                      style: TextStyle(fontSize: 12, color: muted),
                                    ),
                                    if (o.items.isNotEmpty)
                                      Text(
                                        o.items
                                            .map((i) => '${i.quantity}× ${i.itemName}')
                                            .join(', '),
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(fontSize: 12, color: muted),
                                      ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 6),
                              Icon(Icons.chevron_right_rounded, color: muted),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
          ],
        ],
      ),
    );
  }

  Widget _buildWalletTab(BuildContext context, AppController c) {
    final w = c.primaryWallet;
    final totalTeamTips = c.teamTips.fold<BigInt>(
      BigInt.zero,
      (sum, t) => sum + t.availableTipSantim,
    );
    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);

    return RefreshIndicator(
      onRefresh: () => c.refreshHomeData(),
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          EfoyResponsive.horizontalPadding(context),
          8,
          EfoyResponsive.horizontalPadding(context),
          24,
        ),
        children: [
          EfoyHeroCard(
            compact: true,
            greeting: c.merchant?.displayName ?? 'Merchant Wallet',
            balanceLabel: c.strings.t('business_balance'),
            balanceValue: EtbFormatter.formatEtb(w?.availableSantim ?? BigInt.zero),
            balanceHidden: c.balanceHidden,
            onToggleHidden: c.toggleBalanceHidden,
            subtitle:
                'Eligible Merchant Proceeds (Team Tips: ${c.balanceHidden ? '••••' : EtbFormatter.formatEtb(totalTeamTips)} separated)',
          ),
          const SizedBox(height: 14),
          EfoyPrimaryButton(
            label: 'Withdraw Proceeds',
            icon: Icons.send_rounded,
            onPressed: () => _showWithdrawSheet(w),
          ),
          const SizedBox(height: 18),
          if (c.teamTips.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.only(left: 2, bottom: 8),
              child: Text(
                'TEAM TIPS (CASHIER-OWNED)',
                style: TextStyle(
                  fontSize: 11,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w700,
                  color: muted,
                ),
              ),
            ),
            for (final tip in c.teamTips)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: ListTile(
                    title: Text(
                      tip.fullName,
                      style: TextStyle(fontWeight: FontWeight.w700, color: textCol),
                    ),
                    subtitle: Text(
                      'Total earned: ${EtbFormatter.formatEtb(tip.totalTipsEarnedSantim)}',
                      style: TextStyle(fontSize: 12, color: muted),
                    ),
                    trailing: Text(
                      EtbFormatter.formatEtb(tip.availableTipSantim),
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        color: EfoyColors.emerald,
                      ),
                    ),
                  ),
                ),
              ),
            const SizedBox(height: 14),
          ],
          Padding(
            padding: const EdgeInsets.only(left: 2, bottom: 8),
            child: Text(
              'SETTLEMENT HISTORY',
              style: TextStyle(
                fontSize: 11,
                letterSpacing: 0.9,
                fontWeight: FontWeight.w700,
                color: muted,
              ),
            ),
          ),
          if (c.settlements.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(32),
                child: Column(
                  children: [
                    Icon(Icons.history_rounded, size: 42, color: muted),
                    const SizedBox(height: 10),
                    Text(
                      'No settlements yet',
                      style: TextStyle(fontWeight: FontWeight.w700, color: textCol),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Completed and pending provider settlement batches will show here.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, color: muted),
                    ),
                  ],
                ),
              ),
            )
          else
            for (final s in c.settlements)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: ListTile(
                    leading: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: EfoyColors.emeraldSoft,
                        borderRadius: BorderRadius.circular(11),
                      ),
                      child: const Icon(
                        Icons.account_balance_outlined,
                        color: EfoyColors.emerald,
                        size: 20,
                      ),
                    ),
                    title: Row(
                      children: [
                        Expanded(
                          child: Text(
                            s.providerName,
                            style: TextStyle(fontWeight: FontWeight.w700, color: textCol),
                          ),
                        ),
                        OrderStatusPill(status: s.status),
                      ],
                    ),
                    subtitle: Text(
                      '${s.batchRef} · Gross ${EtbFormatter.formatEtb(s.grossSantim)}',
                      style: TextStyle(fontSize: 12, color: muted),
                    ),
                    trailing: Text(
                      EtbFormatter.formatEtb(s.netSettledSantim),
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        color: EfoyColors.emerald,
                      ),
                    ),
                  ),
                ),
              ),
        ],
      ),
    );
  }

  Widget _buildTeamTab(BuildContext context, AppController c) {
    final todayWin = SalesRangeWindow.compute(SalesDateRangePreset.today);
    final todayOrders =
        c.recentOrders.where((o) => todayWin.contains(o.createdAt)).toList();
    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);
    final brandCol = EfoyColors.brandOf(context);

    return RefreshIndicator(
      onRefresh: () => c.refreshHomeData(),
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          EfoyResponsive.horizontalPadding(context),
          8,
          EfoyResponsive.horizontalPadding(context),
          88,
        ),
        children: [
          if (c.staffMembers.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(36),
                child: Column(
                  children: [
                    Icon(Icons.group_add_outlined, size: 44, color: muted),
                    const SizedBox(height: 10),
                    Text(
                      'No cashiers added yet',
                      style: TextStyle(fontWeight: FontWeight.w700, color: textCol),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Tap the + button below to invite a cashier.',
                      style: TextStyle(fontSize: 12.5, color: muted),
                    ),
                  ],
                ),
              ),
            )
          else
            for (final member in c.staffMembers)
              () {
                final memberOrders = c.recentOrders
                    .where((o) => o.cashierUserId == member.id)
                    .toList();
                final todayPaid = todayOrders
                    .where(
                      (o) => o.cashierUserId == member.id && o.status == 'PAID',
                    )
                    .toList();
                final todaySales = todayPaid.fold<BigInt>(
                  BigInt.zero,
                  (sum, o) => sum + o.baseAmountSantim,
                );
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: InkWell(
                      onTap: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => EmployeeSalesReportScreen(
                              fullName: member.fullName,
                              roleLabel: 'Cashier',
                              phone: member.phone,
                              isActive: member.status == 'ACTIVE',
                              orders: memberOrders,
                            ),
                          ),
                        );
                      },
                      borderRadius: BorderRadius.circular(16),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(14, 14, 6, 14),
                        child: Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: brandSoft,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Center(
                                child: Text(
                                  member.fullName.isNotEmpty
                                      ? member.fullName[0].toUpperCase()
                                      : 'C',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w800,
                                    color: brandCol,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Flexible(
                                        child: Text(
                                          member.fullName,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w800,
                                            color: textCol,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      OrderStatusPill(status: member.status),
                                    ],
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${member.phone}${member.branches.isNotEmpty ? ' · ${member.branches.map((b) => b.name).join(', ')}' : ''}',
                                    style: TextStyle(fontSize: 12.5, color: muted),
                                  ),
                                  Text(
                                    '${todayPaid.length} ${todayPaid.length == 1 ? 'sale' : 'sales'} today',
                                    style: TextStyle(fontSize: 12, color: muted),
                                  ),
                                  Text(
                                    "Today's Sales: ${EtbFormatter.formatEtb(todaySales)}",
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: EfoyColors.emerald,
                                    ),
                                  ),
                                  Text(
                                    'Tap for full sales report',
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontStyle: FontStyle.italic,
                                      color: muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              icon: Icon(Icons.more_vert_rounded, color: muted),
                              onPressed: () => _showStaffActions(member, memberOrders),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              }(),
        ],
      ),
    );
  }

  Future<void> _showStaffActions(
    StaffMember member,
    List<OrderModel> memberOrders,
  ) async {
    final isActive = member.status == 'ACTIVE';
    await showModalBottomSheet<void>(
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
                member.fullName,
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              Text(
                member.phone,
                style: const TextStyle(fontSize: 13, color: EfoyColors.textSecondary),
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => EmployeeSalesReportScreen(
                        fullName: member.fullName,
                        roleLabel: 'Cashier',
                        phone: member.phone,
                        isActive: isActive,
                        orders: memberOrders,
                      ),
                    ),
                  );
                },
                child: const Text('View sales report'),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () async {
                  final app = context.read<AppController>();
                  try {
                    final resetRes = await app.merchantRepo.resetCashierPin(member.id);
                    if (ctx.mounted) Navigator.of(ctx).pop();
                    final pin = resetRes['initialPin'] as String?;
                    if (mounted && pin != null && pin.isNotEmpty) {
                      await showCashierCredentialsDialog(
                        context,
                        fullName: (resetRes['fullName'] as String?) ?? member.fullName,
                        phone: (resetRes['phone'] as String?) ?? member.phone,
                        initialPin: pin,
                        branchName: member.branches.isNotEmpty
                            ? member.branches.first.name
                            : null,
                        isReset: true,
                      );
                    }
                  } catch (err) {
                    if (ctx.mounted) Navigator.of(ctx).pop();
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(AppController.formatError(err))),
                      );
                    }
                  }
                },
                icon: const Icon(Icons.pin_outlined),
                label: const Text('Generate & share new PIN'),
              ),
              const SizedBox(height: 10),
              if (member.status == 'ACTIVE' || member.status == 'INACTIVE')
                OutlinedButton(
                  onPressed: () async {
                    final next = isActive ? 'INACTIVE' : 'ACTIVE';
                    final app = context.read<AppController>();
                    await app.merchantRepo.updateCashierStatus(
                      userId: member.id,
                      status: next,
                    );
                    await app.refreshHomeData(silent: true);
                    if (ctx.mounted) Navigator.of(ctx).pop();
                  },
                  child: Text(
                    isActive ? 'Deactivate account' : 'Reactivate account',
                    style: TextStyle(
                      color: isActive ? EfoyColors.danger : EfoyColors.emerald,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCatalogTab(BuildContext context, AppController c) {
    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);
    final lineCol = EfoyColors.borderOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);
    final brandCol = EfoyColors.brandOf(context);

    return RefreshIndicator(
      onRefresh: () => c.refreshHomeData(),
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          EfoyResponsive.horizontalPadding(context),
          8,
          EfoyResponsive.horizontalPadding(context),
          88,
        ),
        children: [
          if (c.catalogCategories.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 72),
              child: Column(
                children: [
                  Icon(Icons.grid_view_outlined, size: 46, color: muted),
                  const SizedBox(height: 10),
                  Text(
                    'No catalog categories yet',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: textCol),
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    width: 190,
                    child: EfoyPrimaryButton(
                      label: 'Add Category',
                      icon: Icons.add_rounded,
                      onPressed: _showCreateCategoryDialog,
                    ),
                  ),
                ],
              ),
            )
          else
            for (final cat in c.catalogCategories)
              () {
                final catItems = c.catalogItems
                    .where((i) => i.categoryId == cat.id)
                    .toList();
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  cat.name,
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: textCol,
                                  ),
                                ),
                              ),
                              TextButton.icon(
                                style: TextButton.styleFrom(
                                  backgroundColor: brandSoft,
                                  foregroundColor: brandCol,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                                onPressed: () => _showAddItemDialog(cat),
                                icon: const Icon(Icons.add, size: 17),
                                label: const Text('Add item'),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          if (catItems.isEmpty)
                            Text(
                              'No items yet',
                              style: TextStyle(fontSize: 13, color: muted),
                            )
                          else
                            for (int idx = 0; idx < catItems.length; idx++)
                              () {
                                final item = catItems[idx];
                                return Container(
                                  padding: const EdgeInsets.symmetric(vertical: 8),
                                  decoration: idx == 0
                                      ? null
                                      : BoxDecoration(
                                          border: Border(
                                            top: BorderSide(color: lineCol),
                                          ),
                                        ),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          item.name,
                                          style: TextStyle(
                                            fontWeight: FontWeight.w500,
                                            color: textCol,
                                          ),
                                        ),
                                      ),
                                      Text(
                                        EtbFormatter.formatEtb(
                                          item.effectivePriceSantim,
                                        ),
                                        style: TextStyle(
                                          fontWeight: FontWeight.w700,
                                          color: textCol,
                                          fontFeatures: const [
                                            FontFeature.tabularFigures(),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 4),
                                      IconButton(
                                        visualDensity: VisualDensity.compact,
                                        tooltip: 'Remove item',
                                        icon: Icon(
                                          Icons.close_rounded,
                                          size: 18,
                                          color: muted,
                                        ),
                                        onPressed: () async {
                                          await c.merchantRepo.updateCatalogItem(
                                            itemId: item.id,
                                            status: 'INACTIVE',
                                          );
                                          await c.refreshHomeData(silent: true);
                                        },
                                      ),
                                    ],
                                  ),
                                );
                              }(),
                        ],
                      ),
                    ),
                  ),
                );
              }(),
        ],
      ),
    );
  }
}

class _OrderSheetKv extends StatelessWidget {
  const _OrderSheetKv({
    required this.label,
    this.value,
    this.trailing,
    this.bold = false,
  });

  final String label;
  final String? value;
  final Widget? trailing;
  final bool bold;

  @override
  Widget build(BuildContext context) {
    final lineCol = EfoyColors.borderOf(context);
    final muted = EfoyColors.textSecondaryOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 9),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: lineCol)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(color: muted)),
          const SizedBox(width: 12),
          trailing ??
              Flexible(
                child: Text(
                  value ?? '',
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
                    color: textCol,
                  ),
                ),
              ),
        ],
      ),
    );
  }
}
