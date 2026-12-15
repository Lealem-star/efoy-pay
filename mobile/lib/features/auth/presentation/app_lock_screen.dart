import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/config/app_config.dart';
import '../../../core/theme/efoy_theme.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'otp_verification_screen.dart';

/// Session quick-lock overlay (requires real backend credential verification to unlock).
class AppLockScreen extends StatefulWidget {
  const AppLockScreen({super.key});

  @override
  State<AppLockScreen> createState() => _AppLockScreenState();
}

class _AppLockScreenState extends State<AppLockScreen> {
  final _secretCtrl = TextEditingController();
  bool _obscure = true;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _secretCtrl.dispose();
    super.dispose();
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
    final user = controller.user;
    final maskedPhone = user?.phone != null
        ? PhoneUtils.maskEthiopian(user!.phone!)
        : (user?.email ?? '');

    return Scaffold(
      body: Container(
        width: double.infinity,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: [EfoyColors.navy, EfoyColors.navyDeep],
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 380),
                child: Column(
                  children: [
                    const EfoyLogoMark(size: 72),
                    const SizedBox(height: 14),
                    const Text(
                      AppConfig.appName,
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'App locked. Verify your credentials to continue.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.78),
                        fontSize: 13.5,
                      ),
                    ),
                    const SizedBox(height: 22),
                    Container(
                      padding: const EdgeInsets.all(22),
                      decoration: BoxDecoration(
                        color: EfoyColors.surface,
                        borderRadius: BorderRadius.circular(26),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const CircleAvatar(
                            radius: 28,
                            backgroundColor: EfoyColors.brandSoft,
                            child: Icon(
                              Icons.lock_outline_rounded,
                              color: EfoyColors.brand,
                              size: 28,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            user?.fullName ?? 'Efoy Pay User',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: EfoyColors.textPrimary,
                            ),
                          ),
                          if (maskedPhone.isNotEmpty)
                            Text(
                              maskedPhone,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: EfoyColors.textSecondary,
                              ),
                            ),
                          const SizedBox(height: 16),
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
                                onPressed: () =>
                                    setState(() => _obscure = !_obscure),
                              ),
                            ),
                          ),
                          if (_error != null) ...[
                            const SizedBox(height: 10),
                            Text(
                              _error!,
                              style: const TextStyle(
                                color: EfoyColors.danger,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                          const SizedBox(height: 16),
                          EfoyPrimaryButton(
                            label: 'Unlock',
                            icon: Icons.lock_open_rounded,
                            loading: _submitting,
                            onPressed: _unlock,
                          ),
                          const SizedBox(height: 10),
                          TextButton(
                            onPressed: () {
                              Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => OtpVerificationScreen(
                                    initialPhone: user?.phone ?? '',
                                  ),
                                ),
                              );
                            },
                            child: const Text('Forgot your PIN? Reset via OTP'),
                          ),
                          TextButton(
                            onPressed: () => context.read<AppController>().logout(),
                            child: const Text(
                              'Sign out / Switch account',
                              style: TextStyle(color: EfoyColors.danger),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      '© ${AppConfig.organization}',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.6),
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
