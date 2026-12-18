import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// SCREEN 04 — Business Owner Password Recovery via Email
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    this.initialEmail = '',
  });

  final String initialEmail;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final _emailCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _newPasswordCtrl = TextEditingController();

  bool _obscurePassword = true;
  bool _codeSent = false;
  bool _sendingCode = false;
  bool _verifying = false;
  bool _completed = false;
  int _cooldownSeconds = 0;
  int _expirySeconds = 300;
  Timer? _timer;
  String? _error;

  static final _emailRegex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  @override
  void initState() {
    super.initState();
    _emailCtrl.text = widget.initialEmail;
  }

  @override
  void dispose() {
    _timer?.cancel();
    _emailCtrl.dispose();
    _otpCtrl.dispose();
    _newPasswordCtrl.dispose();
    super.dispose();
  }

  void _startTimers(int expiresInSeconds) {
    _timer?.cancel();
    setState(() {
      _cooldownSeconds = 60;
      _expirySeconds = expiresInSeconds;
    });
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {
        if (_cooldownSeconds > 0) _cooldownSeconds--;
        if (_expirySeconds > 0) _expirySeconds--;
        if (_cooldownSeconds == 0 && _expirySeconds == 0) {
          timer.cancel();
        }
      });
    });
  }

  Future<void> _requestCode() async {
    final email = _emailCtrl.text.trim().toLowerCase();
    if (!_emailRegex.hasMatch(email)) {
      setState(() => _error = 'Enter your registered Owner email address');
      return;
    }

    setState(() {
      _sendingCode = true;
      _error = null;
    });
    try {
      final ttl = await context
          .read<AppController>()
          .authRepo
          .requestEmailRecoveryCode(email);
      if (mounted) {
        setState(() => _codeSent = true);
        _startTimers(ttl);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _sendingCode = false);
      }
    }
  }

  Future<void> _verifyAndReset() async {
    final email = _emailCtrl.text.trim().toLowerCase();
    if (!_emailRegex.hasMatch(email)) {
      setState(() => _error = 'Enter your registered Owner email address');
      return;
    }
    if (!RegExp(r'^\d{6}$').hasMatch(_otpCtrl.text.trim())) {
      setState(() => _error = 'Verification code must be 6 digits');
      return;
    }

    final pass = _newPasswordCtrl.text;
    if (pass.length < 10 ||
        !RegExp(r'[a-z]').hasMatch(pass) ||
        !RegExp(r'[A-Z]').hasMatch(pass) ||
        !RegExp(r'\d').hasMatch(pass)) {
      setState(() => _error =
          'New password must be 10+ chars with uppercase, lowercase, and a number');
      return;
    }

    setState(() {
      _verifying = true;
      _error = null;
    });

    try {
      await context.read<AppController>().authRepo.resetWithEmailCode(
            email: email,
            otpCode: _otpCtrl.text.trim(),
            newPassword: pass,
          );
      if (mounted) {
        setState(() => _completed = true);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _verifying = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppController>().strings;

    return Scaffold(
      appBar: AppBar(title: Text(s.t('otp_title'))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.all(EfoyResponsive.horizontalPadding(context)),
          child: EfoyResponsiveContainer(
            maxWidth: 500,
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: _completed
                    ? Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const CircleAvatar(
                            radius: 28,
                            backgroundColor: EfoyColors.emeraldSoft,
                            child: Icon(Icons.verified_user,
                                color: EfoyColors.emerald, size: 30),
                          ),
                          const SizedBox(height: 16),
                          const Text(
                            'Password Updated Successfully',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: EfoyColors.navy,
                            ),
                          ),
                          const SizedBox(height: 8),
                          const Text(
                            'You can now return to the login screen and sign in with your new password.',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: EfoyColors.textSecondary),
                          ),
                          const SizedBox(height: 20),
                          EfoyPrimaryButton(
                            label: s.t('back_to_login'),
                            onPressed: () => Navigator.of(context).pop(),
                          ),
                        ],
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            s.t('otp_subtitle'),
                            style: const TextStyle(
                              fontSize: 13.5,
                              color: EfoyColors.textSecondary,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 18),
                          if (_error != null) ...[
                            EfoyErrorBanner(message: _error!),
                            const SizedBox(height: 16),
                          ],
                          TextField(
                            controller: _emailCtrl,
                            keyboardType: TextInputType.emailAddress,
                            enabled: !_codeSent,
                            decoration: const InputDecoration(
                              labelText: 'Registered Owner Email',
                              hintText: 'owner@business.et',
                              prefixIcon: Icon(Icons.email_outlined),
                            ),
                          ),
                          const SizedBox(height: 14),
                          if (!_codeSent)
                            EfoyPrimaryButton(
                              label: s.t('send_otp'),
                              loading: _sendingCode,
                              onPressed: _requestCode,
                            )
                          else ...[
                            if (_expirySeconds == 0)
                              Container(
                                margin: const EdgeInsets.only(bottom: 14),
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: EfoyColors.warningSoft,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Text(
                                  'Verification code expired. Request a new code.',
                                  style: TextStyle(
                                    color: EfoyColors.warning,
                                    fontWeight: FontWeight.w600,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ),
                            TextField(
                              controller: _otpCtrl,
                              keyboardType: TextInputType.number,
                              maxLength: 6,
                              decoration: InputDecoration(
                                labelText: s.t('otp_code'),
                                prefixIcon:
                                    const Icon(Icons.mark_email_read_outlined),
                                helperText: _expirySeconds > 0
                                    ? 'Expires in ${_expirySeconds}s'
                                    : 'Expired',
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              controller: _newPasswordCtrl,
                              obscureText: _obscurePassword,
                              decoration: InputDecoration(
                                labelText: 'New Password (min 10 chars)',
                                prefixIcon: const Icon(Icons.lock_outline),
                                suffixIcon: IconButton(
                                  onPressed: () => setState(() =>
                                      _obscurePassword = !_obscurePassword),
                                  icon: Icon(
                                    _obscurePassword
                                        ? Icons.visibility_outlined
                                        : Icons.visibility_off_outlined,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 14),
                            EfoyPrimaryButton(
                              label: s.t('verify_reset'),
                              loading: _verifying,
                              onPressed: _verifyAndReset,
                            ),
                            const SizedBox(height: 10),
                            OutlinedButton(
                              onPressed: _cooldownSeconds > 0 || _sendingCode
                                  ? null
                                  : _requestCode,
                              child: Text(
                                _cooldownSeconds > 0
                                    ? '${s.t('resend_otp')} (${_cooldownSeconds}s)'
                                    : s.t('resend_otp'),
                              ),
                            ),
                          ],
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
