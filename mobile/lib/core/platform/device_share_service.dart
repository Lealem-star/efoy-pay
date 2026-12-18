import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Native device sharing abstraction (Clipboard, SMS app, WhatsApp, and OS Share Sheet)
/// so merchant owners can deliver generated cashier PINs using their own phone without
/// Efoy Pay sending OTP SMS messages on their behalf.
abstract class DeviceShareService {
  Future<void> copyText(String text);

  Future<bool> sendSms({required String phone, required String message});

  Future<bool> sendWhatsApp({required String phone, required String message});

  Future<bool> shareText({required String subject, required String message});

  Future<bool> openUrl(String url);
}

class MethodChannelDeviceShareService implements DeviceShareService {
  static const MethodChannel _channel = MethodChannel(
    'com.enqopa.efoy_pay/share',
  );

  @override
  Future<void> copyText(String text) async {
    await Clipboard.setData(ClipboardData(text: text));
  }

  @override
  Future<bool> sendSms({
    required String phone,
    required String message,
  }) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return false;
    }
    try {
      final ok = await _channel.invokeMethod<bool>('sendSms', {
        'phone': phone,
        'message': message,
      });
      return ok ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
  }) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return false;
    }
    try {
      final ok = await _channel.invokeMethod<bool>('sendWhatsApp', {
        'phone': phone,
        'message': message,
      });
      return ok ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<bool> shareText({
    required String subject,
    required String message,
  }) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return false;
    }
    try {
      final ok = await _channel.invokeMethod<bool>('shareText', {
        'subject': subject,
        'message': message,
      });
      return ok ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<bool> openUrl(String url) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return false;
    }
    try {
      final ok = await _channel.invokeMethod<bool>('openUrl', {
        'url': url,
      });
      return ok ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }
}

class StubDeviceShareService implements DeviceShareService {
  String? lastCopied;
  String? lastSmsPhone;
  String? lastSmsMessage;
  String? lastWhatsAppPhone;
  String? lastWhatsAppMessage;
  String? lastSharedMessage;
  String? lastOpenedUrl;
  bool launchResult = true;

  @override
  Future<void> copyText(String text) async {
    lastCopied = text;
  }

  @override
  Future<bool> sendSms({
    required String phone,
    required String message,
  }) async {
    lastSmsPhone = phone;
    lastSmsMessage = message;
    return launchResult;
  }

  @override
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
  }) async {
    lastWhatsAppPhone = phone;
    lastWhatsAppMessage = message;
    return launchResult;
  }

  @override
  Future<bool> shareText({
    required String subject,
    required String message,
  }) async {
    lastSharedMessage = message;
    return launchResult;
  }

  @override
  Future<bool> openUrl(String url) async {
    lastOpenedUrl = url;
    return launchResult;
  }
}
