import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';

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
    this.customerAccount,
    this.triggerInitiation = true,
  });

  final OrderModel order;
  final String providerCode;
  final String channel;
  final String? customerPhone;
  final String? customerAccount;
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
  String? _checkoutUrl;
  String? _providerIntentRef;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    final activeAttempt = widget.order.activeDigitalAttempt;
    if (activeAttempt != null) {
      _checkoutUrl = activeAttempt.checkoutUrl;
      _providerIntentRef = activeAttempt.providerIntentRef;
      if (activeAttempt.expiresAt != null) {
        final diff = activeAttempt.expiresAt!.difference(DateTime.now()).inSeconds;
        if (diff > 0) _secondsRemaining = diff;
      }
    }
    if (widget.triggerInitiation && _checkoutUrl == null) {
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
      final res = await app.posRepo.initiateDigitalPayment(
        orderId: _order.id,
        providerCode: widget.providerCode,
        channel: widget.channel,
        idempotencyKey: app.generateIdempotencyKey('dig'),
        customerPhone: widget.customerPhone,
        customerAccount: widget.customerAccount,
      );
      if (!mounted) return;
      final status = res['status'] as String?;
      final orderStatus = res['orderStatus'] as String?;
      if (status == 'SUCCESSFUL' || orderStatus == 'PAID') {
        _countdownTimer?.cancel();
        _pollTimer?.cancel();
        OrderModel finalOrder = _order;
        try {
          finalOrder = await app.posRepo.getOrderDetail(_order.id);
        } catch (_) {}
        await app.refreshHomeData(silent: true);
        if (!mounted) return;
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => PaymentResultScreen(
              order: finalOrder,
              outcome: PaymentOutcome.successful,
              providerCode: finalOrder.settledProviderCode ?? widget.providerCode,
            ),
          ),
        );
        return;
      }

      final checkoutUrl =
          (res['checkoutUrl'] as String?) ?? (res['qrPayload'] as String?);
      final intentRef = res['providerIntentRef'] as String?;
      final expRaw = res['expiresAt'] as String?;
      final expDt = expRaw != null ? DateTime.tryParse(expRaw) : null;
      setState(() {
        _checkoutUrl = checkoutUrl;
        _providerIntentRef = intentRef;
        if (expDt != null) {
          final secs = expDt.difference(DateTime.now()).inSeconds;
          if (secs > 0) _secondsRemaining = secs;
        }
      });
      _startTimers();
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
      final latest = await app.posRepo.syncDigitalOrderStatus(_order.id);
      if (!mounted) return;
      _order = latest;
      final activeAttempt = latest.activeDigitalAttempt;
      if (activeAttempt?.checkoutUrl != null && _checkoutUrl == null) {
        _checkoutUrl = activeAttempt!.checkoutUrl;
        _providerIntentRef = activeAttempt.providerIntentRef;
      }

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
      } else {
        final failedAttempt = latest.paymentAttempts
            .where((a) =>
                a.channel != 'CASH' &&
                (a.status == 'FAILED' ||
                    a.status == 'EXPIRED' ||
                    a.status == 'CANCELLED'))
            .toList();
        if (failedAttempt.isNotEmpty && latest.activeDigitalAttempt == null) {
          _countdownTimer?.cancel();
          _pollTimer?.cancel();
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(
              builder: (_) => PaymentResultScreen(
                order: latest,
                outcome: failedAttempt.first.status == 'EXPIRED'
                    ? PaymentOutcome.expired
                    : failedAttempt.first.status == 'CANCELLED'
                        ? PaymentOutcome.cancelled
                        : PaymentOutcome.failed,
                providerCode: widget.providerCode,
              ),
            ),
          );
          return;
        }
        if (!silent) {
          setState(() {
            _statusMessage =
                'Order is still ${latest.status}. Wait for customer completion on AddisPay.';
          });
        }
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
                      if (_providerIntentRef != null)
                        _DarkMetaRow(
                          label: 'AddisPay Ref',
                          value: _providerIntentRef!.length > 14
                              ? '${_providerIntentRef!.substring(0, 14)}...'
                              : _providerIntentRef!,
                        ),
                      if (widget.customerPhone != null)
                        _DarkMetaRow(
                          label: s.t('masked_phone'),
                          value: PhoneUtils.maskEthiopian(widget.customerPhone!),
                        )
                      else if (widget.customerAccount != null)
                        _DarkMetaRow(
                          label: 'Customer Account',
                          value: _maskAccount(widget.customerAccount!),
                        ),
                    ],
                  ),
                ),
                if (widget.channel == 'USSD_PUSH' &&
                    (widget.customerAccount != null || widget.customerPhone != null)) ...[
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: EfoyColors.emeraldSoft,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.sms_outlined,
                          color: EfoyColors.emeraldDark,
                          size: 20,
                        ),
                        SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Waiting for customer PIN confirmation.',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: EfoyColors.emeraldDark,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                if (_checkoutUrl != null && _checkoutUrl!.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: EfoyColors.surface,
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Column(
                      children: [
                        const Text(
                          'Scan QR to Pay via AddisPay',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.navy,
                          ),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: EfoyColors.border),
                          ),
                          child: QrImageView(
                            data: _checkoutUrl!,
                            version: QrVersions.auto,
                            size: 196,
                            backgroundColor: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: () async {
                                  final app = context.read<AppController>();
                                  final messenger = ScaffoldMessenger.of(context);
                                  final ok = await app.shareService.openUrl(_checkoutUrl!);
                                  if (!ok && mounted) {
                                    await app.shareService.copyText(_checkoutUrl!);
                                    if (!mounted) return;
                                    messenger.showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                          'Browser unavailable; checkout link copied.',
                                        ),
                                      ),
                                    );
                                  }
                                },
                                icon: const Icon(Icons.open_in_new_rounded, size: 17),
                                label: const Text('Open Page'),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: () async {
                                  final app = context.read<AppController>();
                                  final messenger = ScaffoldMessenger.of(context);
                                  final msg =
                                      'Pay ${EtbFormatter.formatEtb(_order.totalPayableSantim)} for Efoy Pay Order ${_order.referenceCode}: $_checkoutUrl';
                                  final ok = await app.shareService.shareText(
                                    subject: 'Efoy Pay Payment Link',
                                    message: msg,
                                  );
                                  if (!ok && mounted) {
                                    await app.shareService.copyText(_checkoutUrl!);
                                    if (!mounted) return;
                                    messenger.showSnackBar(
                                      const SnackBar(
                                        content: Text('Payment link copied.'),
                                      ),
                                    );
                                  }
                                },
                                icon: const Icon(Icons.share_outlined, size: 17),
                                label: const Text('Share Link'),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        TextButton.icon(
                          onPressed: () async {
                            final app = context.read<AppController>();
                            final messenger = ScaffoldMessenger.of(context);
                            await app.shareService.copyText(_checkoutUrl!);
                            if (!mounted) return;
                            messenger.showSnackBar(
                              const SnackBar(
                                content: Text('Checkout link copied to clipboard.'),
                              ),
                            );
                          },
                          icon: const Icon(Icons.copy_rounded, size: 16),
                          label: const Text('Copy Checkout URL'),
                        ),
                      ],
                    ),
                  ),
                ],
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

String _maskAccount(String raw) {
  final clean = raw.replaceAll(RegExp(r'\s+'), '');
  if (clean.length <= 4) return '****';
  return '****${clean.substring(clean.length - 4)}';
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
