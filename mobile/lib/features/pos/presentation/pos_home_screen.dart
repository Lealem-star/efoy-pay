import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/auth_models.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../profile/presentation/cashier_profile_screen.dart';
import '../../profile/presentation/cashier_wallet_screen.dart';
import '../../profile/presentation/mobile_settings_screen.dart';
import '../../shared/efoy_widgets.dart';
import '../../shared/sales_analytics_view.dart';
import 'checkout_screen.dart';
import 'payment_pending_screen.dart';
import 'receipt_screen.dart';
import 'sales_catalog_screen.dart';
import 'transaction_history_screen.dart';

/// SCREEN 05 — POS Home (Cashier default workspace & Owner POS Mode)
class PosHomeScreen extends StatefulWidget {
  const PosHomeScreen({
    super.key,
    this.isPushedFromOwner = false,
  });

  final bool isPushedFromOwner;

  @override
  State<PosHomeScreen> createState() => _PosHomeScreenState();
}

class _PosHomeScreenState extends State<PosHomeScreen> {
  String? _quickCatId;

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<AppController>();
    final s = controller.strings;
    final user = controller.user!;
    final merchant = controller.merchant;
    final wallet = controller.primaryWallet;
    final textCol = EfoyColors.textPrimaryOf(context);
    final muted = EfoyColors.textSecondaryOf(context);
    final brandCol = EfoyColors.brandOf(context);
    final brandSoft = EfoyColors.brandSoftOf(context);

    final now = DateTime.now();
    BigInt salesTodaySantim = BigInt.zero;
    BigInt cashTodaySantim = BigInt.zero;
    BigInt tipsTodaySantim = BigInt.zero;

    for (final order in controller.recentOrders) {
      final local = order.createdAt.toLocal();
      final isToday = local.year == now.year &&
          local.month == now.month &&
          local.day == now.day;
      if (isToday && order.status == 'PAID') {
        salesTodaySantim += order.baseAmountSantim;
        tipsTodaySantim += order.tipAmountSantim;
        if (order.settledProviderCode == 'CASH') {
          cashTodaySantim += order.totalPayableSantim;
        }
      }
    }

    final cats = controller.catalogCategories;
    final selectedCatId = cats.any((c) => c.id == _quickCatId)
        ? _quickCatId
        : (cats.isNotEmpty ? cats.first.id : null);
    final quickItems = selectedCatId == null
        ? const <CatalogItem>[]
        : controller.catalogItems
            .where((i) => i.categoryId == selectedCatId && i.effectiveAvailable)
            .toList();

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: widget.isPushedFromOwner,
        titleSpacing: widget.isPushedFromOwner ? 4 : 16,
        title: Row(
          children: [
            const EfoyLogoMark(size: 32),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${s.t('app_name')} POS',
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: textCol,
                    ),
                  ),
                  if (merchant != null)
                    Text(
                      merchant.displayName,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11.5,
                        color: muted,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          const LanguageSwitchButton(compact: true),
          const SizedBox(width: 6),
          InkWell(
            onTap: () => _openProfileOrSettings(context, user),
            borderRadius: BorderRadius.circular(999),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: EfoyColors.emeraldSoft,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 10,
                    backgroundColor: EfoyColors.emerald,
                    child: Text(
                      user.fullName.isNotEmpty ? user.fullName[0].toUpperCase() : 'U',
                      style: const TextStyle(
                        color: EfoyColors.surface,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (!EfoyResponsive.isCompactPhone(context)) ...[
                    const SizedBox(width: 6),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 72),
                      child: Text(
                        user.fullName.split(' ').first,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: EfoyColors.emeraldDark,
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
      body: RefreshIndicator(
        onRefresh: () => controller.refreshHomeData(),
        child: EfoyResponsiveContainer(
          maxWidth: 860,
          child: ListView(
            padding: EdgeInsets.fromLTRB(
              EfoyResponsive.horizontalPadding(context),
              14,
              EfoyResponsive.horizontalPadding(context),
              controller.cartItemCount > 0 ? 172 : 112,
            ),
            children: [
            if (merchant != null && !merchant.isActive)
              Container(
                margin: const EdgeInsets.only(bottom: 14),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: EfoyColors.warningSoft,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: EfoyColors.warning.withValues(alpha: 0.4)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.hourglass_top_rounded, color: EfoyColors.warning),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Merchant status: ${merchant.status}. Order acceptance activates after Super Admin approval.',
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: EfoyColors.warning,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            if (controller.homeError != null) ...[
              EfoyErrorBanner(
                message: controller.homeError!,
                retryLabel: s.t('retry'),
                onRetry: () => controller.refreshHomeData(),
              ),
              const SizedBox(height: 14),
            ],
            if (controller.branches.length > 1 && user.isOwner) ...[
              _BranchSelectorBar(controller: controller),
              const SizedBox(height: 12),
            ],
            EfoyHeroCard(
              greeting: '${s.t('hello')}, ${user.fullName} (${user.role})',
              roleBadge: user.isOwner ? 'OWNER' : null,
              centerBalance: !user.isOwner,
              balanceLabel: user.isOwner
                  ? s.t('business_balance')
                  : s.t('tips_balance'),
              balanceValue: EtbFormatter.formatAmount(
                wallet?.availableSantim ?? BigInt.zero,
              ),
              balanceHidden: controller.balanceHidden,
              onToggleHidden: controller.toggleBalanceHidden,
              stats: [
                EfoyHeroStat(
                  label: s.t('tips_today'),
                  value: EtbFormatter.formatAmount(tipsTodaySantim),
                ),
                EfoyHeroStat(
                  label: s.t('cash_today'),
                  value: EtbFormatter.formatAmount(cashTodaySantim),
                ),
                EfoyHeroStat(
                  label: s.t('sales_today'),
                  value: EtbFormatter.formatAmount(salesTodaySantim),
                ),
              ],
            ),
            if (cats.isNotEmpty) ...[
              const SizedBox(height: 18),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: cats
                      .map(
                        (cat) => Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(cat.name),
                            selected: cat.id == selectedCatId,
                            onSelected: (_) => setState(() => _quickCatId = cat.id),
                          ),
                        ),
                      )
                      .toList(),
                ),
              ),
              const SizedBox(height: 10),
              if (quickItems.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  child: Center(
                    child: Text(
                      'No items in this category yet',
                      style: TextStyle(fontSize: 12.5, color: muted),
                    ),
                  ),
                )
              else
                GridView.builder(
                  itemCount: quickItems.length,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 10,
                    mainAxisExtent: 74,
                  ),
                  itemBuilder: (ctx, i) {
                    final item = quickItems[i];
                    final inCartQty = controller.cart
                        .where((c) => c.catalogItemId == item.id)
                        .fold<int>(0, (sum, c) => sum + c.quantity);
                    return Card(
                      child: InkWell(
                        onTap: () => controller.addCatalogItem(item),
                        borderRadius: BorderRadius.circular(14),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      item.name,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontWeight: FontWeight.w700,
                                        color: textCol,
                                      ),
                                    ),
                                    Text(
                                      EtbFormatter.formatEtb(item.effectivePriceSantim),
                                      style: TextStyle(fontSize: 12, color: muted),
                                    ),
                                  ],
                                ),
                              ),
                              if (inCartQty > 0)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: brandSoft,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    '$inCartQty',
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: brandCol,
                                    ),
                                  ),
                                )
                              else
                                Icon(Icons.add_rounded, size: 19, color: brandCol),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
            ],
            const SizedBox(height: 22),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    s.t('recent_transactions'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: textCol,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                TextButton(
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => const TransactionHistoryScreen(),
                      ),
                    );
                  },
                  child: Text(s.t('view_all')),
                ),
              ],
            ),
            const SizedBox(height: 6),
            if (controller.loadingHome && controller.recentOrders.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 32),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (controller.recentOrders.isEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    children: [
                      Icon(Icons.receipt_long_outlined, size: 36, color: muted),
                      const SizedBox(height: 10),
                      Text(
                        s.t('no_transactions'),
                        style: TextStyle(fontWeight: FontWeight.w600, color: muted),
                      ),
                    ],
                  ),
                ),
              )
            else
              ...controller.recentOrders.take(6).map(
                    (order) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: _OrderRowCard(
                        order: order,
                        onTap: () => _openOrderTarget(context, order),
                      ),
                    ),
                  ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (controller.cartItemCount > 0)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 6),
                child: Row(
                  children: [
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(76, 52),
                      ),
                      onPressed: controller.clearCart,
                      child: const Text('Clear'),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: InkWell(
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => const CheckoutScreen(),
                            ),
                          );
                        },
                        borderRadius: BorderRadius.circular(14),
                        child: Container(
                          height: 52,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          decoration: BoxDecoration(
                            color: EfoyColors.emerald,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: Colors.white24,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  '${controller.cartItemCount}',
                                  style: const TextStyle(
                                    color: EfoyColors.surface,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  s.t('view_sale'),
                                  style: const TextStyle(
                                    color: EfoyColors.surface,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 15,
                                  ),
                                ),
                              ),
                              Text(
                                EtbFormatter.formatEtb(controller.cartSubtotalSantim),
                                style: const TextStyle(
                                  color: EfoyColors.surface,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 15,
                                ),
                              ),
                              const SizedBox(width: 4),
                              const Icon(Icons.chevron_right,
                                  color: EfoyColors.surface),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            _CashierBottomNav(
              walletLabel: s.t('my_wallet'),
              oneTimeSaleLabel: s.t('one_time_sale'),
              salesLabel: s.t('my_sales'),
              onWalletTap: () => _openWalletOrProfile(context, user),
              onOneTimeSaleTap: () => showOneTimeSaleDialog(context),
              onSalesTap: () {
                final myOrders = controller.recentOrders
                    .where((o) => o.cashierUserId == user.id)
                    .toList();
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => EmployeeSalesReportScreen(
                      titleOverride: s.t('my_sales'),
                      fullName: user.fullName,
                      roleLabel: user.role,
                      phone: user.phone ?? '',
                      isActive: user.status == 'ACTIVE',
                      orders: myOrders,
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  void _openWalletOrProfile(BuildContext context, UserProfile user) {
    if (user.isOwner && widget.isPushedFromOwner) {
      Navigator.of(context).pop();
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => user.isOwner
            ? const MobileSettingsScreen()
            : const CashierWalletScreen(),
      ),
    );
  }

  void _openProfileOrSettings(BuildContext context, UserProfile user) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => user.isOwner
            ? const MobileSettingsScreen()
            : const CashierProfileScreen(),
      ),
    );
  }

  void _openOrderTarget(BuildContext context, OrderModel order) {
    if (order.status == 'PAID') {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => ReceiptScreen(
            orderId: order.id,
          ),
        ),
      );
      return;
    }
    if (order.status == 'AWAITING_PAYMENT') {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => PaymentPendingScreen(
            order: order,
            providerCode: order.settledProviderCode ?? 'TELEBIRR',
          ),
        ),
      );
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => const TransactionHistoryScreen(),
      ),
    );
  }
}

class _BranchSelectorBar extends StatelessWidget {
  const _BranchSelectorBar({required this.controller});

  final AppController controller;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: BoxDecoration(
        color: EfoyColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: EfoyColors.border),
      ),
      child: Row(
        children: [
          const Icon(Icons.storefront_outlined, size: 18, color: EfoyColors.navy),
          const SizedBox(width: 10),
          Expanded(
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: controller.selectedBranch?.id,
                isDense: true,
                items: controller.branches
                    .map(
                      (b) => DropdownMenuItem(
                        value: b.id,
                        child: Text(
                          '${b.name} (${b.code})',
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (id) {
                  if (id == null) return;
                  final found = controller.branches.where((b) => b.id == id);
                  if (found.isNotEmpty) {
                    controller.selectBranch(found.first);
                  }
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CashierBottomNav extends StatelessWidget {
  const _CashierBottomNav({
    required this.walletLabel,
    required this.oneTimeSaleLabel,
    required this.salesLabel,
    required this.onWalletTap,
    required this.onOneTimeSaleTap,
    required this.onSalesTap,
  });

  final String walletLabel;
  final String oneTimeSaleLabel;
  final String salesLabel;
  final VoidCallback onWalletTap;
  final VoidCallback onOneTimeSaleTap;
  final VoidCallback onSalesTap;

  @override
  Widget build(BuildContext context) {
    final surf = EfoyColors.surfaceOf(context);
    final borderCol = EfoyColors.borderOf(context);
    final textCol = EfoyColors.textPrimaryOf(context);

    return Container(
      margin: const EdgeInsets.fromLTRB(12, 4, 12, 10),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: surf,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: borderCol),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              onTap: onWalletTap,
              borderRadius: BorderRadius.circular(18),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.account_balance_wallet_outlined,
                      size: 22,
                      color: EfoyColors.emerald,
                    ),
                    const SizedBox(height: 3),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        walletLabel,
                        maxLines: 1,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: textCol,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Expanded(
            child: InkWell(
              onTap: onOneTimeSaleTap,
              borderRadius: BorderRadius.circular(18),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 6),
                decoration: BoxDecoration(
                  color: EfoyColors.emerald,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.add_circle_outline_rounded,
                      size: 22,
                      color: Colors.white,
                    ),
                    const SizedBox(height: 3),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        oneTimeSaleLabel,
                        maxLines: 1,
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w800,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Expanded(
            child: InkWell(
              onTap: onSalesTap,
              borderRadius: BorderRadius.circular(18),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.trending_up_rounded,
                      size: 22,
                      color: EfoyColors.brandOf(context),
                    ),
                    const SizedBox(height: 3),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        salesLabel,
                        maxLines: 1,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: textCol,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderRowCard extends StatelessWidget {
  const _OrderRowCard({required this.order, required this.onTap});

  final OrderModel order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: EfoyColors.background,
                child: Icon(
                  order.settledProviderCode == 'CASH'
                      ? Icons.payments_outlined
                      : Icons.qr_code_2,
                  color: EfoyColors.navy,
                  size: 20,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      order.referenceCode,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                        color: EfoyColors.textPrimaryOf(context),
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${order.settledProviderCode ?? 'PENDING'} • ${order.items.length} item(s)',
                      style: TextStyle(
                        fontSize: 12,
                        color: EfoyColors.textSecondaryOf(context),
                      ),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    EtbFormatter.formatEtb(order.totalPayableSantim),
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                      color: EfoyColors.textPrimaryOf(context),
                    ),
                  ),
                  const SizedBox(height: 4),
                  OrderStatusPill(status: order.status),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
