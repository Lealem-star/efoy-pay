import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/pos_models.dart';
import '../../../data/models/wallet_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'mobile_settings_screen.dart';

/// SCREEN 13 — Cashier Profile & 100%-Separated Tip Wallet
class CashierProfileScreen extends StatefulWidget {
  const CashierProfileScreen({super.key});

  @override
  State<CashierProfileScreen> createState() => _CashierProfileScreenState();
}

class _CashierProfileScreenState extends State<CashierProfileScreen> {
  WalletSummary? _tipWallet;
  List<OrderModel> _tippedOrders = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final app = context.read<AppController>();
      final results = await Future.wait([
        app.walletRepo.getCashierTipWallet(),
        app.posRepo.listOrders(status: 'PAID', limit: 25),
      ]);
      if (mounted) {
        final wallet = results[0] as WalletSummary;
        final orderRes = results[1]
            as ({List<OrderModel> items, int total, int page, int totalPages});
        setState(() {
          _tipWallet = wallet;
          _tippedOrders = orderRes.items
              .where((o) => o.tipAmountSantim > BigInt.zero)
              .toList();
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

  Future<void> _showChangePinDialog() async {
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    String? dialogErr;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            return AlertDialog(
              title: Text(context.read<AppController>().strings.t('change_pin')),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (dialogErr != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        dialogErr!,
                        style: const TextStyle(color: EfoyColors.danger, fontSize: 12.5),
                      ),
                    ),
                  TextField(
                    controller: currentCtrl,
                    keyboardType: TextInputType.number,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Current PIN'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: newCtrl,
                    keyboardType: TextInputType.number,
                    obscureText: true,
                    decoration:
                        const InputDecoration(labelText: 'New PIN (4-10 digits)'),
                  ),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: Text(context.read<AppController>().strings.t('cancel')),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(minimumSize: const Size(110, 42)),
                  onPressed: saving
                      ? null
                      : () async {
                          if (!RegExp(r'^\d{4,10}$').hasMatch(newCtrl.text.trim())) {
                            setModalState(
                                () => dialogErr = 'New PIN must be 4-10 digits');
                            return;
                          }
                          setModalState(() => saving = true);
                          try {
                            await context.read<AppController>().authRepo.changePin(
                              currentPin: currentCtrl.text.trim(),
                              newPin: newCtrl.text.trim(),
                            );
                            if (ctx.mounted) Navigator.of(ctx).pop();
                            if (mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                    content: Text('PIN changed successfully')),
                              );
                            }
                          } catch (err) {
                            setModalState(() {
                              saving = false;
                              dialogErr = AppController.formatError(err);
                            });
                          }
                        },
                  child: const Text('Save'),
                ),
              ],
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<AppController>();
    final s = controller.strings;
    final user = controller.user!;
    final merchant = controller.merchant;
    final branch = controller.selectedBranch;

    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('profile_title')),
        actions: [
          IconButton(
            tooltip: s.t('settings'),
            icon: const Icon(Icons.tune_rounded),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => const MobileSettingsScreen(),
                ),
              );
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadData,
        child: EfoyResponsiveContainer(
          maxWidth: 640,
          child: ListView(
            padding: EdgeInsets.all(EfoyResponsive.horizontalPadding(context)),
            children: [
            if (_error != null) ...[
              EfoyErrorBanner(message: _error!, onRetry: _loadData),
              const SizedBox(height: 12),
            ],
            // Tip Wallet Card (mirrors MelaPays My Wallet screenshot)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [EfoyColors.emeraldDark, EfoyColors.emerald],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Cashier Tip Wallet (ETB)',
                    style: TextStyle(color: Color(0xFFD1FAE5), fontSize: 13),
                  ),
                  const SizedBox(height: 8),
                  _loading
                      ? const CircularProgressIndicator(color: EfoyColors.surface)
                      : Text(
                          EtbFormatter.formatEtb(
                            _tipWallet?.availableSantim ?? BigInt.zero,
                          ),
                          style: const TextStyle(
                            color: EfoyColors.surface,
                            fontSize: 30,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                  const SizedBox(height: 10),
                  Text(
                    'Total Earned: ${EtbFormatter.formatEtb(_tipWallet?.totalCreditedSantim ?? BigInt.zero)}',
                    style: const TextStyle(
                      color: Color(0xFFD1FAE5),
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: EfoyColors.emeraldSoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  const Icon(Icons.verified_outlined,
                      color: EfoyColors.emeraldDark, size: 18),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      s.t('cashier_tips_note'),
                      style: const TextStyle(
                        fontSize: 12,
                        color: EfoyColors.emeraldDark,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            OutlinedButton.icon(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      'Tip payouts activate once AddisPay live disbursement APIs are verified.',
                    ),
                  ),
                );
              },
              icon: const Icon(Icons.send_outlined),
              label: const Text('Withdraw Tips (Pending Gateway Verification)'),
            ),
            const SizedBox(height: 18),
            // Profile card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _ProfileLine('Name', user.fullName),
                    _ProfileLine('Role', user.role),
                    if (user.phone != null) _ProfileLine('Phone', user.phone!),
                    if (merchant != null)
                      _ProfileLine('Business', merchant.displayName),
                    if (branch != null)
                      _ProfileLine('Assigned Branch', '${branch.name} (${branch.code})'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            // Recent tip records
            Text(
              'Recent Tip Records',
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: EfoyColors.navy,
              ),
            ),
            const SizedBox(height: 8),
            if (_tippedOrders.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: Column(
                    children: [
                      Icon(Icons.history, size: 32, color: EfoyColors.textSecondary),
                      SizedBox(height: 8),
                      Text(
                        'No tip transactions recorded yet',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              )
            else
              ..._tippedOrders.map(
                (o) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: ListTile(
                      title: Text(o.referenceCode),
                      subtitle: Text(
                        o.createdAt.toLocal().toString().substring(0, 16),
                      ),
                      trailing: Text(
                        '+${EtbFormatter.formatEtb(o.tipAmountSantim)}',
                        style: const TextStyle(
                          color: EfoyColors.emeraldDark,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            const SizedBox(height: 18),
            OutlinedButton.icon(
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => const MobileSettingsScreen(),
                  ),
                );
              },
              icon: const Icon(Icons.tune_rounded),
              label: Text('${s.t('settings')} (Theme, Language & Lock)'),
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: _showChangePinDialog,
              icon: const Icon(Icons.pin_outlined),
              label: Text(s.t('change_pin')),
            ),
            const SizedBox(height: 10),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: EfoyColors.dangerSoft,
                foregroundColor: EfoyColors.danger,
              ),
              onPressed: () async {
                final nav = Navigator.of(context);
                await context.read<AppController>().logout();
                nav.popUntil((route) => route.isFirst);
              },
              icon: const Icon(Icons.logout),
              label: Text(s.t('logout')),
            ),
          ],
          ),
        ),
      ),
    );
  }
}

class _ProfileLine extends StatelessWidget {
  const _ProfileLine(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(color: EfoyColors.textSecondary, fontSize: 13),
          ),
          Text(
            value,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              color: EfoyColors.navy,
              fontSize: 13.5,
            ),
          ),
        ],
      ),
    );
  }
}
