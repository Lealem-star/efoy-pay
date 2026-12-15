import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/config/app_config.dart';
import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'otp_verification_screen.dart';

/// Session quick-lock screen matching the adapted Efoy Pay fingerprint screen.
class AppLockScreen extends StatefulWidget {
  const AppLockScreen({super.key});

  @override
  State<AppLockScreen> createState() => _AppLockScreenState();
}

class _AppLockScreenState extends State<AppLockScreen> {
  final _secretCtrl = TextEditingController();
  bool _obscure = true;
  bool _submitting = false;
  bool _biometricBusy = false;
  bool _showSecretForm = false;
  bool _autoPrompted = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _autoPrompted) return;
      _autoPrompted = true;
      final c = context.read<AppController>();
      if (c.biometricEnabled) {
        _unlockWithBiometric(silentCancel: true);
      } else {
        setState(() => _showSecretForm = true);
      }
    });
  }

  @override
  void dispose() {
    _secretCtrl.dispose();
    super.dispose();
  }

  Future<void> _unlockWithBiometric({bool silentCancel = false}) async {
    if (_biometricBusy || _submitting) return;
    setState(() {
      _biometricBusy = true;
      _error = null;
    });
    try {
      final ok = await context.read<AppController>().unlockWithBiometric();
      if (!ok && mounted && !silentCancel) {
        setState(() {
          _error = context.read<AppController>().strings.t('biometric_failed');
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = AppController.formatError(e);
        });
      }
    } finally {
      if (mounted) {
        setState(() => _biometricBusy = false);
      }
    }
  }

  Future<void> _unlock() async {
    if (_secretCtrl.text.trim().length < 4) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await context.read<AppController>().unlockWithSecret(_secretCtrl.text.trim());
    } catch (e) {
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = AppController.formatError(e);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<AppController>();
    final s = controller.strings;
    final user = controller.user;
    final maskedPhone = user?.phone != null
        ? PhoneUtils.maskEthiopian(user!.phone!)
        : (user?.email ?? '');
    final showBiometric = controller.biometricEnabled;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bottomSurface = isDark ? const Color(0xFF0B111E) : const Color(0xFFF6F8FA);
    final cardColor = isDark ? const Color(0xFF131D2E) : Colors.white;
    final textPrimary = isDark ? Colors.white : EfoyColors.textPrimary;
    final textSecondary = isDark ? Colors.white70 : EfoyColors.textSecondary;

    return Scaffold(
      backgroundColor: bottomSurface,
      body: Stack(
        children: [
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
                    const Align(
                      alignment: Alignment.centerRight,
                      child: LanguageSwitchButton(compact: true),
                    ),
                    const SizedBox(height: 12),
                    const Center(child: EfoyLogoMark(size: 64)),
                    const SizedBox(height: 12),
                    Text(
                      s.t('app_name'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.4,
                      ),
                    ),
                    const SizedBox(height: 22),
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
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Align(
                            alignment: Alignment.centerLeft,
                            child: IconButton(
                              tooltip: 'Back to Login',
                              padding: EdgeInsets.zero,
                              constraints: const BoxConstraints(),
                              icon: Icon(
                                Icons.arrow_back_rounded,
                                color: textPrimary,
                              ),
                              onPressed: () =>
                                  context.read<AppController>().exitToLogin(),
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Center(
                            child: CircleAvatar(
                              radius: 26,
                              backgroundColor: EfoyColors.emeraldSoft,
                              child: Icon(
                                Icons.person_rounded,
                                color: EfoyColors.emerald,
                                size: 28,
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          if ((user?.fullName ?? '').isNotEmpty)
                            Text(
                              user!.fullName,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: textPrimary,
                              ),
                            ),
                          if (maskedPhone.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              maskedPhone,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 15.5,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.4,
                                color: textSecondary,
                              ),
                            ),
                          ],
                          if (_error != null) ...[
                            const SizedBox(height: 14),
                            EfoyErrorBanner(message: _error!),
                          ],
                          if (showBiometric && !_showSecretForm) ...[
                            const SizedBox(height: 22),
                            Center(
                              child: InkWell(
                                onTap: _biometricBusy
                                    ? null
                                    : () => _unlockWithBiometric(),
                                borderRadius: BorderRadius.circular(999),
                                child: Container(
                                  width: 82,
                                  height: 82,
                                  decoration: const BoxDecoration(
                                    color: EfoyColors.emeraldSoft,
                                    shape: BoxShape.circle,
                                  ),
                                  child: _biometricBusy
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
                              onPressed: _biometricBusy
                                  ? null
                                  : () => _unlockWithBiometric(),
                              child: Text(
                                s.t('login_with_fingerprint_title'),
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                  color: EfoyColors.emerald,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
                            Center(
                              child: TextButton(
                                onPressed: () {
                                  setState(() {
                                    _showSecretForm = true;
                                    _error = null;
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
                            TextField(
                              controller: _secretCtrl,
                              obscureText: _obscure,
                              keyboardType: TextInputType.visiblePassword,
                              onSubmitted: (_) => _unlock(),
                              decoration: InputDecoration(
                                labelText: 'Enter PIN or Password',
                                suffixIcon: IconButton(
                                  icon: Icon(
                                    _obscure
                                        ? Icons.visibility_outlined
                                        : Icons.visibility_off_outlined,
                                  ),
                                  onPressed: () => setState(
                                    () => _obscure = !_obscure,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 16),
                            EfoyPrimaryButton(
                              label: 'Unlock',
                              icon: Icons.lock_open_rounded,
                              loading: _submitting,
                              onPressed: _unlock,
                            ),
                            if (showBiometric) ...[
                              const SizedBox(height: 8),
                              TextButton.icon(
                                onPressed: () {
                                  setState(() {
                                    _showSecretForm = false;
                                    _error = null;
                                  });
                                },
                                icon: const Icon(
                                  Icons.fingerprint_rounded,
                                  color: EfoyColors.emerald,
                                ),
                                label: Text(
                                  s.t('use_fingerprint_instead'),
                                  style: const TextStyle(
                                    color: EfoyColors.emerald,
                                  ),
                                ),
                              ),
                            ],
                          ],
                          const SizedBox(height: 12),
                          Center(
                            child: TextButton(
                              onPressed: () {
                                Navigator.of(context).push(
                                  MaterialPageRoute(
                                    builder: (_) => OtpVerificationScreen(
                                      initialPhone: user?.phone ?? '',
                                    ),
                                  ),
                                );
                              },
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
                      ),
                    ),
                    const SizedBox(height: 24),
                    Center(
                      child: Text(
                        '© ${AppConfig.organization}',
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
}
