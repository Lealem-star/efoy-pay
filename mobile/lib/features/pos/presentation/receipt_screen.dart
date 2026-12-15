import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// SCREEN 11 — Digital Receipt
class ReceiptScreen extends StatefulWidget {
  const ReceiptScreen({
    super.key,
    required this.orderId,
  });

  final String orderId;

  @override
  State<ReceiptScreen> createState() => _ReceiptScreenState();
}

class _ReceiptScreenState extends State<ReceiptScreen> {
  ReceiptModel? _receipt;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadReceipt();
  }

  Future<void> _loadReceipt() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<AppController>().posRepo.getReceipt(widget.orderId);
      if (mounted) {
        setState(() => _receipt = res);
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

  Future<void> _copyReceiptSummary(ReceiptModel r) async {
    final text = 'Efoy Pay Digital Receipt\n'
        'Ref: ${r.receiptNumber}\n'
        'Business: ${r.merchantName} (${r.branchName})\n'
        'Cashier: ${r.cashierName}\n'
        'Method: ${r.paymentMethod}\n'
        'Total Paid: ${EtbFormatter.formatEtb(r.totalPaidSantim)}';
    await Clipboard.setData(ClipboardData(text: text));
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Receipt summary copied to clipboard')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppController>().strings;

    return Scaffold(
      appBar: AppBar(title: Text(s.t('receipt_title'))),
      body: SafeArea(
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? Padding(
                    padding: const EdgeInsets.all(20),
                    child: EfoyErrorBanner(
                      message: _error!,
                      onRetry: _loadReceipt,
                    ),
                  )
                : _receipt == null
                    ? const SizedBox.shrink()
                    : EfoyResponsiveContainer(
                        maxWidth: 560,
                        child: ListView(
                          padding: EdgeInsets.all(
                            EfoyResponsive.horizontalPadding(context),
                          ),
                          children: [
                          Card(
                            child: Padding(
                              padding: const EdgeInsets.all(20),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  const Center(child: EfoyLogoMark(size: 46)),
                                  const SizedBox(height: 12),
                                  Text(
                                    _receipt!.merchantName,
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(
                                      fontSize: 19,
                                      fontWeight: FontWeight.w800,
                                      color: EfoyColors.navy,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '${_receipt!.branchName} (${_receipt!.branchCode})',
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(
                                      color: EfoyColors.textSecondary,
                                      fontSize: 13,
                                    ),
                                  ),
                                  if (_receipt!.merchantTin != null)
                                    Text(
                                      'TIN: ${_receipt!.merchantTin}',
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(
                                        color: EfoyColors.textSecondary,
                                        fontSize: 12,
                                      ),
                                    ),
                                  const SizedBox(height: 12),
                                  const Center(child: OrderStatusPill(status: 'PAID')),
                                  const Divider(height: 26),
                                  _ReceiptRow('Receipt Ref', _receipt!.receiptNumber),
                                  _ReceiptRow('Order #', '#${_receipt!.orderNumber}'),
                                  _ReceiptRow('Cashier', _receipt!.cashierName),
                                  _ReceiptRow('Method', _receipt!.paymentMethod),
                                  if (_receipt!.paidAt != null)
                                    _ReceiptRow(
                                      'Paid At',
                                      _receipt!.paidAt!
                                          .toLocal()
                                          .toString()
                                          .substring(0, 16),
                                    ),
                                  const Divider(height: 24),
                                  const Text(
                                    'Items',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w800,
                                      color: EfoyColors.navy,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  ..._receipt!.items.map(
                                    (item) => Padding(
                                      padding: const EdgeInsets.symmetric(vertical: 4),
                                      child: Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.spaceBetween,
                                        children: [
                                          Expanded(
                                            child: Text(
                                              '${item.quantity}x ${item.itemName}',
                                              style: const TextStyle(fontSize: 13.5),
                                            ),
                                          ),
                                          Text(
                                            EtbFormatter.formatEtb(
                                                item.lineTotalSantim),
                                            style: const TextStyle(
                                                fontWeight: FontWeight.w600),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  const Divider(height: 24),
                                  _ReceiptRow(
                                    s.t('subtotal'),
                                    EtbFormatter.formatEtb(_receipt!.subtotalSantim),
                                  ),
                                  if (_receipt!.discountSantim > BigInt.zero)
                                    _ReceiptRow(
                                      s.t('discount'),
                                      '-${EtbFormatter.formatEtb(_receipt!.discountSantim)}',
                                    ),
                                  if (_receipt!.taxSantim > BigInt.zero)
                                    _ReceiptRow(
                                      s.t('tax'),
                                      EtbFormatter.formatEtb(_receipt!.taxSantim),
                                    ),
                                  _ReceiptRow(
                                    s.t('platform_fee'),
                                    EtbFormatter.formatEtb(_receipt!.feeAmountSantim),
                                  ),
                                  if (_receipt!.tipAmountSantim > BigInt.zero)
                                    _ReceiptRow(
                                      s.t('tip_optional'),
                                      EtbFormatter.formatEtb(_receipt!.tipAmountSantim),
                                    ),
                                  const Divider(height: 22),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      const Text(
                                        'Total Paid',
                                        style: TextStyle(
                                          fontSize: 16,
                                          fontWeight: FontWeight.w800,
                                          color: EfoyColors.navy,
                                        ),
                                      ),
                                      Text(
                                        EtbFormatter.formatEtb(
                                            _receipt!.totalPaidSantim),
                                        style: const TextStyle(
                                          fontSize: 18,
                                          fontWeight: FontWeight.w800,
                                          color: EfoyColors.emeraldDark,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),
                          EfoyPrimaryButton(
                            label: s.t('copy_ref'),
                            icon: Icons.copy_rounded,
                            onPressed: () => _copyReceiptSummary(_receipt!),
                          ),
                          const SizedBox(height: 10),
                          OutlinedButton(
                            onPressed: () => Navigator.of(context)
                                .popUntil((route) => route.isFirst),
                            child: Text(s.t('back_to_pos')),
                          ),
                        ],
                        ),
                      ),
      ),
    );
  }
}

class _ReceiptRow extends StatelessWidget {
  const _ReceiptRow(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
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
              fontWeight: FontWeight.w600,
              color: EfoyColors.textPrimary,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}
