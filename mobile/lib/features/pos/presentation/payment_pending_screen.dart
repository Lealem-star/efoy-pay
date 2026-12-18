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

/// SCREENS 08 & 09 — Digital QR Display, Request-to-Pay Prompt & Polling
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
  static const Color _darkBg = Color(0xFF0A1622);
  static const Color _darkCard = Color(0xFF111E2D);
  static const Color _darkSheet = Color(0xFF16202E);

  late OrderModel _order;
  late String _activeProviderCode;
  late String _activeChannel;
  String? _customerPhone;
  String? _customerAccount;

  bool _initiating = false;
  bool _polling = false;
  bool _cancelling = false;
  int _secondsRemaining = 600;
  Timer? _countdownTimer;
  Timer? _pollTimer;
  String? _statusMessage;
  String? _checkoutUrl;
  String? _providerIntentRef;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    _activeProviderCode = widget.providerCode;
    _activeChannel = widget.channel;
    _customerPhone = widget.customerPhone;
    _customerAccount = widget.customerAccount;
    _secondsRemaining = widget.channel == 'QR' ? 600 : 90;

    final activeAttempt = widget.order.activeDigitalAttempt;
    if (activeAttempt != null) {
      _checkoutUrl = activeAttempt.checkoutUrl;
      _providerIntentRef = activeAttempt.providerIntentRef;
      if (activeAttempt.channel.isNotEmpty) {
        _activeChannel = activeAttempt.channel;
      }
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
        providerCode: _activeProviderCode,
        channel: _activeChannel,
        idempotencyKey: app.generateIdempotencyKey('dig'),
        customerPhone: _customerPhone,
        customerAccount: _customerAccount,
      );
      if (!mounted) return;

      final status = res['status'] as String?;
      final orderStatus = res['orderStatus'] as String?;
      if (status == 'SUCCESSFUL' || orderStatus == 'PAID') {
        await _navigatePaid(app);
        return;
      }

      _applyPendingResponse(res);
      _startTimers();
    } on ApiException catch (apiErr) {
      if (!mounted) return;
      if (apiErr.isProviderNotConfigured) {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => PaymentResultScreen(
              order: _order,
              outcome: PaymentOutcome.gatewayUnconfigured,
              providerCode: _activeProviderCode,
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

  void _applyPendingResponse(Map<String, dynamic> res) {
    final checkoutUrl =
        (res['checkoutUrl'] as String?) ?? (res['qrPayload'] as String?);
    final intentRef = res['providerIntentRef'] as String?;
    final expRaw = res['expiresAt'] as String?;
    final expDt = expRaw != null ? DateTime.tryParse(expRaw) : null;
    final totalRaw = res['totalPayableSantim'];
    final updatedTotal = totalRaw != null
        ? EtbFormatter.parseSantim(totalRaw)
        : _order.totalPayableSantim;

    setState(() {
      _checkoutUrl = checkoutUrl;
      _providerIntentRef = intentRef;
      if (expDt != null) {
        final secs = expDt.difference(DateTime.now()).inSeconds;
        if (secs > 0) _secondsRemaining = secs;
      }
      if (updatedTotal != _order.totalPayableSantim) {
        _order = _orderWithTotal(
          _order,
          totalPayableSantim: updatedTotal,
          feeAmountSantim: res['feeAmountSantim'] != null
              ? EtbFormatter.parseSantim(res['feeAmountSantim'])
              : _order.feeAmountSantim,
          tipAmountSantim: res['tipAmountSantim'] != null
              ? EtbFormatter.parseSantim(res['tipAmountSantim'])
              : _order.tipAmountSantim,
        );
      }
    });
  }

  Future<void> _navigatePaid(AppController app, [OrderModel? resolved]) async {
    _countdownTimer?.cancel();
    _pollTimer?.cancel();
    OrderModel finalOrder = resolved ?? _order;
    if (resolved == null) {
      try {
        finalOrder = await app.posRepo.getOrderDetail(_order.id);
      } catch (_) {}
    }
    await app.refreshHomeData(silent: true);
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => PaymentResultScreen(
          order: finalOrder,
          outcome: PaymentOutcome.successful,
          providerCode: finalOrder.settledProviderCode ?? _activeProviderCode,
        ),
      ),
    );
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
        await _navigatePaid(app, latest);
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
              providerCode: _activeProviderCode,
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
                providerCode: _activeProviderCode,
              ),
            ),
          );
          return;
        }
        if (!silent) {
          setState(() {
            _statusMessage =
                'Waiting for customer confirmation (${latest.status}).';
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
            providerCode: _activeProviderCode,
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

  Future<void> _openSendPromptSheet() async {
    final app = context.read<AppController>();
    final digitalProviders = app.providers
        .where((p) => p.code != 'CASH')
        .toList();
    final providers = digitalProviders.isNotEmpty
        ? digitalProviders
        : const [
            PaymentProviderInfo(
              code: 'TELEBIRR',
              name: 'Telebirr',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: true,
              availabilityReason: 'Active',
            ),
            PaymentProviderInfo(
              code: 'CBE_BIRR',
              name: 'CBE Birr',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: true,
              availabilityReason: 'Active',
            ),
            PaymentProviderInfo(
              code: 'MPESA',
              name: 'M-Pesa',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: true,
              availabilityReason: 'Active',
            ),
            PaymentProviderInfo(
              code: 'AWASH',
              name: 'Awash',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: true,
              availabilityReason: 'Active',
            ),
          ];

    String selectedCode = providers.any((p) => p.code == _activeProviderCode)
        ? _activeProviderCode
        : providers.first.code;
    final accountCtrl = TextEditingController(
      text: _customerAccount ?? _customerPhone ?? '',
    );
    final tipCtrl = TextEditingController(
      text: _order.tipAmountSantim > BigInt.zero
          ? (double.parse(_order.tipAmountSantim.toString()) / 100)
              .toStringAsFixed(2)
          : '',
    );
    final tippingEnabled = app.merchant?.tippingEnabled ?? false;
    final baseDisplaySantim = _order.totalPayableSantim - _order.tipAmountSantim;
    bool sending = false;
    String? sheetError;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: _darkSheet,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (modalCtx, setModalState) {
            Future<void> submitPrompt() async {
              final raw = accountCtrl.text.trim();
              final normPhone = PhoneUtils.normalizeEthiopian(raw);
              String? normAccount;
              if (normPhone != null) {
                normAccount = normPhone;
              } else {
                final compact = raw.replaceAll(RegExp(r'[\s-]+'), '');
                if (!RegExp(r'^[A-Za-z0-9]{6,24}$').hasMatch(compact)) {
                  setModalState(() {
                    sheetError =
                        'Enter Ethiopian phone (09/07) or bank account (6-24 chars).';
                  });
                  return;
                }
                normAccount = compact;
              }

              BigInt? tipSantim;
              if (tippingEnabled) {
                final rawTip = tipCtrl.text.trim();
                if (rawTip.isNotEmpty) {
                  final parsed = EtbFormatter.tryParseEtbInputToSantim(
                    rawTip,
                    allowZero: true,
                  );
                  if (parsed == null) {
                    setModalState(() {
                      sheetError = 'Enter a valid tip amount (0.00 or higher).';
                    });
                    return;
                  }
                  tipSantim = parsed;
                } else {
                  tipSantim = BigInt.zero;
                }
              }

              setModalState(() {
                sending = true;
                sheetError = null;
              });

              try {
                final res = await app.posRepo.initiateDigitalPayment(
                  orderId: _order.id,
                  providerCode: selectedCode,
                  channel: 'USSD_PUSH',
                  idempotencyKey: app.generateIdempotencyKey('push'),
                  customerPhone: normPhone,
                  customerAccount: normAccount,
                  tipAmountSantim: tipSantim,
                );
                if (!mounted) return;
                final status = res['status'] as String?;
                final orderStatus = res['orderStatus'] as String?;

                if (status == 'SUCCESSFUL' || orderStatus == 'PAID') {
                  if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
                  await _navigatePaid(app);
                  return;
                }

                OrderModel? refreshedOrder;
                try {
                  refreshedOrder = await app.posRepo.getOrderDetail(_order.id);
                } catch (_) {}

                if (!mounted) return;
                setState(() {
                  _activeProviderCode = selectedCode;
                  _activeChannel = 'USSD_PUSH';
                  _customerPhone = normPhone;
                  _customerAccount = normAccount;
                  _statusMessage = null;
                  if (refreshedOrder != null) {
                    _order = refreshedOrder;
                  } else if (tipSantim != null) {
                    _order = _orderWithTotal(
                      _order,
                      tipAmountSantim: tipSantim,
                      totalPayableSantim: res['totalPayableSantim'] != null
                          ? EtbFormatter.parseSantim(res['totalPayableSantim'])
                          : baseDisplaySantim + tipSantim,
                    );
                  }
                });
                _applyPendingResponse(res);
                _startTimers();
                if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
              } on ApiException catch (apiErr) {
                if (!mounted) return;
                if (apiErr.isProviderNotConfigured) {
                  if (sheetCtx.mounted) Navigator.of(sheetCtx).pop();
                  Navigator.of(context).pushReplacement(
                    MaterialPageRoute(
                      builder: (_) => PaymentResultScreen(
                        order: _order,
                        outcome: PaymentOutcome.gatewayUnconfigured,
                        providerCode: selectedCode,
                        detailMessage: apiErr.message,
                      ),
                    ),
                  );
                  return;
                }
                if (modalCtx.mounted) {
                  setModalState(() {
                    sending = false;
                    sheetError = apiErr.message;
                  });
                }
              } catch (err) {
                if (modalCtx.mounted) {
                  setModalState(() {
                    sending = false;
                    sheetError = AppController.formatError(err);
                  });
                }
              }
            }

            return SafeArea(
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                  20,
                  14,
                  20,
                  MediaQuery.viewInsetsOf(sheetCtx).bottom + 20,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: Colors.white24,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      "Customer can't scan? Send payment prompt",
                      style: TextStyle(
                        color: EfoyColors.surface,
                        fontSize: 16.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Subtotal: ${EtbFormatter.formatEtb(baseDisplaySantim)}',
                      style: const TextStyle(
                        color: Color(0xFF94A3B8),
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Payment method',
                      style: TextStyle(
                        color: Color(0xFFCBD5E1),
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: providers.map((p) {
                        final selected = selectedCode == p.code;
                        final dotColor = _providerDotColor(p.code);
                        return InkWell(
                          onTap: sending
                              ? null
                              : () => setModalState(() => selectedCode = p.code),
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 9,
                            ),
                            decoration: BoxDecoration(
                              color: selected
                                  ? const Color(0xFF172D4B)
                                  : const Color(0xFF111A26),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: selected
                                    ? const Color(0xFF3B82F6)
                                    : Colors.white24,
                                width: selected ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  width: 8,
                                  height: 8,
                                  decoration: BoxDecoration(
                                    color: dotColor,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                                const SizedBox(width: 7),
                                Text(
                                  p.name,
                                  style: const TextStyle(
                                    color: EfoyColors.surface,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                  ),
                                ),
                                if (selected) ...[
                                  const SizedBox(width: 6),
                                  const Icon(
                                    Icons.check_circle,
                                    size: 15,
                                    color: Color(0xFF3B82F6),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: accountCtrl,
                      style: const TextStyle(color: EfoyColors.surface),
                      decoration: InputDecoration(
                        labelText: 'Customer phone (09... / bank account)',
                        labelStyle: const TextStyle(color: Color(0xFF94A3B8)),
                        hintText: '09xxxxxxxx / 07xxxxxxxx',
                        hintStyle: const TextStyle(color: Colors.white30),
                        prefixIcon: const Icon(
                          Icons.smartphone_rounded,
                          color: EfoyColors.emerald,
                        ),
                        filled: true,
                        fillColor: const Color(0xFF101925),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: const BorderSide(color: Colors.white24),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: const BorderSide(
                            color: EfoyColors.emerald,
                            width: 1.5,
                          ),
                        ),
                      ),
                    ),
                    if (tippingEnabled) ...[
                      const SizedBox(height: 12),
                      TextField(
                        controller: tipCtrl,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(color: EfoyColors.surface),
                        decoration: InputDecoration(
                          labelText: 'Tip Amount (ETB)',
                          labelStyle: const TextStyle(color: Color(0xFF94A3B8)),
                          hintText: '0.00',
                          hintStyle: const TextStyle(color: Colors.white30),
                          prefixIcon: const Icon(
                            Icons.volunteer_activism_outlined,
                            color: Color(0xFF94A3B8),
                          ),
                          filled: true,
                          fillColor: const Color(0xFF101925),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: const BorderSide(color: Colors.white24),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: const BorderSide(
                              color: EfoyColors.emerald,
                              width: 1.5,
                            ),
                          ),
                        ),
                      ),
                    ],
                    if (sheetError != null) ...[
                      const SizedBox(height: 12),
                      EfoyErrorBanner(message: sheetError!),
                    ],
                    const SizedBox(height: 18),
                    ElevatedButton.icon(
                      onPressed: sending ? null : submitPrompt,
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(double.infinity, 50),
                        backgroundColor: EfoyColors.emerald,
                        foregroundColor: EfoyColors.surface,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      icon: sending
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: EfoyColors.surface,
                              ),
                            )
                          : const Icon(Icons.send_rounded, size: 18),
                      label: const Text(
                        'Send prompt',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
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
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    final s = app.strings;
    final mins = (_secondsRemaining ~/ 60).toString().padLeft(2, '0');
    final secs = (_secondsRemaining % 60).toString().padLeft(2, '0');
    final merchantTitle =
        app.merchant?.displayName ?? app.merchant?.businessName ?? 'Efoy Pay';
    final isQrView = _activeChannel == 'QR' &&
        _checkoutUrl != null &&
        _checkoutUrl!.isNotEmpty;

    return Scaffold(
      backgroundColor: _darkBg,
      appBar: AppBar(
        backgroundColor: _darkBg,
        foregroundColor: EfoyColors.surface,
        elevation: 0,
        leadingWidth: 145,
        leading: TextButton.icon(
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(
            Icons.arrow_back_rounded,
            color: Colors.white70,
            size: 18,
          ),
          label: const Text(
            'Back to POS',
            style: TextStyle(
              color: Colors.white70,
              fontWeight: FontWeight.w600,
              fontSize: 14,
            ),
          ),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Center(
              child: Text(
                _order.referenceCode,
                style: const TextStyle(
                  color: Color(0xFF94A3B8),
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: _initiating
            ? const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(color: EfoyColors.emerald),
                    SizedBox(height: 14),
                    Text(
                      'Creating digital payment request...',
                      style: TextStyle(
                        color: Colors.white70,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              )
            : SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      merchantTitle,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: EfoyColors.emerald,
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isQrView
                          ? 'Show this QR code to your customer to pay'
                          : 'Waiting for customer PIN confirmation on $_activeProviderCode',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Color(0xFFCBD5E1),
                        fontSize: 13.5,
                      ),
                    ),
                    const SizedBox(height: 20),
                    if (isQrView) ...[
                      Center(
                        child: Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(22),
                            boxShadow: const [
                              BoxShadow(
                                color: Colors.black38,
                                blurRadius: 20,
                                offset: Offset(0, 8),
                              ),
                            ],
                          ),
                          child: QrImageView(
                            data: _checkoutUrl!,
                            version: QrVersions.auto,
                            size: 204,
                            backgroundColor: Colors.white,
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          TextButton.icon(
                            onPressed: () async {
                              final messenger = ScaffoldMessenger.of(context);
                              final ok =
                                  await app.shareService.openUrl(_checkoutUrl!);
                              if (!ok && mounted) {
                                await app.shareService.copyText(_checkoutUrl!);
                                if (!mounted) return;
                                messenger.showSnackBar(
                                  const SnackBar(
                                    content: Text('Checkout link copied.'),
                                  ),
                                );
                              }
                            },
                            icon: const Icon(
                              Icons.open_in_new_rounded,
                              size: 15,
                              color: Colors.white70,
                            ),
                            label: const Text(
                              'Open',
                              style: TextStyle(color: Colors.white70, fontSize: 12.5),
                            ),
                          ),
                          TextButton.icon(
                            onPressed: () async {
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
                            icon: const Icon(
                              Icons.share_outlined,
                              size: 15,
                              color: Colors.white70,
                            ),
                            label: const Text(
                              'Share',
                              style: TextStyle(color: Colors.white70, fontSize: 12.5),
                            ),
                          ),
                          TextButton.icon(
                            onPressed: () async {
                              final messenger = ScaffoldMessenger.of(context);
                              await app.shareService.copyText(_checkoutUrl!);
                              if (!mounted) return;
                              messenger.showSnackBar(
                                const SnackBar(
                                  content: Text('Checkout link copied.'),
                                ),
                              );
                            },
                            icon: const Icon(
                              Icons.copy_rounded,
                              size: 15,
                              color: Colors.white70,
                            ),
                            label: const Text(
                              'Copy Link',
                              style: TextStyle(color: Colors.white70, fontSize: 12.5),
                            ),
                          ),
                        ],
                      ),
                    ] else ...[
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          color: _darkCard,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: EfoyColors.emerald.withValues(alpha: 0.45),
                          ),
                        ),
                        child: Column(
                          children: [
                            const CircleAvatar(
                              radius: 26,
                              backgroundColor: Color(0x3311895A),
                              child: Icon(
                                Icons.phonelink_lock_rounded,
                                color: EfoyColors.emerald,
                                size: 28,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              EtbFormatter.formatEtb(_order.totalPayableSantim),
                              style: const TextStyle(
                                color: EfoyColors.surface,
                                fontSize: 26,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '$_activeProviderCode • Request to Pay Sent',
                              style: const TextStyle(
                                color: EfoyColors.emerald,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (_customerPhone != null) ...[
                              const SizedBox(height: 8),
                              Text(
                                'Phone: ${PhoneUtils.maskEthiopian(_customerPhone!)}',
                                style: const TextStyle(
                                  color: Colors.white70,
                                  fontSize: 13,
                                ),
                              ),
                            ] else if (_customerAccount != null) ...[
                              const SizedBox(height: 8),
                              Text(
                                'Account: ${_maskAccount(_customerAccount!)}',
                                style: const TextStyle(
                                  color: Colors.white70,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                            if (_providerIntentRef != null) ...[
                              const SizedBox(height: 4),
                              Text(
                                'Ref: $_providerIntentRef',
                                style: const TextStyle(
                                  color: Color(0xFF94A3B8),
                                  fontSize: 11.5,
                                ),
                              ),
                            ],
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: Colors.black26,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                s.t('pin_security_notice'),
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: Color(0xFFCBD5E1),
                                  fontSize: 11.5,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    Center(
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF132D2B),
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: EfoyColors.emerald.withValues(alpha: 0.35),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.access_time_filled_rounded,
                              size: 16,
                              color: EfoyColors.emerald,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Expires in $mins:$secs',
                              style: const TextStyle(
                                color: EfoyColors.surface,
                                fontWeight: FontWeight.w700,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: _darkCard,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.white12),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            'Sale Summary',
                            style: TextStyle(
                              color: EfoyColors.surface,
                              fontWeight: FontWeight.w800,
                              fontSize: 15,
                            ),
                          ),
                          const SizedBox(height: 10),
                          if (_order.items.isNotEmpty)
                            ..._order.items.map(
                              (item) => _DarkMetaRow(
                                label: '${item.quantity} x ${item.itemName}',
                                value:
                                    EtbFormatter.formatEtb(item.lineTotalSantim),
                              ),
                            )
                          else
                            _DarkMetaRow(
                              label: 'Sale Subtotal',
                              value:
                                  EtbFormatter.formatEtb(_order.subtotalSantim),
                            ),
                          if (_order.feeAmountSantim > BigInt.zero)
                            _DarkMetaRow(
                              label: 'Service Fee',
                              value:
                                  EtbFormatter.formatEtb(_order.feeAmountSantim),
                            ),
                          if (_order.tipAmountSantim > BigInt.zero)
                            _DarkMetaRow(
                              label: 'Cashier Tip',
                              value:
                                  EtbFormatter.formatEtb(_order.tipAmountSantim),
                            ),
                          const Divider(color: Colors.white12, height: 18),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text(
                                'Subtotal',
                                style: TextStyle(
                                  color: Color(0xFF94A3B8),
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14,
                                ),
                              ),
                              Text(
                                EtbFormatter.formatEtb(
                                    _order.totalPayableSantim),
                                style: const TextStyle(
                                  color: EfoyColors.emerald,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 16,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    if (_statusMessage != null) ...[
                      const SizedBox(height: 12),
                      EfoyErrorBanner(message: _statusMessage!),
                    ],
                    const SizedBox(height: 16),
                    EfoyPrimaryButton(
                      label: s.t('check_status'),
                      loading: _polling,
                      backgroundColor: EfoyColors.gold,
                      foregroundColor: EfoyColors.navy,
                      icon: Icons.refresh_rounded,
                      onPressed: () => _checkOrderStatus(silent: false),
                    ),
                    const SizedBox(height: 8),
                    Center(
                      child: TextButton(
                        onPressed: _cancelling ? null : _cancelOrder,
                        child: _cancelling
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: EfoyColors.danger,
                                ),
                              )
                            : const Text(
                                'Cancel Sale',
                                style: TextStyle(
                                  color: EfoyColors.danger,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14.5,
                                ),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: _darkSheet,
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
          border: Border(top: BorderSide(color: Colors.white12)),
        ),
        child: SafeArea(
          top: false,
          child: InkWell(
            onTap: _initiating ? null : _openSendPromptSheet,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 14),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 36,
                    height: 3.5,
                    decoration: BoxDecoration(
                      color: Colors.white24,
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                  const SizedBox(height: 10),
                  const Row(
                    children: [
                      Icon(
                        Icons.smartphone_rounded,
                        color: EfoyColors.emerald,
                        size: 20,
                      ),
                      SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          "Customer can't scan? Send payment prompt",
                          style: TextStyle(
                            color: EfoyColors.surface,
                            fontWeight: FontWeight.w700,
                            fontSize: 13.5,
                          ),
                        ),
                      ),
                      Icon(
                        Icons.keyboard_arrow_up_rounded,
                        color: Colors.white70,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

Color _providerDotColor(String code) {
  switch (code) {
    case 'TELEBIRR':
      return const Color(0xFF3B82F6);
    case 'CBE_BIRR':
      return const Color(0xFFEC4899);
    case 'MPESA':
      return const Color(0xFFEF4444);
    case 'AWASH':
      return const Color(0xFFF59E0B);
    default:
      return EfoyColors.emerald;
  }
}

OrderModel _orderWithTotal(
  OrderModel base, {
  BigInt? feeAmountSantim,
  BigInt? tipAmountSantim,
  BigInt? totalPayableSantim,
}) {
  return OrderModel(
    id: base.id,
    merchantId: base.merchantId,
    branchId: base.branchId,
    cashierUserId: base.cashierUserId,
    orderNumber: base.orderNumber,
    referenceCode: base.referenceCode,
    subtotalSantim: base.subtotalSantim,
    discountSantim: base.discountSantim,
    taxSantim: base.taxSantim,
    baseAmountSantim: base.baseAmountSantim,
    feeAmountSantim: feeAmountSantim ?? base.feeAmountSantim,
    tipAmountSantim: tipAmountSantim ?? base.tipAmountSantim,
    totalPayableSantim: totalPayableSantim ?? base.totalPayableSantim,
    status: base.status,
    settledProviderCode: base.settledProviderCode,
    isOneTimeSale: base.isOneTimeSale,
    createdAt: base.createdAt,
    paidAt: base.paidAt,
    branchName: base.branchName,
    cashierName: base.cashierName,
    items: base.items,
    paymentAttempts: base.paymentAttempts,
  );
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
          Flexible(
            child: Text(
              label,
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            value,
            style: const TextStyle(
              color: EfoyColors.surface,
              fontWeight: FontWeight.w700,
              fontSize: 13.5,
            ),
          ),
        ],
      ),
    );
  }
}
