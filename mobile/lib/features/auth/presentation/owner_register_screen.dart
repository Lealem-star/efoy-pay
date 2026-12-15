import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../data/models/wallet_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// SCREEN 03 — Business Owner Registration
class OwnerRegisterScreen extends StatefulWidget {
  const OwnerRegisterScreen({super.key});

  @override
  State<OwnerRegisterScreen> createState() => _OwnerRegisterScreenState();
}

class _OwnerRegisterScreenState extends State<OwnerRegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _fullNameCtrl = TextEditingController();
  final _businessNameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _pinCtrl = TextEditingController();
  final _referralOrAddressCtrl = TextEditingController();

  List<IndustryOption> _industries = const [
    IndustryOption(code: 'RESTAURANT_CAFE', name: 'Restaurants & Cafés', defaultTippingEnabled: true),
    IndustryOption(code: 'RETAIL_MINIMARKET', name: 'Retail Shops & Mini-Markets', defaultTippingEnabled: false),
    IndustryOption(code: 'PHARMACY', name: 'Pharmacies', defaultTippingEnabled: false),
    IndustryOption(code: 'HOSPITAL_CLINIC', name: 'Hospitals & Clinics', defaultTippingEnabled: false),
    IndustryOption(code: 'SCHOOL_COLLEGE', name: 'Schools & Colleges', defaultTippingEnabled: false),
  ];
  String _selectedIndustry = 'RESTAURANT_CAFE';
  bool _submitting = false;
  bool _registered = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadIndustries();
  }

  Future<void> _loadIndustries() async {
    try {
      final fetched = await context.read<AppController>().merchantRepo.listIndustries();
      if (mounted && fetched.isNotEmpty) {
        setState(() {
          _industries = fetched;
          if (!fetched.any((i) => i.code == _selectedIndustry)) {
            _selectedIndustry = fetched.first.code;
          }
        });
      }
    } catch (_) {
      // Fall back to default seeded options cleanly
    }
  }

  @override
  void dispose() {
    _fullNameCtrl.dispose();
    _businessNameCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _pinCtrl.dispose();
    _referralOrAddressCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final normalizedPhone = PhoneUtils.normalizeEthiopian(_phoneCtrl.text);
    if (normalizedPhone == null) {
      setState(() => _error = 'Enter a valid Ethiopian mobile number (e.g. 0911223344)');
      return;
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      await context.read<AppController>().merchantRepo.registerMerchant(
            businessName: _businessNameCtrl.text,
            displayName: _businessNameCtrl.text,
            industryCode: _selectedIndustry,
            primaryPhone: normalizedPhone,
            primaryEmail: _emailCtrl.text,
            ownerFullName: _fullNameCtrl.text,
            ownerPassword: _passwordCtrl.text,
            ownerPin: _pinCtrl.text.trim().isEmpty ? null : _pinCtrl.text.trim(),
            defaultBranchAddress: _referralOrAddressCtrl.text,
          );
      if (mounted) {
        setState(() => _registered = true);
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
    final s = context.watch<AppController>().strings;

    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('register_title')),
        actions: const [
          Padding(
            padding: EdgeInsets.only(right: 12),
            child: LanguageSwitchButton(compact: true),
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.all(EfoyResponsive.horizontalPadding(context)),
          child: EfoyResponsiveContainer(
            maxWidth: 520,
            child: _registered
              ? Card(
                  child: Padding(
                    padding: const EdgeInsets.all(22),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const CircleAvatar(
                          radius: 28,
                          backgroundColor: EfoyColors.emeraldSoft,
                          child: Icon(Icons.check_circle, color: EfoyColors.emerald, size: 32),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'Registration Submitted (${_businessNameCtrl.text.trim()})',
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.navy,
                          ),
                        ),
                        const SizedBox(height: 10),
                        const Text(
                          'Your merchant account is now PENDING_REVIEW for Super Admin verification. You can sign in to view your status and configure your business once approved.',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: EfoyColors.textSecondary, height: 1.4),
                        ),
                        const SizedBox(height: 22),
                        EfoyPrimaryButton(
                          label: s.t('back_to_login'),
                          onPressed: () => Navigator.of(context).pop(),
                        ),
                      ],
                    ),
                  ),
                )
              : Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            s.t('register_subtitle'),
                            style: const TextStyle(
                              color: EfoyColors.textSecondary,
                              fontSize: 13.5,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 18),
                          if (_error != null) ...[
                            EfoyErrorBanner(message: _error!),
                            const SizedBox(height: 16),
                          ],
                          TextFormField(
                            controller: _fullNameCtrl,
                            decoration: InputDecoration(
                              labelText: s.t('full_name'),
                              prefixIcon: const Icon(Icons.person_outline),
                            ),
                            validator: (v) =>
                                v == null || v.trim().length < 2 ? 'Required' : null,
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _businessNameCtrl,
                            decoration: InputDecoration(
                              labelText: s.t('business_name'),
                              prefixIcon: const Icon(Icons.storefront_outlined),
                            ),
                            validator: (v) =>
                                v == null || v.trim().length < 2 ? 'Required' : null,
                          ),
                          const SizedBox(height: 14),
                          DropdownButtonFormField<String>(
                            initialValue: _selectedIndustry,
                            decoration: InputDecoration(
                              labelText: s.t('industry'),
                              prefixIcon: const Icon(Icons.category_outlined),
                            ),
                            items: _industries
                                .map(
                                  (ind) => DropdownMenuItem(
                                    value: ind.code,
                                    child: Text(ind.name),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) {
                              if (v != null) setState(() => _selectedIndustry = v);
                            },
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _phoneCtrl,
                            keyboardType: TextInputType.phone,
                            decoration: InputDecoration(
                              labelText: s.t('phone_number'),
                              hintText: '0911223344',
                              prefixIcon: const Icon(Icons.phone_outlined),
                            ),
                            validator: (v) =>
                                PhoneUtils.normalizeEthiopian(v ?? '') == null
                                    ? 'Valid Ethiopian phone required'
                                    : null,
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _emailCtrl,
                            keyboardType: TextInputType.emailAddress,
                            decoration: const InputDecoration(
                              labelText: 'Email (Optional)',
                              prefixIcon: Icon(Icons.email_outlined),
                            ),
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _passwordCtrl,
                            obscureText: true,
                            decoration: InputDecoration(
                              labelText: s.t('password'),
                              prefixIcon: const Icon(Icons.lock_outline),
                            ),
                            validator: (v) {
                              if (v == null || v.length < 10) {
                                return 'Minimum 10 characters (upper, lower, digit, symbol)';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _pinCtrl,
                            keyboardType: TextInputType.number,
                            obscureText: true,
                            decoration: InputDecoration(
                              labelText: s.t('owner_pin_optional'),
                              prefixIcon: const Icon(Icons.pin_outlined),
                            ),
                          ),
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _referralOrAddressCtrl,
                            decoration: InputDecoration(
                              labelText: s.t('referral_optional'),
                              prefixIcon: const Icon(Icons.location_on_outlined),
                            ),
                          ),
                          const SizedBox(height: 22),
                          EfoyPrimaryButton(
                            label: s.t('send_login_code'),
                            loading: _submitting,
                            backgroundColor: EfoyColors.navy,
                            onPressed: _submit,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
          ),
        ),
      ),
    );
  }
}
