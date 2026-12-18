import '../../core/network/api_client.dart';
import '../../core/storage/session_storage.dart';
import '../models/auth_models.dart';

class AuthRepository {
  AuthRepository({
    required ApiClient apiClient,
    required this.storage,
  }) : _api = apiClient;

  final ApiClient _api;
  final SessionStorage storage;

  Future<LoginResult> login({
    required String identifier,
    required String secret,
    String? deviceId,
  }) async {
    final data = await _api.postData(
      '/auth/login',
      auth: false,
      body: {
        'identifier': identifier.trim(),
        'secret': secret,
        'platform': 'MOBILE',
        if (deviceId != null && deviceId.trim().isNotEmpty) 'deviceId': deviceId.trim(),
      },
    ) as Map<String, dynamic>;

    final result = LoginResult.fromJson(data);
    await storage.writeSession(
      StoredAuthSession(
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      ),
    );
    return result;
  }

  Future<UserProfile> getMe() async {
    final data = await _api.getData('/auth/me') as Map<String, dynamic>;
    return UserProfile.fromMeJson(data);
  }

  /// Exchanges a previously authorized refresh token for a fresh rotated session pair.
  Future<String> refreshWithToken(
    String refreshToken, {
    String? preferredBranchId,
  }) async {
    final data = await _api.postData(
      '/auth/refresh',
      auth: false,
      body: {'refreshToken': refreshToken},
    ) as Map<String, dynamic>;

    final access = data['accessToken'] as String?;
    final refresh = data['refreshToken'] as String?;
    if (access == null || refresh == null || access.isEmpty || refresh.isEmpty) {
      throw const FormatException('Invalid refresh response');
    }

    await storage.writeSession(
      StoredAuthSession(
        accessToken: access,
        refreshToken: refresh,
        preferredBranchId: preferredBranchId,
      ),
    );
    return refresh;
  }

  Future<void> logout() async {
    try {
      await _api.postData('/auth/logout');
    } finally {
      await storage.clearSession();
    }
  }

  Future<int> requestEmailRecoveryCode(String email) async {
    final data = await _api.postData(
      '/auth/recovery/request',
      auth: false,
      body: {'email': email.trim().toLowerCase()},
    ) as Map<String, dynamic>;
    return (data['expiresInSeconds'] as int?) ?? 300;
  }

  Future<void> resetWithEmailCode({
    required String email,
    required String otpCode,
    String? newPin,
    String? newPassword,
  }) async {
    await _api.postData(
      '/auth/recovery/confirm',
      auth: false,
      body: {
        'email': email.trim().toLowerCase(),
        'otpCode': otpCode.trim(),
        if (newPin != null && newPin.trim().isNotEmpty) 'newPin': newPin.trim(),
        if (newPassword != null && newPassword.isNotEmpty)
          'newPassword': newPassword,
      },
    );
  }

  Future<void> changePin({
    required String currentPin,
    required String newPin,
  }) async {
    await _api.postData(
      '/auth/pin/change',
      body: {
        'currentPin': currentPin.trim(),
        'newPin': newPin.trim(),
      },
    );
  }
}
