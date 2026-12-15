import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// SCREEN 04 — OTP Verification & Cashier PIN Setup/Reset
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    this.initialPhone = '',
  });

  final String initialPhone;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final _phoneCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _newPinCtrl = TextEditingController();

  bool _otpRequested = false;
  bool _sendingOtp = false;
  bool _verifying = false;
  bool _completed = false;
  int _cooldownSeconds = 0;
  int _expirySeconds = 300;
  Timer? _timer;
  String? _error;

  @override
  void initState() {
    super.initState();
    _phoneCtrl.text = widget.initialPhone;
  }

  @override
  void dispose() {
    _timer?.cancel();
    _phoneCtrl.dispose();
    _otpCtrl.dispose();
    _newPinCtrl.dispose();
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

  Future<void> _requestOtp() async {
    final norm = PhoneUtils.normalizeEthiopian(_phoneCtrl.text);
    if (norm == null) {
      setState(() => _error = 'Enter a valid Ethiopian phone number (+251 / 09 / 07)');
      return;
    }

    setState(() {
      _sendingOtp = true;
      _error = null;
    });
    try {
      final ttl = await context.read<AppController>().authRepo.requestPinResetOtp(norm);
      if (mounted) {
        setState(() => _otpRequested = true);
        _startTimers(ttl);
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _sendingOtp = false);
      }
    }
  }

  Future<void> _verifyAndSetPin() async {
    final norm = PhoneUtils.normalizeEthiopian(_phoneCtrl.text);
    if (norm == null) {
      setState(() => _error = 'Enter a valid Ethiopian phone number');
      return;
    }
    if (!RegExp(r'^\d{6}$').hasMatch(_otpCtrl.text.trim())) {
      setState(() => _error = 'OTP code must be exactly 6 digits');
      return;
    }
    if (!RegExp(r'^\d{4,10}$').hasMatch(_newPinCtrl.text.trim())) {
      setState(() => _error = 'New PIN must be 4 to 10 numeric digits');
      return;
    }

    setState(() {
      _verifying = true;
      _error = null;
    });

    try {
      await context.read<AppController>().authRepo.resetPinWithOtp(
        phone: norm,
        otpCode: _otpCtrl.text.trim(),
        newPin: _newPinCtrl.text.trim(),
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
                          child: Icon(Icons.verified_user, color: EfoyColors.emerald, size: 30),
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'POS PIN Updated Successfully',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.navy,
                          ),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'You can now return to the login screen and sign in with your phone number and new PIN.',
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
                          controller: _phoneCtrl,
                          keyboardType: TextInputType.phone,
                          enabled: !_otpRequested,
                          decoration: InputDecoration(
                            labelText: s.t('phone_number'),
                            hintText: '0911223344',
                            prefixIcon: const Icon(Icons.phone_outlined),
                          ),
                        ),
                        const SizedBox(height: 14),
                        if (!_otpRequested)
                          EfoyPrimaryButton(
                            label: s.t('send_otp'),
                            loading: _sendingOtp,
                            onPressed: _requestOtp,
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
                                'OTP window expired. Request a fresh verification code.',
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
                              prefixIcon: const Icon(Icons.sms_outlined),
                              helperText: _expirySeconds > 0
                                  ? 'Expires in ${_expirySeconds}s'
                                  : 'Expired',
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _newPinCtrl,
                            keyboardType: TextInputType.number,
                            obscureText: true,
                            maxLength: 10,
                            decoration: InputDecoration(
                              labelText: s.t('new_pin'),
                              prefixIcon: const Icon(Icons.pin_outlined),
                            ),
                          ),
                          const SizedBox(height: 14),
                          EfoyPrimaryButton(
                            label: s.t('verify_reset'),
                            loading: _verifying,
                            onPressed: _verifyAndSetPin,
                          ),
                          const SizedBox(height: 10),
                          OutlinedButton(
                            onPressed: _cooldownSeconds > 0 || _sendingOtp
                                ? null
                                : _requestOtp,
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
