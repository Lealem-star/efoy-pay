import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'otp_verification_screen.dart';
import 'owner_register_screen.dart';

/// SCREEN 02 — Phone (+251) / Email & PIN/Password Login
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierCtrl = TextEditingController();
  final _secretCtrl = TextEditingController();

  bool _obscureSecret = true;
  bool _submitting = false;
  String? _errorMessage;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _secretCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _submitting = true;
      _errorMessage = null;
    });

    try {
      await context.read<AppController>().login(
            identifier: _identifierCtrl.text.trim(),
            secret: _secretCtrl.text,
          );
    } catch (err) {
      if (mounted) {
        setState(() {
          _errorMessage = AppController.formatError(err);
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          _submitting = false;
        });
      }
    }
  }

  void _openOtpReset() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          initialPhone: _identifierCtrl.text.contains('@')
              ? ''
              : _identifierCtrl.text.trim(),
        ),
      ),
    );
  }

  void _openOwnerRegister() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => const OwnerRegisterScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppController>().strings;

    return Scaffold(
      backgroundColor: EfoyColors.background,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.symmetric(
            horizontal: EfoyResponsive.horizontalPadding(context),
            vertical: 20,
          ),
          child: EfoyResponsiveContainer(
            maxWidth: 500,
            child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const EfoyLogoMark(size: 40),
                      const SizedBox(width: 10),
                      Text(
                        s.t('app_name'),
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: EfoyColors.navy,
                        ),
                      ),
                    ],
                  ),
                  const LanguageSwitchButton(),
                ],
              ),
              const SizedBox(height: 28),
              Container(
                padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(
                  color: EfoyColors.surface,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: EfoyColors.border),
                ),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        s.t('login_title'),
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: EfoyColors.navy,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        s.t('login_subtitle'),
                        style: const TextStyle(
                          fontSize: 13.5,
                          color: EfoyColors.textSecondary,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 20),
                      if (_errorMessage != null) ...[
                        EfoyErrorBanner(message: _errorMessage!),
                        const SizedBox(height: 16),
                      ],
                      Text(
                        s.t('phone_or_email'),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: EfoyColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextFormField(
                        controller: _identifierCtrl,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        decoration: InputDecoration(
                          hintText: s.t('phone_hint'),
                          prefixIcon: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            alignment: Alignment.center,
                            width: 66,
                            child: const Text(
                              '+251',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: EfoyColors.navy,
                              ),
                            ),
                          ),
                        ),
                        validator: (val) {
                          if (val == null || val.trim().length < 3) {
                            return 'Enter your Ethiopian phone number or email';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 16),
                      Text(
                        s.t('secret_label'),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: EfoyColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextFormField(
                        controller: _secretCtrl,
                        obscureText: _obscureSecret,
                        textInputAction: TextInputAction.done,
                        onFieldSubmitted: (_) => _submit(),
                        decoration: InputDecoration(
                          hintText: s.t('secret_hint'),
                          prefixIcon: const Icon(Icons.lock_outline, color: EfoyColors.navy),
                          suffixIcon: IconButton(
                            onPressed: () {
                              setState(() => _obscureSecret = !_obscureSecret);
                            },
                            icon: Icon(
                              _obscureSecret ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                            ),
                          ),
                        ),
                        validator: (val) {
                          if (val == null || val.length < 4) {
                            return 'Enter at least 4 characters';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 10),
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton(
                          onPressed: _openOtpReset,
                          child: Text(
                            s.t('forgot_pin'),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: EfoyColors.navy,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      EfoyPrimaryButton(
                        label: s.t('sign_in'),
                        loading: _submitting,
                        backgroundColor: EfoyColors.navy,
                        onPressed: _submit,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
              OutlinedButton.icon(
                onPressed: _openOwnerRegister,
                icon: const Icon(Icons.storefront_outlined, color: EfoyColors.goldHover),
                label: Text(s.t('register_owner_link')),
                style: OutlinedButton.styleFrom(
                  backgroundColor: EfoyColors.surface,
                  padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
                ),
              ),
              const SizedBox(height: 24),
              Center(
                child: Text(
                  s.t('org'),
                  style: const TextStyle(fontSize: 12, color: EfoyColors.textSecondary),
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
