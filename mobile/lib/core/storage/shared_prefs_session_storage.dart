import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'session_storage.dart';

/// Session storage backed by Android SharedPreferences (via native MethodChannel)
/// on Android devices, and pure-Dart temp-file storage in tests/desktop.
class LocalFileSessionStorage implements SessionStorage {
  LocalFileSessionStorage({String? fileName})
      : _fileName = fileName ?? 'efoy_pay_session_v1.json';

  static const MethodChannel _channel = MethodChannel(
    'com.enqopa.efoy_pay/biometric',
  );
  static const String _androidPrefKey = 'efoy_pay_session_store_v1';

  final String _fileName;

  File get _file =>
      File('${Directory.systemTemp.path}${Platform.pathSeparator}$_fileName');

  bool get _useAndroidPrefs =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  Future<Map<String, dynamic>> _readMap() async {
    if (_useAndroidPrefs) {
      try {
        final raw = await _channel.invokeMethod<String>('getPref', {
          'key': _androidPrefKey,
        });
        if (raw != null && raw.trim().isNotEmpty) {
          final decoded = jsonDecode(raw);
          if (decoded is Map<String, dynamic>) return decoded;
        }
      } on MissingPluginException {
        // Fall back to file storage in headless tests.
      } on PlatformException {
        // Fall back cleanly.
      }
    }
    try {
      if (!await _file.exists()) return {};
      final raw = await _file.readAsString();
      if (raw.trim().isEmpty) return {};
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : {};
    } catch (_) {
      return {};
    }
  }

  Future<void> _writeMap(Map<String, dynamic> data) async {
    final encoded = jsonEncode(data);
    if (_useAndroidPrefs) {
      try {
        await _channel.invokeMethod<bool>('setPref', {
          'key': _androidPrefKey,
          'value': encoded,
        });
      } on MissingPluginException {
        // Ignore in headless tests.
      } on PlatformException {
        // Ignore if unavailable.
      }
    }
    try {
      await _file.writeAsString(encoded, flush: true);
    } catch (_) {
      // Ignore storage write failures on constrained environments
    }
  }

  @override
  Future<void> clearSession() async {
    final map = await _readMap();
    map.remove('session');
    await _writeMap(map);
  }

  @override
  Future<String?> readLanguage() async {
    final map = await _readMap();
    return map['language'] as String?;
  }

  @override
  Future<StoredAuthSession?> readSession() async {
    final map = await _readMap();
    final sessionObj = map['session'];
    if (sessionObj is Map<String, dynamic>) {
      return StoredAuthSession.fromJsonString(jsonEncode(sessionObj));
    }
    return null;
  }

  @override
  Future<void> writeLanguage(String langCode) async {
    final map = await _readMap();
    map['language'] = langCode;
    await _writeMap(map);
  }

  @override
  Future<void> writeSession(StoredAuthSession session) async {
    final map = await _readMap();
    map['session'] = session.toJson();
    await _writeMap(map);
  }
}
