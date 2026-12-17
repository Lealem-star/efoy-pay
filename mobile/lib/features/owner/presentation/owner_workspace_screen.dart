import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/pos_models.dart';
import '../../../data/models/wallet_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'cashier_credentials_dialog.dart';

/// SCREEN 14 — Owner Mobile Workspace (Overview, Cashiers & Tips, Settlements, Business Setup)
class OwnerWorkspaceScreen extends StatefulWidget {
  const OwnerWorkspaceScreen({super.key});

  @override
  State<OwnerWorkspaceScreen> createState() => _OwnerWorkspaceScreenState();
}

class _OwnerWorkspaceScreenState extends State<OwnerWorkspaceScreen> {
  WalletSummary? _businessWallet;
  List<TeamTipSummary> _teamTips = const [];
  List<StaffMember> _cashiers = const [];
  List<SettlementRecord> _settlements = const [];
  List<OrderModel> _orders = const [];
  MerchantProfile? _profile;

  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    final app = context.read<AppController>();
    if (app.user?.isOwner != true) {
      setState(() {
        _loading = false;
        _error = 'Forbidden: Owner role required';
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final results = await Future.wait([
        app.walletRepo.getBusinessWallet(),
        app.walletRepo.getTeamTips(),
        app.merchantRepo.listStaff(),
        app.merchantRepo.listSettlements(),
        app.posRepo.listOrders(limit: 25),
        app.merchantRepo.getProfile(),
      ]);

      if (mounted) {
        final orderPage = results[4]
            as ({List<OrderModel> items, int total, int page, int totalPages});
        setState(() {
          _businessWallet = results[0] as WalletSummary;
          _teamTips = results[1] as List<TeamTipSummary>;
          _cashiers = results[2] as List<StaffMember>;
          _settlements = results[3] as List<SettlementRecord>;
          _orders = orderPage.items;
          _profile = results[5] as MerchantProfile;
        });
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

  Future<void> _showInviteCashierDialog() async {
    final app = context.read<AppController>();
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    String? branchId = app.branches.isNotEmpty
        ? app.branches.first.id
        : null;
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            return AlertDialog(
              title: const Text('Add Cashier'),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (err != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Text(err!,
                            style: const TextStyle(
                                color: EfoyColors.danger, fontSize: 12.5)),
                      ),
                    TextField(
                      controller: nameCtrl,
                      decoration: const InputDecoration(labelText: 'Full Name'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration:
                          const InputDecoration(labelText: 'Phone (09...)'),
                    ),
                    const SizedBox(height: 12),
                    if (app.branches.isNotEmpty)
                      DropdownButtonFormField<String>(
                        initialValue: branchId,
                        decoration: const InputDecoration(labelText: 'Branch'),
                        items: app.branches
                            .map((b) => DropdownMenuItem(
                                value: b.id, child: Text(b.name)))
                            .toList(),
                        onChanged: (v) => setModalState(() => branchId = v),
                      ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: const Text('Cancel'),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(minimumSize: const Size(110, 42)),
                  onPressed: saving || branchId == null
                      ? null
                      : () async {
                          setModalState(() {
                            saving = true;
                            err = null;
                          });
                          try {
                            final created = await app.merchantRepo.createCashier(
                              fullName: nameCtrl.text,
                              phone: phoneCtrl.text,
                              branchId: branchId!,
                            );
                            if (ctx.mounted) Navigator.of(ctx).pop();
                            _loadAll();
                            final pin = created['initialPin'] as String?;
                            if (mounted && pin != null && pin.isNotEmpty) {
                              await showCashierCredentialsDialog(
                                context,
                                fullName: (created['fullName'] as String?) ?? nameCtrl.text.trim(),
                                phone: (created['phone'] as String?) ?? phoneCtrl.text.trim(),
                                initialPin: pin,
                                branchName: created['branchName'] as String?,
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
            );
          },
        );
      },
    );
  }

  Future<void> _showCreateBranchDialog() async {
    final nameCtrl = TextEditingController();
    final codeCtrl = TextEditingController();
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Create Branch'),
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
                decoration: const InputDecoration(labelText: 'Branch Name'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: codeCtrl,
                decoration:
                    const InputDecoration(labelText: 'Branch Code (e.g. BOLE)'),
              ),
            ],
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Cancel')),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(110, 42)),
              onPressed: saving
                  ? null
                  : () async {
                      setModalState(() {
                        saving = true;
                        err = null;
                      });
                      try {
                        final app = context.read<AppController>();
                        await app.merchantRepo.createBranch(
                          name: nameCtrl.text,
                          code: codeCtrl.text,
                        );
                        await app.refreshHomeData();
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        _loadAll();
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

  Future<void> _showAddCatalogItemDialog() async {
    final catNameCtrl = TextEditingController();
    final itemNameCtrl = TextEditingController();
    final priceCtrl = TextEditingController();
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Add Catalog Item'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (err != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text(err!,
                        style: const TextStyle(color: EfoyColors.danger)),
                  ),
                TextField(
                  controller: catNameCtrl,
                  decoration: const InputDecoration(
                      labelText: 'Category Name (existing or new)'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: itemNameCtrl,
                  decoration: const InputDecoration(labelText: 'Item Name'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: priceCtrl,
                  keyboardType:
                      const TextInputType.numberWithOptions(decimal: true),
                  decoration:
                      const InputDecoration(labelText: 'Price (ETB)'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Cancel')),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(110, 42)),
              onPressed: saving
                  ? null
                  : () async {
                      final santim =
                          EtbFormatter.tryParseEtbInputToSantim(priceCtrl.text);
                      if (santim == null ||
                          catNameCtrl.text.trim().isEmpty ||
                          itemNameCtrl.text.trim().isEmpty) {
                        setModalState(() =>
                            err = 'Category, item name, and valid ETB price required');
                        return;
                      }
                      setModalState(() {
                        saving = true;
                        err = null;
                      });
                      try {
                        final app = context.read<AppController>();
                        final catData = await app.merchantRepo
                            .getCatalog(
                                branchId: app.selectedBranch?.id);
                        final match = catData.categories.where((c) =>
                            c.name.toLowerCase() ==
                            catNameCtrl.text.trim().toLowerCase());
                        final catId = match.isNotEmpty
                            ? match.first.id
                            : (await app.merchantRepo
                                    .createCategory(catNameCtrl.text.trim()))
                                .id;
                        await app.merchantRepo.createCatalogItem(
                          categoryId: catId,
                          name: itemNameCtrl.text.trim(),
                          priceSantim: santim,
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                                content: Text('Catalog item created')),
                          );
                        }
                      } catch (e) {
                        setModalState(() {
                          saving = false;
                          err = AppController.formatError(e);
                        });
                      }
                    },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    final s = app.strings;

    if (app.user?.isOwner != true) {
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

    return DefaultTabController(
      length: 4,
      child: Scaffold(
        appBar: AppBar(
          title: Text(s.t('owner_title')),
          bottom: TabBar(
            isScrollable: EfoyResponsive.isCompactPhone(context),
            labelColor: EfoyColors.navy,
            indicatorColor: EfoyColors.gold,
            tabs: [
              Tab(text: s.t('overview')),
              Tab(text: s.t('cashiers')),
              Tab(text: s.t('settlements')),
              Tab(text: s.t('settings')),
            ],
          ),
        ),
        body: EfoyResponsiveContainer(
          maxWidth: 860,
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Padding(
                      padding: const EdgeInsets.all(16),
                      child: EfoyErrorBanner(
                        message: _error!,
                        onRetry: _loadAll,
                      ),
                    )
                  : TabBarView(
                      children: [
                        _buildOverviewTab(),
                        _buildCashiersTab(),
                        _buildSettlementsTab(),
                        _buildBusinessTab(),
                      ],
                    ),
        ),
      ),
    );
  }

  Widget _buildOverviewTab() {
    BigInt totalProceedsSantim = BigInt.zero;
    int paidCount = 0;
    for (final o in _orders) {
      if (o.status == 'PAID') {
        paidCount++;
        totalProceedsSantim += o.baseAmountSantim;
      }
    }

    return RefreshIndicator(
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: EfoyColors.navy,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Merchant Eligible Proceeds Wallet',
                  style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 12.5),
                ),
                const SizedBox(height: 6),
                Text(
                  EtbFormatter.formatEtb(
                    _businessWallet?.availableSantim ?? BigInt.zero,
                  ),
                  style: const TextStyle(
                    color: EfoyColors.gold,
                    fontSize: 28,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Recent Paid Proceeds: ${EtbFormatter.formatEtb(totalProceedsSantim)} ($paidCount paid orders)',
                  style: const TextStyle(color: Colors.white70, fontSize: 12.5),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Team Tip Transparency (Cashier-Owned)',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: EfoyColors.navy,
              fontSize: 15,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Tips below belong 100% to each cashier and are accounted separately from business revenue.',
            style: TextStyle(fontSize: 12, color: EfoyColors.textSecondary),
          ),
          const SizedBox(height: 10),
          if (_teamTips.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('No cashier tip accounts recorded yet.'),
              ),
            )
          else
            ..._teamTips.map(
              (t) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: ListTile(
                    title: Text(t.fullName,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text(
                      'Earned: ${EtbFormatter.formatEtb(t.totalTipsEarnedSantim)}',
                    ),
                    trailing: Text(
                      EtbFormatter.formatEtb(t.availableTipSantim),
                      style: const TextStyle(
                        color: EfoyColors.emeraldDark,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildCashiersTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        EfoyPrimaryButton(
          label: 'Invite / Add Cashier',
          icon: Icons.person_add_outlined,
          onPressed: _showInviteCashierDialog,
        ),
        const SizedBox(height: 14),
        if (_cashiers.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(20),
              child: Text('No cashiers assigned yet.'),
            ),
          )
        else
          ..._cashiers.map(
            (c) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  title: Text(c.fullName,
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    '${c.phone} • ${c.branches.map((b) => b.name).join(', ')}',
                  ),
                  trailing: OrderStatusPill(status: c.status),
                  onTap: () async {
                    if (c.status == 'ACTIVE' || c.status == 'INACTIVE') {
                      final nextStatus =
                          c.status == 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
                      await context.read<AppController>().merchantRepo.updateCashierStatus(
                        userId: c.id,
                        status: nextStatus,
                      );
                      _loadAll();
                    }
                  },
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildSettlementsTab() {
    return RefreshIndicator(
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_settlements.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Column(
                  children: [
                    Icon(Icons.account_balance_outlined,
                        size: 36, color: EfoyColors.textSecondary),
                    SizedBox(height: 10),
                    Text(
                      'No merchant settlement batches yet',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Settlement records appear here as provider clearing batches settle.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 12.5,
                        color: EfoyColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            )
          else
            ..._settlements.map(
              (s) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: ListTile(
                    title: Text(s.batchRef,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text('${s.providerName} • Gross ${EtbFormatter.formatEtb(s.grossSantim)}'),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          EtbFormatter.formatEtb(s.netSettledSantim),
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.emeraldDark,
                          ),
                        ),
                        const SizedBox(height: 4),
                        OrderStatusPill(status: s.status),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildBusinessTab() {
    final p = _profile;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (p != null)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        p.businessName,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: EfoyColors.navy,
                        ),
                      ),
                      OrderStatusPill(status: p.status),
                    ],
                  ),
                  const SizedBox(height: 6),
                  if (p.industryName != null)
                    Text('Industry: ${p.industryName}',
                        style: const TextStyle(color: EfoyColors.textSecondary)),
                  const Divider(height: 24),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Enable Cashier Digital Tipping'),
                    subtitle: const Text('Separated 100% from merchant revenue'),
                    value: p.tippingEnabled,
                    onChanged: (val) async {
                      final app = context.read<AppController>();
                      final updated = await app.merchantRepo
                          .updateProfile(tippingEnabled: val);
                      setState(() => _profile = updated);
                      await app.refreshHomeData(silent: true);
                    },
                  ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _showCreateBranchDialog,
                icon: const Icon(Icons.add_business_outlined),
                label: const Text('New Branch'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _showAddCatalogItemDialog,
                icon: const Icon(Icons.add_shopping_cart),
                label: const Text('Add Item'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
