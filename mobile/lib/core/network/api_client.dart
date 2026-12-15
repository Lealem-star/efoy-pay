import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../errors/app_exception.dart';
import '../storage/session_storage.dart';

typedef TokenPair = ({String accessToken, String refreshToken});

class ApiClient {
  ApiClient({
    required this.storage,
    http.Client? httpClient,
    String? baseUrl,
    this.onSessionExpired,
    this.onTokenRefreshed,
  })  : _httpClient = httpClient ?? http.Client(),
        _baseUrl = (baseUrl ?? AppConfig.apiBaseUrl).replaceAll(RegExp(r'/+$'), '');

  final SessionStorage storage;
  final http.Client _httpClient;
  final String _baseUrl;
  final void Function()? onSessionExpired;
  final Future<void> Function(TokenPair tokens)? onTokenRefreshed;

  Future<TokenPair?>? _refreshInFlight;

  Future<dynamic> getData(
    String path, {
    bool auth = true,
    Map<String, String?>? query,
  }) async {
    return _request(
      method: 'GET',
      path: path,
      auth: auth,
      query: query,
    );
  }

  Future<dynamic> postData(
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
    String? idempotencyKey,
  }) async {
    return _request(
      method: 'POST',
      path: path,
      body: body,
      auth: auth,
      idempotencyKey: idempotencyKey,
    );
  }

  Future<dynamic> patchData(
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
  }) async {
    return _request(
      method: 'PATCH',
      path: path,
      body: body,
      auth: auth,
    );
  }

  Future<dynamic> deleteData(
    String path, {
    bool auth = true,
  }) async {
    return _request(
      method: 'DELETE',
      path: path,
      auth: auth,
    );
  }

  Future<dynamic> _request({
    required String method,
    required String path,
    Map<String, dynamic>? body,
    Map<String, String?>? query,
    bool auth = true,
    String? idempotencyKey,
    bool allowRetryAfterRefresh = true,
  }) async {
    final uri = _buildUri(path, query);
    final headers = <String, String>{
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    };

    if (idempotencyKey != null && idempotencyKey.trim().isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey.trim();
    }

    if (auth) {
      final session = await storage.readSession();
      if (session != null && session.accessToken.isNotEmpty) {
        headers['Authorization'] = 'Bearer ${session.accessToken}';
      }
    }

    final encodedBody = body != null ? jsonEncode(body) : null;

    http.Response response;
    try {
      response = await _sendHttp(method, uri, headers, encodedBody)
          .timeout(AppConfig.requestTimeout);
    } on TimeoutException {
      throw const NetworkException(
        'Request timed out. Please verify your internet connection.',
      );
    } on AppException {
      rethrow;
    } catch (error) {
      throw NetworkException('Unable to reach Efoy Pay server: $error');
    }

    if (response.statusCode == 401 &&
        auth &&
        allowRetryAfterRefresh &&
        path != '/auth/login' &&
        path != '/auth/refresh') {
      final refreshed = await _attemptRefresh();
      if (refreshed != null) {
        return _request(
          method: method,
          path: path,
          body: body,
          query: query,
          auth: auth,
          idempotencyKey: idempotencyKey,
          allowRetryAfterRefresh: false,
        );
      }
      await storage.clearSession();
      onSessionExpired?.call();
    }

    return _decodeResponse(response);
  }

  Future<http.Response> _sendHttp(
    String method,
    Uri uri,
    Map<String, String> headers,
    String? encodedBody,
  ) {
    switch (method) {
      case 'GET':
        return _httpClient.get(uri, headers: headers);
      case 'POST':
        return _httpClient.post(uri, headers: headers, body: encodedBody);
      case 'PATCH':
        return _httpClient.patch(uri, headers: headers, body: encodedBody);
      case 'DELETE':
        return _httpClient.delete(uri, headers: headers);
      default:
        throw ArgumentError('Unsupported HTTP method: $method');
    }
  }

  Uri _buildUri(String path, Map<String, String?>? query) {
    final normalizedPath = path.startsWith('/') ? path : '/$path';
    final raw = Uri.parse('$_baseUrl$normalizedPath');
    if (query == null || query.isEmpty) return raw;
    final filtered = <String, String>{};
    query.forEach((key, value) {
      if (value != null && value.trim().isNotEmpty) {
        filtered[key] = value.trim();
      }
    });
    return raw.replace(queryParameters: filtered.isEmpty ? null : filtered);
  }

  Future<TokenPair?> _attemptRefresh() {
    if (_refreshInFlight != null) {
      return _refreshInFlight!;
    }
    _refreshInFlight = _doRefresh().whenComplete(() {
      _refreshInFlight = null;
    });
    return _refreshInFlight!;
  }

  Future<TokenPair?> _doRefresh() async {
    final existing = await storage.readSession();
    if (existing == null || existing.refreshToken.isEmpty) return null;
    try {
      final response = await _httpClient
          .post(
            _buildUri('/auth/refresh', null),
            headers: const {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            body: jsonEncode({'refreshToken': existing.refreshToken}),
          )
          .timeout(AppConfig.requestTimeout);

      if (response.statusCode < 200 || response.statusCode >= 300) {
        return null;
      }
      final payload = _decodeResponse(response);
      if (payload is Map<String, dynamic>) {
        final access = payload['accessToken'] as String?;
        final refresh = payload['refreshToken'] as String?;
        if (access != null && refresh != null) {
          final updated = (accessToken: access, refreshToken: refresh);
          await storage.writeSession(
            StoredAuthSession(
              accessToken: access,
              refreshToken: refresh,
              preferredBranchId: existing.preferredBranchId,
            ),
          );
          if (onTokenRefreshed != null) {
            await onTokenRefreshed!(updated);
          }
          return updated;
        }
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  dynamic _decodeResponse(http.Response response) {
    Map<String, dynamic>? jsonBody;
    if (response.body.isNotEmpty) {
      try {
        final decoded = jsonDecode(response.body);
        if (decoded is Map<String, dynamic>) {
          jsonBody = decoded;
        }
      } catch (_) {
        jsonBody = null;
      }
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (jsonBody != null && jsonBody.containsKey('data')) {
        return jsonBody['data'];
      }
      return jsonBody;
    }

    final errObj = jsonBody?['error'] as Map<String, dynamic>?;
    final code = errObj?['code'] as String?;
    final message = (errObj?['message'] as String?) ??
        (jsonBody?['message'] as String?) ??
        'Request failed with status ${response.statusCode}';

    throw ApiException(
      message,
      statusCode: response.statusCode,
      code: code,
    );
  }
}
