import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

class BiometricSettingsRecord {
  const BiometricSettingsRecord({
    required this.enabled,
    this.preferredOnLogin = true,
    this.lastLoginIdentifier,
    this.normalizedIdentifier,
    this.maskedIdentifier,
    this.displayName,
    this.savedRefreshToken,
    this.preferredBranchId,
  });

  final bool enabled;
  final bool preferredOnLogin;
  final String? lastLoginIdentifier;
  final String? normalizedIdentifier;
  final String? maskedIdentifier;
  final String? displayName;
  final String? savedRefreshToken;
  final String? preferredBranchId;

  BiometricSettingsRecord copyWith({
    bool? enabled,
    bool? preferredOnLogin,
    String? lastLoginIdentifier,
    String? normalizedIdentifier,
    String? maskedIdentifier,
    String? displayName,
    String? savedRefreshToken,
    String? preferredBranchId,
    bool clearEnrollmentData = false,
  }) {
    if (clearEnrollmentData) {
      return BiometricSettingsRecord(
        enabled: enabled ?? false,
        preferredOnLogin: preferredOnLogin ?? this.preferredOnLogin,
        lastLoginIdentifier: lastLoginIdentifier ?? this.lastLoginIdentifier,
      );
    }
    return BiometricSettingsRecord(
      enabled: enabled ?? this.enabled,
      preferredOnLogin: preferredOnLogin ?? this.preferredOnLogin,
      lastLoginIdentifier: lastLoginIdentifier ?? this.lastLoginIdentifier,
      normalizedIdentifier: normalizedIdentifier ?? this.normalizedIdentifier,
      maskedIdentifier: maskedIdentifier ?? this.maskedIdentifier,
      displayName: displayName ?? this.displayName,
      savedRefreshToken: savedRefreshToken ?? this.savedRefreshToken,
      preferredBranchId: preferredBranchId ?? this.preferredBranchId,
    );
  }

  Map<String, dynamic> toJson() => {
        'enabled': enabled,
        'preferredOnLogin': preferredOnLogin,
        'lastLoginIdentifier': lastLoginIdentifier,
        'normalizedIdentifier': normalizedIdentifier,
        'maskedIdentifier': maskedIdentifier,
        'displayName': displayName,
        'savedRefreshToken': savedRefreshToken,
        'preferredBranchId': preferredBranchId,
      };

  static BiometricSettingsRecord fromJson(Map<String, dynamic> json) {
    return BiometricSettingsRecord(
      enabled: json['enabled'] == true,
      preferredOnLogin: json['preferredOnLogin'] != false,
      lastLoginIdentifier: json['lastLoginIdentifier'] as String?,
      normalizedIdentifier: json['normalizedIdentifier'] as String?,
      maskedIdentifier: json['maskedIdentifier'] as String?,
      displayName: json['displayName'] as String?,
      savedRefreshToken: json['savedRefreshToken'] as String?,
      preferredBranchId: json['preferredBranchId'] as String?,
    );
  }
}

abstract class BiometricPreferenceStorage {
  Future<void> writeSettings(BiometricSettingsRecord record);
  Future<BiometricSettingsRecord> readSettings();
  Future<void> clearEnrollment();
}

class InMemoryBiometricPreferenceStorage implements BiometricPreferenceStorage {
  BiometricSettingsRecord _record =
      const BiometricSettingsRecord(enabled: false, preferredOnLogin: true);

  @override
  Future<void> writeSettings(BiometricSettingsRecord record) async {
    _record = record;
  }

  @override
  Future<BiometricSettingsRecord> readSettings() async => _record;

  @override
  Future<void> clearEnrollment() async {
    _record = BiometricSettingsRecord(
      enabled: false,
      preferredOnLogin: _record.preferredOnLogin,
      lastLoginIdentifier: _record.lastLoginIdentifier ?? _record.normalizedIdentifier,
    );
  }
}

class AndroidPrefsBiometricStorage implements BiometricPreferenceStorage {
  static const MethodChannel _channel = MethodChannel(
    'com.enqopa.efoy_pay/biometric',
  );
  static const String _prefKey = 'biometric_settings_v1';

  BiometricSettingsRecord _fallback =
      const BiometricSettingsRecord(enabled: false, preferredOnLogin: true);

  @override
  Future<void> writeSettings(BiometricSettingsRecord record) async {
    _fallback = record;
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return;
    }
    try {
      await _channel.invokeMethod<bool>('setPref', {
        'key': _prefKey,
        'value': jsonEncode(record.toJson()),
      });
    } on MissingPluginException {
      // No-op in headless unit tests.
    } on PlatformException {
      // No-op if platform channel unavailable.
    }
  }

  @override
  Future<BiometricSettingsRecord> readSettings() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return _fallback;
    }
    try {
      final raw = await _channel.invokeMethod<String>('getPref', {
        'key': _prefKey,
      });
      if (raw == null || raw.isEmpty) {
        return _fallback;
      }
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        _fallback = BiometricSettingsRecord.fromJson(decoded);
      }
      return _fallback;
    } catch (_) {
      return _fallback;
    }
  }

  @override
  Future<void> clearEnrollment() async {
    final current = await readSettings();
    await writeSettings(
      BiometricSettingsRecord(
        enabled: false,
        preferredOnLogin: current.preferredOnLogin,
        lastLoginIdentifier: current.lastLoginIdentifier ?? current.normalizedIdentifier,
      ),
    );
  }
}
