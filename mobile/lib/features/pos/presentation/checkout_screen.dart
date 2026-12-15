import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'payment_pending_screen.dart';
import 'payment_result_screen.dart';

/// SCREEN 07 — Customer Payment Details & Live Server Fee Quote
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({
    super.key,
    this.initialProviderCode = 'CASH',
  });

  final String initialProviderCode;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _customerPhoneCtrl = TextEditingController();
  final _tipCtrl = TextEditingController();

  late String _selectedProviderCode;
  String _selectedChannel = 'USSD_PUSH'; // QR | USSD_PUSH
  PricingQuote? _quote;
  bool _quoting = false;
  bool _submitting = false;
  String? _error;

  bool get _isCash => _selectedProviderCode == 'CASH';
  bool get _tippingAllowed =>
      !_isCash && (context.read<AppController>().merchant?.tippingEnabled ?? false);

  @override
  void initState() {
    super.initState();
    _selectedProviderCode = widget.initialProviderCode;
    _fetchQuote();
  }

  @override
  void dispose() {
    _customerPhoneCtrl.dispose();
    _tipCtrl.dispose();
    super.dispose();
  }

  BigInt get _parsedTipSantim {
    if (!_tippingAllowed) return BigInt.zero;
    return EtbFormatter.tryParseEtbInputToSantim(_tipCtrl.text, allowZero: true) ??
        BigInt.zero;
  }

  Future<void> _fetchQuote() async {
    final app = context.read<AppController>();
    final branch = app.selectedBranch;
    final subtotal = app.cartSubtotalSantim;
    if (branch == null || subtotal <= BigInt.zero) return;

    setState(() {
      _quoting = true;
      _error = null;
    });

    try {
      final quote = await app.posRepo.quotePricing(
        branchId: branch.id,
        providerCode: _selectedProviderCode,
        baseAmountSantim: subtotal,
        tipAmountSantim: _parsedTipSantim,
      );
      if (mounted) {
        setState(() => _quote = quote);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _quoting = false);
      }
    }
  }

  Future<void> _confirmPayment() async {
    final app = context.read<AppController>();
    final branch = app.selectedBranch;
    if (branch == null || app.cart.isEmpty) {
      setState(() => _error = 'Select a branch and at least one item.');
      return;
    }

    String? normalizedCustomerPhone;
    if (!_isCash && _selectedChannel == 'USSD_PUSH') {
      normalizedCustomerPhone =
          PhoneUtils.normalizeEthiopian(_customerPhoneCtrl.text);
      if (normalizedCustomerPhone == null) {
        setState(
          () => _error =
              'Enter customer Ethiopian phone number (09xxxxxxxx or 07xxxxxxxx)',
        );
        return;
      }
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final draft = await app.posRepo.createOrder(
        branchId: branch.id,
        items: app.cart,
        tipAmountSantim: _parsedTipSantim,
      );

      final confirmed = await app.posRepo.confirmOrder(
        orderId: draft.id,
        providerCode: _selectedProviderCode,
        tipAmountSantim: _parsedTipSantim,
      );

      if (_isCash) {
        final paidOrder = await app.posRepo.recordCashPayment(
          orderId: confirmed.id,
          amountTenderedSantim: confirmed.totalPayableSantim,
          idempotencyKey: app.generateIdempotencyKey('cash'),
        );
        app.clearCart();
        await app.refreshHomeData(silent: true);

        if (mounted) {
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(
              builder: (_) => PaymentResultScreen(
                order: paidOrder,
                outcome: PaymentOutcome.successful,
                providerCode: 'CASH',
              ),
            ),
          );
        }
      } else {
        app.clearCart();
        if (mounted) {
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(
              builder: (_) => PaymentPendingScreen(
                order: confirmed,
                providerCode: _selectedProviderCode,
                channel: _selectedChannel,
                customerPhone: normalizedCustomerPhone,
              ),
            ),
          );
        }
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppController>();
    final s = app.strings;
    final providers = app.providers.isNotEmpty
        ? app.providers
        : const [
            PaymentProviderInfo(
              code: 'CASH',
              name: 'Cash',
              supportsQr: false,
              supportsUssdPush: false,
              defaultExpirySeconds: 0,
              operational: true,
              availabilityReason: 'Active',
            ),
            PaymentProviderInfo(
              code: 'TELEBIRR',
              name: 'Telebirr',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: false,
              availabilityReason: 'Pending AddisPay configuration',
            ),
            PaymentProviderInfo(
              code: 'CBE_BIRR',
              name: 'CBE Birr',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: false,
              availabilityReason: 'Pending AddisPay configuration',
            ),
            PaymentProviderInfo(
              code: 'MPESA',
              name: 'M-Pesa',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: false,
              availabilityReason: 'Pending AddisPay configuration',
            ),
            PaymentProviderInfo(
              code: 'AWASH',
              name: 'Awash',
              supportsQr: true,
              supportsUssdPush: true,
              defaultExpirySeconds: 90,
              operational: false,
              availabilityReason: 'Pending AddisPay configuration',
            ),
          ];

    final subtotal =
        _quote?.subtotalSantim ?? app.cartSubtotalSantim;
    final fee = _quote?.feeAmountSantim ?? BigInt.zero;
    final tax = _quote?.taxSantim ?? BigInt.zero;
    final tip = _quote?.tipAmountSantim ?? _parsedTipSantim;
    final total = _quote?.totalPayableSantim ?? (subtotal + fee + tax + tip);

    return Scaffold(
      appBar: AppBar(title: Text(s.t('customer_payment_details'))),
      body: SafeArea(
        child: EfoyResponsiveContainer(
          maxWidth: 640,
          child: ListView(
            padding: EdgeInsets.all(EfoyResponsive.horizontalPadding(context)),
            children: [
            if (_error != null) ...[
              EfoyErrorBanner(message: _error!),
              const SizedBox(height: 14),
            ],
            // Method chips
            Text(
              s.t('select_payment_method'),
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w800,
                color: EfoyColors.navy,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: providers.map((prov) {
                final selected = prov.code == _selectedProviderCode;
                return ChoiceChip(
                  selected: selected,
                  label: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(prov.name),
                      const SizedBox(width: 6),
                      Icon(
                        prov.operational
                            ? Icons.check_circle
                            : Icons.schedule_rounded,
                        size: 14,
                        color: prov.operational
                            ? EfoyColors.emerald
                            : EfoyColors.warning,
                      ),
                    ],
                  ),
                  onSelected: (_) {
                    setState(() {
                      _selectedProviderCode = prov.code;
                    });
                    _fetchQuote();
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 12),
            if (!_isCash && !app.gatewayConfigured)
              Container(
                margin: const EdgeInsets.only(bottom: 14),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: EfoyColors.warningSoft,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                      color: EfoyColors.warning.withValues(alpha: 0.35)),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.info_outline, color: EfoyColors.warning, size: 18),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Digital gateway (AddisPay) is pending live API configuration. Requests will fail closed cleanly rather than simulating fake payments; Cash POS is fully operational.',
                        style: TextStyle(
                          fontSize: 12,
                          color: EfoyColors.warning,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            if (!_isCash) ...[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SegmentedButton<String>(
                        segments: const [
                          ButtonSegment(
                            value: 'USSD_PUSH',
                            label: Text('Phone Prompt'),
                            icon: Icon(Icons.phonelink_ring_outlined),
                          ),
                          ButtonSegment(
                            value: 'QR',
                            label: Text('Customer QR'),
                            icon: Icon(Icons.qr_code_2),
                          ),
                        ],
                        selected: {_selectedChannel},
                        onSelectionChanged: (set) {
                          setState(() => _selectedChannel = set.first);
                        },
                      ),
                      if (_selectedChannel == 'USSD_PUSH') ...[
                        const SizedBox(height: 14),
                        TextField(
                          controller: _customerPhoneCtrl,
                          keyboardType: TextInputType.phone,
                          decoration: InputDecoration(
                            labelText: s.t('customer_phone'),
                            hintText: '09xxxxxxxx / 07xxxxxxxx',
                            prefixIcon: const Icon(Icons.phone_android),
                          ),
                        ),
                      ],
                      if (_tippingAllowed) ...[
                        const SizedBox(height: 14),
                        TextField(
                          controller: _tipCtrl,
                          keyboardType:
                              const TextInputType.numberWithOptions(decimal: true),
                          onChanged: (_) => _fetchQuote(),
                          decoration: InputDecoration(
                            labelText: s.t('tip_optional'),
                            hintText: '0.00',
                            prefixIcon: const Icon(Icons.volunteer_activism_outlined),
                            helperText: '100% of tips belong to the cashier.',
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
            ],
            // Items summary card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      s.t('sale_items'),
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                        color: EfoyColors.navy,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ...app.cart.map(
                      (item) => Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                '${item.quantity}x ${item.itemName}',
                                style: const TextStyle(fontSize: 13.5),
                              ),
                            ),
                            Text(
                              EtbFormatter.formatEtb(item.lineTotalSantim),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const Divider(height: 22),
                    _PriceLine(
                      label: s.t('subtotal'),
                      amount: EtbFormatter.formatEtb(subtotal),
                    ),
                    if (tax > BigInt.zero)
                      _PriceLine(
                        label: s.t('tax'),
                        amount: EtbFormatter.formatEtb(tax),
                      ),
                    _PriceLine(
                      label: s.t('platform_fee'),
                      amount: EtbFormatter.formatEtb(fee),
                      muted: _isCash,
                    ),
                    if (tip > BigInt.zero)
                      _PriceLine(
                        label: s.t('tip_optional'),
                        amount: EtbFormatter.formatEtb(tip),
                      ),
                    const Divider(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          s.t('total_payable'),
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.navy,
                          ),
                        ),
                        _quoting
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                            : Text(
                                EtbFormatter.formatEtb(total),
                                style: const TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                  color: EfoyColors.emeraldDark,
                                ),
                              ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${s.t('merchant_proceeds')}: ${EtbFormatter.formatEtb(subtotal)} (100% of eligible sale)',
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: EfoyColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 20),
            EfoyPrimaryButton(
              label: _isCash ? s.t('confirm_cash') : s.t('send_prompt'),
              loading: _submitting,
              backgroundColor:
                  _isCash ? EfoyColors.navy : EfoyColors.emerald,
              icon: _isCash ? Icons.payments_outlined : Icons.send_rounded,
              onPressed: _submitting ? null : _confirmPayment,
            ),
          ],
          ),
        ),
      ),
    );
  }
}

class _PriceLine extends StatelessWidget {
  const _PriceLine({
    required this.label,
    required this.amount,
    this.muted = false,
  });

  final String label;
  final String amount;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 13,
              color: muted ? EfoyColors.textSecondary : EfoyColors.textPrimary,
            ),
          ),
          Text(
            amount,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: muted ? EfoyColors.textSecondary : EfoyColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
