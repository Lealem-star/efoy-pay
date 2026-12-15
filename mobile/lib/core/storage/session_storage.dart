import 'dart:convert';

abstract class SessionStorage {
  Future<void> writeSession(StoredAuthSession session);
  Future<StoredAuthSession?> readSession();
  Future<void> clearSession();
  Future<void> writeLanguage(String langCode);
  Future<String?> readLanguage();
}

class StoredAuthSession {
  const StoredAuthSession({
    required this.accessToken,
    required this.refreshToken,
    this.preferredBranchId,
  });

  final String accessToken;
  final String refreshToken;
  final String? preferredBranchId;

  Map<String, dynamic> toJson() => {
        'accessToken': accessToken,
        'refreshToken': refreshToken,
        if (preferredBranchId != null) 'preferredBranchId': preferredBranchId,
      };

  static StoredAuthSession? fromJsonString(String? raw) {
    if (raw == null || raw.isEmpty) return null;
    try {
      final map = jsonDecode(raw) as Map<String, dynamic>;
      final access = map['accessToken'] as String?;
      final refresh = map['refreshToken'] as String?;
      if (access == null || refresh == null) return null;
      return StoredAuthSession(
        accessToken: access,
        refreshToken: refresh,
        preferredBranchId: map['preferredBranchId'] as String?,
      );
    } catch (_) {
      return null;
    }
  }
}

class InMemorySessionStorage implements SessionStorage {
  StoredAuthSession? _session;
  String? _language;

  @override
  Future<void> clearSession() async {
    _session = null;
  }

  @override
  Future<String?> readLanguage() async => _language;

  @override
  Future<StoredAuthSession?> readSession() async => _session;

  @override
  Future<void> writeLanguage(String langCode) async {
    _language = langCode;
  }

  @override
  Future<void> writeSession(StoredAuthSession session) async {
    _session = session;
  }
}
