import 'dart:convert';
import 'dart:io';

import 'session_storage.dart';

/// Pure-Dart file-backed session storage (avoids Windows Developer Mode plugin symlink errors).
class LocalFileSessionStorage implements SessionStorage {
  LocalFileSessionStorage({String? fileName})
      : _fileName = fileName ?? 'efoy_pay_session_v1.json';

  final String _fileName;

  File get _file => File('${Directory.systemTemp.path}${Platform.pathSeparator}$_fileName');

  Future<Map<String, dynamic>> _readMap() async {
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
    try {
      await _file.writeAsString(jsonEncode(data), flush: true);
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
