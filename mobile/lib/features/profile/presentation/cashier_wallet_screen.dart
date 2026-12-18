import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../data/models/pos_models.dart';
import '../../../data/models/wallet_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// Cashier My Wallet — 100%-separated tip balance, B2C tip withdrawals, and recent tip records.
class CashierWalletScreen extends StatefulWidget {
  const CashierWalletScreen({super.key});

  @override
  State<CashierWalletScreen> createState() => _CashierWalletScreenState();
}

class _CashierWalletScreenState extends State<CashierWalletScreen> {
  WalletSummary? _tipWallet;
  List<OrderModel> _tippedOrders = const [];
  List<TipWithdrawalModel> _withdrawals = const [];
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
      final walletFuture = app.walletRepo.getCashierTipWallet();
      final ordersFuture = app.posRepo.listOrders(status: 'PAID', limit: 25);
      final withdrawalsFuture = app.walletRepo
          .getCashierWithdrawals()
          .catchError((_) => const <TipWithdrawalModel>[]);

      final wallet = await walletFuture;
      final orderRes = await ordersFuture;
      final withdrawals = await withdrawalsFuture;

      if (mounted) {
        setState(() {
          _tipWallet = wallet;
          _tippedOrders = orderRes.items
              .where((o) => o.tipAmountSantim > BigInt.zero)
              .toList();
          _withdrawals = withdrawals;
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

  Future<void> _showWithdrawSheet() async {
    final app = context.read<AppController>();
    final availableSantim = _tipWallet?.availableSantim ?? BigInt.zero;
    final phoneCtrl = TextEditingController(
      text: app.user?.phone ?? '',
    );
    final amountCtrl = TextEditingController(
      text: availableSantim > BigInt.zero
          ? EtbFormatter.formatAmount(availableSantim).replaceAll(',', '')
          : '',
    );

    String destinationType = 'TELEBIRR';
    String? sheetError;
    bool submitting = false;

    final result = await showModalBottomSheet<TipWithdrawalModel>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final bottomInset = MediaQuery.of(ctx).viewInsets.bottom;
            final hasBalance = availableSantim > BigInt.zero;

            return Padding(
              padding: EdgeInsets.fromLTRB(20, 18, 20, 20 + bottomInset),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        const Expanded(
                          child: Text(
                            'Withdraw Tips',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: EfoyColors.navy,
                            ),
                          ),
                        ),
                        IconButton(
                          onPressed: submitting
                              ? null
                              : () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: EfoyColors.emeraldSoft,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text(
                            'Available Tip Balance',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: EfoyColors.emeraldDark,
                            ),
                          ),
                          Text(
                            EtbFormatter.formatEtb(availableSantim),
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: EfoyColors.emeraldDark,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (!hasBalance) ...[
                      const SizedBox(height: 10),
                      const EfoyErrorBanner(
                        message: 'Available tip balance is 0.00 ETB.',
                      ),
                    ],
                    if (sheetError != null) ...[
                      const SizedBox(height: 10),
                      EfoyErrorBanner(message: sheetError!),
                    ],
                    const SizedBox(height: 14),
                    const Text(
                      'Payout Wallet',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: EfoyColors.navy,
                      ),
                    ),
                    const SizedBox(height: 8),
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(
                          value: 'TELEBIRR',
                          label: Text('Telebirr'),
                          icon: Icon(Icons.phone_android_rounded),
                        ),
                        ButtonSegment(
                          value: 'CBE_BIRR',
                          label: Text('CBE Birr'),
                          icon: Icon(Icons.account_balance_wallet_outlined),
                        ),
                      ],
                      selected: {destinationType},
                      onSelectionChanged: submitting
                          ? null
                          : (sel) => setModalState(() {
                                destinationType = sel.first;
                              }),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      enabled: !submitting,
                      decoration: const InputDecoration(
                        labelText: 'Destination Phone (+251)',
                        hintText: '09xxxxxxxx or 07xxxxxxxx',
                        prefixIcon: Icon(Icons.phone_outlined),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: amountCtrl,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      enabled: !submitting,
                      decoration: InputDecoration(
                        labelText: 'Amount (ETB)',
                        hintText: '0.00',
                        prefixIcon: const Icon(Icons.payments_outlined),
                        suffixIcon: hasBalance
                            ? TextButton(
                                onPressed: submitting
                                    ? null
                                    : () {
                                        amountCtrl.text =
                                            EtbFormatter.formatAmount(
                                                    availableSantim)
                                                .replaceAll(',', '');
                                      },
                                child: const Text('MAX'),
                              )
                            : null,
                      ),
                    ),
                    const SizedBox(height: 18),
                    ElevatedButton.icon(
                      onPressed: (!hasBalance || submitting)
                          ? null
                          : () async {
                              final normalizedPhone =
                                  PhoneUtils.normalizeEthiopian(phoneCtrl.text);
                              if (normalizedPhone == null) {
                                setModalState(() => sheetError =
                                    'Enter a valid Ethiopian phone number (09... / 07... / +251...).');
                                return;
                              }
                              final requestedSantim =
                                  EtbFormatter.tryParseEtbInputToSantim(
                                          amountCtrl.text) ??
                                      BigInt.zero;
                              if (requestedSantim <= BigInt.zero) {
                                setModalState(() => sheetError =
                                    'Enter a positive withdrawal amount in ETB.');
                                return;
                              }
                              if (requestedSantim > availableSantim) {
                                setModalState(() => sheetError =
                                    'Requested amount exceeds your available tip balance.');
                                return;
                              }

                              setModalState(() {
                                submitting = true;
                                sheetError = null;
                              });

                              try {
                                final res = await app.walletRepo
                                    .withdrawCashierTips(
                                  destinationType: destinationType,
                                  destinationAccount: normalizedPhone,
                                  amountSantim: requestedSantim,
                                  idempotencyKey:
                                      app.generateIdempotencyKey('tipwd'),
                                );
                                if (ctx.mounted) {
                                  Navigator.of(ctx).pop(res.withdrawal);
                                }
                              } catch (err) {
                                setModalState(() {
                                  submitting = false;
                                  sheetError = AppController.formatError(err);
                                });
                              }
                            },
                      icon: submitting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: EfoyColors.surface,
                              ),
                            )
                          : const Icon(Icons.send_rounded),
                      label: Text(
                        submitting
                            ? 'Sending Payout...'
                            : 'Withdraw via AddisPay',
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );

    if (result != null && mounted) {
      await _loadData();
      if (!mounted) return;
      final label = result.status == 'COMPLETED'
          ? 'Tip withdrawal of ${EtbFormatter.formatEtb(result.amountSantim)} sent to ${result.destinationAccount}.'
          : 'Tip withdrawal submitted (${result.status}).';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(label),
          backgroundColor: EfoyColors.emeraldDark,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<AppController>();
    final s = controller.strings;

    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('my_wallet')),
      ),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          onRefresh: _loadData,
          child: EfoyResponsiveContainer(
            maxWidth: 640,
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                EfoyResponsive.horizontalPadding(context),
                16,
                EfoyResponsive.horizontalPadding(context),
                28,
              ),
              children: [
                if (_error != null) ...[
                  EfoyErrorBanner(message: _error!, onRetry: _loadData),
                  const SizedBox(height: 12),
                ],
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
                        style:
                            TextStyle(color: Color(0xFFD1FAE5), fontSize: 13),
                      ),
                      const SizedBox(height: 8),
                      _loading
                          ? const CircularProgressIndicator(
                              color: EfoyColors.surface)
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
                const SizedBox(height: 14),
                ElevatedButton.icon(
                  onPressed: _loading ? null : _showWithdrawSheet,
                  icon: const Icon(Icons.send_rounded),
                  label: const Text('Withdraw Tips'),
                ),
                if (_withdrawals.isNotEmpty) ...[
                  const SizedBox(height: 20),
                  const Text(
                    'Recent Tip Withdrawals',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: EfoyColors.navy,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ..._withdrawals.map(
                    (w) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Card(
                        child: ListTile(
                          leading: Icon(
                            w.status == 'COMPLETED'
                                ? Icons.check_circle_outline
                                : w.status == 'FAILED'
                                    ? Icons.error_outline
                                    : Icons.schedule,
                            color: w.status == 'COMPLETED'
                                ? EfoyColors.emerald
                                : w.status == 'FAILED'
                                    ? EfoyColors.danger
                                    : EfoyColors.warning,
                          ),
                          title: Text(
                            '${w.destinationType} • ${w.destinationAccount}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          subtitle: Text(
                            '${w.requestedAt.toLocal().toString().substring(0, 16)} • ${w.status}',
                          ),
                          trailing: Text(
                            '-${EtbFormatter.formatEtb(w.amountSantim)}',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: w.status == 'FAILED'
                                  ? EfoyColors.textSecondary
                                  : EfoyColors.navy,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 20),
                const Text(
                  'Recent Tip Records',
                  style: TextStyle(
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
                          Icon(Icons.history,
                              size: 32, color: EfoyColors.textSecondary),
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
              ],
            ),
          ),
        ),
      ),
    );
  }
}
