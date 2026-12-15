import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Abstraction over device-local biometric authentication (e.g. Android BiometricPrompt).
/// Biometric credentials stay exclusively on the device and are never transmitted or stored
/// on the backend.
abstract class BiometricAuthService {
  Future<bool> isSupported();

  Future<bool> authenticate({
    required String title,
    required String subtitle,
    String negativeButtonText = 'Use PIN / Password',
  });
}

class MethodChannelBiometricService implements BiometricAuthService {
  static const MethodChannel _channel = MethodChannel(
    'com.enqopa.efoy_pay/biometric',
  );

  @override
  Future<bool> isSupported() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return false;
    }
    try {
      final supported = await _channel.invokeMethod<bool>('canAuthenticate');
      return supported ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<bool> authenticate({
    required String title,
    required String subtitle,
    String negativeButtonText = 'Use PIN / Password',
  }) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return false;
    }
    try {
      final ok = await _channel.invokeMethod<bool>('authenticate', {
        'title': title,
        'subtitle': subtitle,
        'negativeButtonText': negativeButtonText,
      });
      return ok ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }
}

class StubBiometricAuthService implements BiometricAuthService {
  StubBiometricAuthService({this.supported = false, this.shouldSucceed = false});

  bool supported;
  bool shouldSucceed;
  int authenticateCalls = 0;

  @override
  Future<bool> isSupported() async => supported;

  @override
  Future<bool> authenticate({
    required String title,
    required String subtitle,
    String negativeButtonText = 'Use PIN / Password',
  }) async {
    authenticateCalls++;
    return shouldSucceed;
  }
}
