import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'otp_verification_screen.dart';
import 'owner_register_screen.dart';

enum _LoginStep { identifier, verify }

/// SCREEN 02 — Adapted Two-Step Efoy Pay Login (Mobile Number -> Fingerprint / PIN)
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _step1FormKey = GlobalKey<FormState>();
  final _step2FormKey = GlobalKey<FormState>();
  final _identifierCtrl = TextEditingController();
  final _secretCtrl = TextEditingController();

  _LoginStep _step = _LoginStep.identifier;
  bool _showSecretForm = false;
  bool _obscureSecret = true;
  bool _submitting = false;
  bool _biometricSubmitting = false;
  bool _didSeedIdentifier = false;
  String? _errorMessage;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _secretCtrl.dispose();
    super.dispose();
  }

  bool _isEmailInput(String val) => val.contains('@');

  String _maskedDisplay(AppController controller) {
    final raw = _identifierCtrl.text.trim();
    if (raw.isEmpty) {
      return controller.biometricMaskedIdentifier ?? '';
    }
    if (_isEmailInput(raw)) {
      return raw;
    }
    return PhoneUtils.maskEthiopian(raw);
  }

  void _goToStep2() {
    final controller = context.read<AppController>();
    if (!_step1FormKey.currentState!.validate()) {
      return;
    }

    final useFingerprintFirst =
        controller.matchesBiometricAccount(_identifierCtrl.text.trim());

    setState(() {
      _step = _LoginStep.verify;
      _showSecretForm = !useFingerprintFirst;
      _errorMessage = null;
    });

    if (useFingerprintFirst) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _step == _LoginStep.verify && !_showSecretForm) {
          _submitBiometric(silentCancel: true);
        }
      });
    }
  }

  void _goBackToStep1() {
    setState(() {
      _step = _LoginStep.identifier;
      _secretCtrl.clear();
      _errorMessage = null;
    });
  }

  Future<void> _submitSecret() async {
    if (!_step2FormKey.currentState!.validate()) return;
    final controller = context.read<AppController>();
    final rawId = _identifierCtrl.text.trim();
    final identifier = rawId.isNotEmpty
        ? rawId
        : (controller.biometricMaskedIdentifier ?? '');

    setState(() {
      _submitting = true;
      _errorMessage = null;
    });

    try {
      await controller.login(
        identifier: identifier,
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
        setState(() => _submitting = false);
      }
    }
  }

  Future<void> _submitBiometric({bool silentCancel = false}) async {
    if (_biometricSubmitting || _submitting) return;
    final controller = context.read<AppController>();
    setState(() {
      _biometricSubmitting = true;
      _errorMessage = null;
    });

    try {
      final ok = await controller.loginWithBiometric();
      if (!ok && mounted && !silentCancel) {
        setState(() {
          _errorMessage = controller.strings.t('biometric_failed');
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() {
          _errorMessage = AppController.formatError(err);
        });
      }
    } finally {
      if (mounted) {
        setState(() => _biometricSubmitting = false);
      }
    }
  }

  void _openOtpReset() {
    final raw = _identifierCtrl.text.trim();
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          initialPhone: _isEmailInput(raw) ? '' : raw,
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
    final controller = context.watch<AppController>();
    final s = controller.strings;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bottomSurface = isDark ? const Color(0xFF0B111E) : const Color(0xFFF6F8FA);
    final cardColor = isDark ? const Color(0xFF131D2E) : Colors.white;
    final textPrimary = isDark ? Colors.white : EfoyColors.textPrimary;
    final textSecondary = isDark ? Colors.white70 : EfoyColors.textSecondary;

    final remembered = controller.lastLoginIdentifier;
    if (!_didSeedIdentifier &&
        _identifierCtrl.text.isEmpty &&
        remembered != null &&
        remembered.isNotEmpty) {
      _didSeedIdentifier = true;
      _identifierCtrl.value = TextEditingValue(
        text: remembered,
        selection: TextSelection.collapsed(offset: remembered.length),
      );
    }

    return Scaffold(
      backgroundColor: bottomSurface,
      body: Stack(
        children: [
          // Top Efoy Pay Navy header fading smoothly into page background
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 360,
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  stops: const [0.0, 0.58, 1.0],
                  colors: [
                    EfoyColors.navyDeep,
                    EfoyColors.navy.withValues(alpha: 0.92),
                    bottomSurface,
                  ],
                ),
              ),
            ),
          ),
          SafeArea(
            child: SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: EfoyResponsive.horizontalPadding(context) + 4,
                vertical: 14,
              ),
              child: EfoyResponsiveContainer(
                maxWidth: 440,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Top-right Language Selector
                    const Align(
                      alignment: Alignment.centerRight,
                      child: LanguageSwitchButton(compact: true),
                    ),
                    const SizedBox(height: 12),

                    // Centered Efoy Pay Brand Header
                    const Center(child: EfoyLogoMark(size: 64)),
                    const SizedBox(height: 12),
                    Text(
                      s.t('app_name'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                        letterSpacing: -0.4,
                      ),
                    ),
                    if (_step == _LoginStep.identifier) ...[
                      const SizedBox(height: 6),
                      Text(
                        s.t('enter_phone_continue'),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 13.5,
                          color: Colors.white.withValues(alpha: 0.86),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                    const SizedBox(height: 22),

                    // Floating White Auth Card
                    Container(
                      padding: const EdgeInsets.fromLTRB(22, 22, 22, 24),
                      decoration: BoxDecoration(
                        color: cardColor,
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(
                              alpha: isDark ? 0.35 : 0.08,
                            ),
                            blurRadius: 24,
                            offset: const Offset(0, 10),
                          ),
                        ],
                      ),
                      child: _step == _LoginStep.identifier
                          ? _buildStep1(
                              controller: controller,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                            )
                          : _buildStep2(
                              controller: controller,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                            ),
                    ),

                    const SizedBox(height: 24),
                    Center(
                      child: Text(
                        '© ${s.t('org')}',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 12,
                          color: textSecondary,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep1({
    required AppController controller,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final s = controller.strings;
    final typed = _identifierCtrl.text.trim();
    final showPhonePrefix = typed.isEmpty || !_isEmailInput(typed);

    return Form(
      key: _step1FormKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            s.t('login_heading'),
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: textPrimary,
            ),
          ),
          const SizedBox(height: 20),
          Text(
            s.t('mobile_number'),
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: textSecondary,
            ),
          ),
          const SizedBox(height: 8),
          TextFormField(
            controller: _identifierCtrl,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.done,
            onChanged: (_) => setState(() {}),
            onFieldSubmitted: (_) => _goToStep2(),
            style: TextStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w600,
              color: textPrimary,
            ),
            decoration: InputDecoration(
              hintText: '934551781',
              prefixIcon: showPhonePrefix
                  ? Container(
                      width: 66,
                      alignment: Alignment.center,
                      child: Text(
                        '+251',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: textPrimary,
                        ),
                      ),
                    )
                  : const Icon(Icons.alternate_email_rounded),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(
                  color: EfoyColors.emerald,
                  width: 1.5,
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(
                  color: EfoyColors.emerald,
                  width: 2,
                ),
              ),
            ),
            validator: (val) {
              final raw = val?.trim() ?? '';
              if (raw.isEmpty) {
                return 'Enter your Ethiopian phone number or email';
              }
              if (_isEmailInput(raw)) {
                return raw.length >= 5 ? null : 'Enter a valid email address';
              }
              if (PhoneUtils.normalizeEthiopian(raw) == null) {
                return 'Enter a valid Ethiopian phone (e.g. 934551781)';
              }
              return null;
            },
          ),
          const SizedBox(height: 20),
          EfoyPrimaryButton(
            label: s.t('next'),
            onPressed: _goToStep2,
          ),
          const SizedBox(height: 20),
          Center(
            child: Column(
              children: [
                Text(
                  s.t('dont_have_account'),
                  style: TextStyle(fontSize: 13, color: textSecondary),
                ),
                const SizedBox(height: 4),
                GestureDetector(
                  onTap: _openOwnerRegister,
                  child: Text(
                    s.t('create_owner_account'),
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: EfoyColors.emerald,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep2({
    required AppController controller,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final s = controller.strings;
    final masked = _maskedDisplay(controller);
    final hasMatchingFingerprint = controller.canLoginWithBiometric &&
        (_identifierCtrl.text.trim().isEmpty ||
            controller.matchesBiometricAccount(_identifierCtrl.text.trim()));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: IconButton(
            onPressed: _goBackToStep1,
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(),
            icon: Icon(Icons.arrow_back_rounded, color: textPrimary),
            tooltip: s.t('back_to_login'),
          ),
        ),
        const SizedBox(height: 6),
        Center(
          child: CircleAvatar(
            radius: 26,
            backgroundColor: EfoyColors.emeraldSoft,
            child: const Icon(
              Icons.person_rounded,
              color: EfoyColors.emerald,
              size: 28,
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (masked.isNotEmpty)
          Text(
            masked,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.4,
              color: textSecondary,
            ),
          ),
        if (_errorMessage != null) ...[
          const SizedBox(height: 14),
          EfoyErrorBanner(message: _errorMessage!),
        ],

        if (!_showSecretForm && hasMatchingFingerprint) ...[
          const SizedBox(height: 22),
          Center(
            child: InkWell(
              onTap: _biometricSubmitting ? null : () => _submitBiometric(),
              borderRadius: BorderRadius.circular(999),
              child: Container(
                width: 82,
                height: 82,
                decoration: const BoxDecoration(
                  color: EfoyColors.emeraldSoft,
                  shape: BoxShape.circle,
                ),
                child: _biometricSubmitting
                    ? const Padding(
                        padding: EdgeInsets.all(24),
                        child: CircularProgressIndicator(
                          strokeWidth: 2.8,
                          color: EfoyColors.emerald,
                        ),
                      )
                    : const Icon(
                        Icons.fingerprint_rounded,
                        color: EfoyColors.emerald,
                        size: 46,
                      ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          TextButton(
            onPressed: _biometricSubmitting ? null : () => _submitBiometric(),
            child: Text(
              s.t('login_with_fingerprint_title'),
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: EfoyColors.emerald,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Center(
            child: TextButton(
              onPressed: () {
                setState(() {
                  _showSecretForm = true;
                  _errorMessage = null;
                });
              },
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(
                    child: Text(
                      s.t('login_another_option'),
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: EfoyColors.emerald,
                      ),
                    ),
                  ),
                  const SizedBox(width: 4),
                  const Icon(
                    Icons.chevron_right_rounded,
                    size: 18,
                    color: EfoyColors.emerald,
                  ),
                ],
              ),
            ),
          ),
        ] else ...[
          const SizedBox(height: 18),
          Form(
            key: _step2FormKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  s.t('secret_label'),
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: textPrimary,
                  ),
                ),
                const SizedBox(height: 6),
                TextFormField(
                  controller: _secretCtrl,
                  autofocus: true,
                  obscureText: _obscureSecret,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _submitSecret(),
                  decoration: InputDecoration(
                    hintText: s.t('secret_hint'),
                    prefixIcon: const Icon(
                      Icons.lock_outline,
                      color: EfoyColors.navy,
                    ),
                    suffixIcon: IconButton(
                      onPressed: () {
                        setState(() => _obscureSecret = !_obscureSecret);
                      },
                      icon: Icon(
                        _obscureSecret
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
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
                const SizedBox(height: 16),
                EfoyPrimaryButton(
                  label: s.t('sign_in_btn'),
                  loading: _submitting,
                  onPressed: _submitSecret,
                ),
                if (hasMatchingFingerprint) ...[
                  const SizedBox(height: 8),
                  TextButton.icon(
                    onPressed: () {
                      setState(() {
                        _showSecretForm = false;
                        _errorMessage = null;
                      });
                    },
                    icon: const Icon(
                      Icons.fingerprint_rounded,
                      color: EfoyColors.emerald,
                    ),
                    label: Text(
                      s.t('use_fingerprint_instead'),
                      style: const TextStyle(color: EfoyColors.emerald),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],

        const SizedBox(height: 12),
        Center(
          child: TextButton(
            onPressed: _openOtpReset,
            child: Text(
              s.t('forgot_your_pin'),
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: EfoyColors.emerald,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
