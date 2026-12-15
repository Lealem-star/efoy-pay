import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'receipt_screen.dart';

enum PaymentOutcome {
  successful,
  failed,
  cancelled,
  expired,
  pending,
  gatewayUnconfigured,
}

/// SCREEN 10 — Payment Result Screen (All Authoritative States)
class PaymentResultScreen extends StatefulWidget {
  const PaymentResultScreen({
    super.key,
    required this.order,
    required this.outcome,
    required this.providerCode,
    this.detailMessage,
  });

  final OrderModel order;
  final PaymentOutcome outcome;
  final String providerCode;
  final String? detailMessage;

  @override
  State<PaymentResultScreen> createState() => _PaymentResultScreenState();
}

class _PaymentResultScreenState extends State<PaymentResultScreen> {
  bool _cancelling = false;
  String? _error;

  Future<void> _cancelAndReturn() async {
    setState(() {
      _cancelling = true;
      _error = null;
    });
    try {
      final app = context.read<AppController>();
      await app.posRepo.cancelOrder(
        orderId: widget.order.id,
        reason: 'Cancelled after unconfigured or incomplete digital payment',
      );
      await app.refreshHomeData(silent: true);
      if (mounted) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _cancelling = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppController>().strings;

    final (
      title,
      subtitle,
      icon,
      bgColor,
      accentColor,
    ) = switch (widget.outcome) {
      PaymentOutcome.successful => (
          s.t('result_success'),
          'Transaction verified and recorded in the Efoy Pay ledger.',
          Icons.check_circle_rounded,
          EfoyColors.emeraldSoft,
          EfoyColors.emerald,
        ),
      PaymentOutcome.failed => (
          s.t('result_failed'),
          widget.detailMessage ??
              'Provider declined or failed to confirm payment. Do not hand over goods.',
          Icons.error_rounded,
          EfoyColors.dangerSoft,
          EfoyColors.danger,
        ),
      PaymentOutcome.cancelled => (
          s.t('result_cancelled'),
          widget.detailMessage ?? 'This order was cancelled before completion.',
          Icons.cancel_rounded,
          EfoyColors.dangerSoft,
          EfoyColors.danger,
        ),
      PaymentOutcome.expired => (
          s.t('result_expired'),
          'The authorization window expired before customer confirmation.',
          Icons.timer_off_rounded,
          EfoyColors.warningSoft,
          EfoyColors.warning,
        ),
      PaymentOutcome.pending => (
          s.t('result_pending'),
          'Awaiting authoritative confirmation from the payment provider.',
          Icons.hourglass_top_rounded,
          EfoyColors.warningSoft,
          EfoyColors.warning,
        ),
      PaymentOutcome.gatewayUnconfigured => (
          s.t('result_unconfigured'),
          widget.detailMessage ??
              'AddisPay live API credentials are not configured yet. No payment was collected; cancel this awaiting order or use Cash POS.',
          Icons.settings_ethernet_rounded,
          EfoyColors.warningSoft,
          EfoyColors.warning,
        ),
    };

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    children: [
                      CircleAvatar(
                        radius: 34,
                        backgroundColor: bgColor,
                        child: Icon(icon, size: 38, color: accentColor),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        title,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: EfoyColors.navy,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        subtitle,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 13.5,
                          color: EfoyColors.textSecondary,
                          height: 1.45,
                        ),
                      ),
                      const Divider(height: 28),
                      _SummaryRow('Reference', widget.order.referenceCode),
                      _SummaryRow('Method', widget.providerCode),
                      _SummaryRow(
                        'Amount',
                        EtbFormatter.formatEtb(widget.order.totalPayableSantim),
                      ),
                    ],
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 14),
                EfoyErrorBanner(message: _error!),
              ],
              const Spacer(),
              if (widget.outcome == PaymentOutcome.successful) ...[
                EfoyPrimaryButton(
                  label: s.t('view_receipt'),
                  backgroundColor: EfoyColors.emerald,
                  icon: Icons.receipt_long_rounded,
                  onPressed: () {
                    Navigator.of(context).pushReplacement(
                      MaterialPageRoute(
                        builder: (_) => ReceiptScreen(
                          orderId: widget.order.id,
                        ),
                      ),
                    );
                  },
                ),
                const SizedBox(height: 10),
              ],
              if (widget.outcome == PaymentOutcome.gatewayUnconfigured &&
                  widget.order.status == 'AWAITING_PAYMENT') ...[
                EfoyPrimaryButton(
                  label: 'Cancel Awaiting Order & Return to POS',
                  loading: _cancelling,
                  backgroundColor: EfoyColors.navy,
                  onPressed: _cancelAndReturn,
                ),
                const SizedBox(height: 10),
              ],
              OutlinedButton(
                onPressed: () {
                  Navigator.of(context).popUntil((route) => route.isFirst);
                },
                child: Text(s.t('back_to_pos')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SummaryRow extends StatelessWidget {
  const _SummaryRow(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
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
