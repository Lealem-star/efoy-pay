import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/theme/efoy_theme.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'payment_result_screen.dart';

/// SCREENS 08 & 09 — Customer Provider PIN Authorization Notice & Payment Pending Polling
class PaymentPendingScreen extends StatefulWidget {
  const PaymentPendingScreen({
    super.key,
    required this.order,
    required this.providerCode,
    this.channel = 'USSD_PUSH',
    this.customerPhone,
    this.triggerInitiation = true,
  });

  final OrderModel order;
  final String providerCode;
  final String channel;
  final String? customerPhone;
  final bool triggerInitiation;

  @override
  State<PaymentPendingScreen> createState() => _PaymentPendingScreenState();
}

class _PaymentPendingScreenState extends State<PaymentPendingScreen> {
  late OrderModel _order;
  bool _initiating = false;
  bool _polling = false;
  bool _cancelling = false;
  int _secondsRemaining = 90;
  Timer? _countdownTimer;
  Timer? _pollTimer;
  String? _statusMessage;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    if (widget.triggerInitiation) {
      _initiateDigital();
    } else {
      _startTimers();
    }
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    super.dispose();
  }

  void _startTimers() {
    _countdownTimer?.cancel();
    _pollTimer?.cancel();

    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_secondsRemaining <= 1) {
        timer.cancel();
        _pollTimer?.cancel();
        setState(() => _secondsRemaining = 0);
        return;
      }
      setState(() => _secondsRemaining--);
    });

    _pollTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      _checkOrderStatus(silent: true);
    });
  }

  Future<void> _initiateDigital() async {
    setState(() {
      _initiating = true;
      _statusMessage = null;
    });

    try {
      final app = context.read<AppController>();
      await app.posRepo.initiateDigitalPayment(
        orderId: _order.id,
        providerCode: widget.providerCode,
        channel: widget.channel,
        idempotencyKey: app.generateIdempotencyKey('dig'),
        customerPhone: widget.customerPhone,
      );
      if (mounted) {
        _startTimers();
      }
    } on ApiException catch (apiErr) {
      if (!mounted) return;
      if (apiErr.isProviderNotConfigured) {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => PaymentResultScreen(
              order: _order,
              outcome: PaymentOutcome.gatewayUnconfigured,
              providerCode: widget.providerCode,
              detailMessage: apiErr.message,
            ),
          ),
        );
        return;
      }
      setState(() => _statusMessage = apiErr.message);
    } catch (err) {
      if (mounted) {
        setState(() => _statusMessage = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _initiating = false);
      }
    }
  }

  Future<void> _checkOrderStatus({bool silent = false}) async {
    if (_polling) return;
    if (!silent) {
      setState(() => _polling = true);
    } else {
      _polling = true;
    }

    try {
      final app = context.read<AppController>();
      final latest = await app.posRepo.getOrderDetail(_order.id);
      if (!mounted) return;
      _order = latest;

      if (latest.status == 'PAID') {
        _countdownTimer?.cancel();
        _pollTimer?.cancel();
        await app.refreshHomeData(silent: true);
        if (!mounted) return;
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => PaymentResultScreen(
              order: latest,
              outcome: PaymentOutcome.successful,
              providerCode: latest.settledProviderCode ?? widget.providerCode,
            ),
          ),
        );
      } else if (latest.status == 'CANCELLED' || latest.status == 'EXPIRED') {
        _countdownTimer?.cancel();
        _pollTimer?.cancel();
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => PaymentResultScreen(
              order: latest,
              outcome: latest.status == 'EXPIRED'
                  ? PaymentOutcome.expired
                  : PaymentOutcome.cancelled,
              providerCode: widget.providerCode,
            ),
          ),
        );
      } else if (!silent) {
        setState(() {
          _statusMessage =
              'Order is still ${latest.status}. Wait for provider confirmation.';
        });
      }
    } catch (err) {
      if (!silent && mounted) {
        setState(() => _statusMessage = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _polling = false);
      } else {
        _polling = false;
      }
    }
  }

  Future<void> _cancelOrder() async {
    setState(() => _cancelling = true);
    try {
      final app = context.read<AppController>();
      final cancelled = await app.posRepo.cancelOrder(
        orderId: _order.id,
        reason: 'Cancelled by cashier from pending screen',
      );
      await app.refreshHomeData(silent: true);
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => PaymentResultScreen(
            order: cancelled,
            outcome: PaymentOutcome.cancelled,
            providerCode: widget.providerCode,
          ),
        ),
      );
    } catch (err) {
      if (mounted) {
        setState(() => _statusMessage = AppController.formatError(err));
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
    final mins = (_secondsRemaining ~/ 60).toString().padLeft(2, '0');
    final secs = (_secondsRemaining % 60).toString().padLeft(2, '0');

    return Scaffold(
      backgroundColor: EfoyColors.navy,
      appBar: AppBar(
        backgroundColor: EfoyColors.navy,
        foregroundColor: EfoyColors.surface,
        title: Text(
          s.t('pending_title'),
          style: const TextStyle(color: EfoyColors.surface),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_initiating)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 40),
                  child: Center(
                    child: CircularProgressIndicator(color: EfoyColors.gold),
                  ),
                )
              else ...[
                Container(
                  padding: const EdgeInsets.all(22),
                  decoration: BoxDecoration(
                    color: EfoyColors.navyLight,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: EfoyColors.gold.withValues(alpha: 0.4),
                    ),
                  ),
                  child: Column(
                    children: [
                      const CircleAvatar(
                        radius: 28,
                        backgroundColor: Color(0x33F2A900),
                        child: Icon(
                          Icons.phonelink_lock_rounded,
                          color: EfoyColors.gold,
                          size: 30,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Text(
                        EtbFormatter.formatEtb(_order.totalPayableSantim),
                        style: const TextStyle(
                          color: EfoyColors.surface,
                          fontSize: 28,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${widget.providerCode} • ${widget.channel}',
                        style: const TextStyle(
                          color: EfoyColors.gold,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 8),
                        decoration: BoxDecoration(
                          color: Colors.black26,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          'Expires in $mins:$secs',
                          style: const TextStyle(
                            color: EfoyColors.surface,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const Divider(color: Colors.white12, height: 28),
                      _DarkMetaRow(
                        label: s.t('tx_ref'),
                        value: _order.referenceCode,
                      ),
                      if (widget.customerPhone != null)
                        _DarkMetaRow(
                          label: s.t('masked_phone'),
                          value: PhoneUtils.maskEthiopian(widget.customerPhone!),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                // PIN security rule reminder (Screen 08)
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: EfoyColors.surface,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(Icons.verified_user_outlined,
                          color: EfoyColors.emerald, size: 22),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          s.t('pin_security_notice'),
                          style: const TextStyle(
                            fontSize: 12.5,
                            color: EfoyColors.textPrimary,
                            height: 1.4,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                if (_statusMessage != null) ...[
                  const SizedBox(height: 14),
                  EfoyErrorBanner(message: _statusMessage!),
                ],
                const SizedBox(height: 22),
                EfoyPrimaryButton(
                  label: s.t('check_status'),
                  loading: _polling,
                  backgroundColor: EfoyColors.gold,
                  foregroundColor: EfoyColors.navy,
                  icon: Icons.refresh_rounded,
                  onPressed: () => _checkOrderStatus(silent: false),
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: _cancelling ? null : _cancelOrder,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: EfoyColors.surface,
                    side: const BorderSide(color: Colors.white30),
                  ),
                  child: _cancelling
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: EfoyColors.surface),
                        )
                      : Text(s.t('cancel')),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _DarkMetaRow extends StatelessWidget {
  const _DarkMetaRow({required this.label, required this.value});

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
            style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12.5),
          ),
          Text(
            value,
            style: const TextStyle(
              color: EfoyColors.surface,
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}
