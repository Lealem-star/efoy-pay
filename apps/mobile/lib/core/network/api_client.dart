import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../errors/app_exception.dart';

class ApiClient {
  ApiClient({
    http.Client? httpClient,
    String? baseUrl,
  })  : _httpClient = httpClient ?? http.Client(),
        _baseUrl = _normalizeBaseUrl(baseUrl ?? AppConfig.apiBaseUrl);

  final http.Client _httpClient;
  final String _baseUrl;

  static String _normalizeBaseUrl(String raw) {
    return raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
  }

  Future<Map<String, dynamic>> getJson(String path) async {
    final normalizedPath = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$_baseUrl$normalizedPath');

    try {
      final response = await _httpClient
          .get(
            uri,
            headers: const {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
          )
          .timeout(AppConfig.requestTimeout);

      final decoded = _decodeBody(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }

      final errorObj = decoded['error'];
      final message = errorObj is Map<String, dynamic>
          ? (errorObj['message'] as String?) ?? 'Request failed'
          : 'Request failed with status ${response.statusCode}';
      final code = errorObj is Map<String, dynamic>
          ? errorObj['code'] as String?
          : null;

      throw ApiException(
        message,
        statusCode: response.statusCode,
        code: code,
      );
    } on TimeoutException {
      throw const NetworkException(
        'Request timed out while connecting to Efoy Pay API.',
        code: 'TIMEOUT',
      );
    } on AppException {
      rethrow;
    } catch (_) {
      throw const NetworkException(
        'Unable to reach Efoy Pay API.',
      );
    }
  }

  Map<String, dynamic> _decodeBody(String body) {
    if (body.trim().isEmpty) {
      return <String, dynamic>{};
    }
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) {
      return decoded;
    }
    return <String, dynamic>{'data': decoded};
  }

  void dispose() {
    _httpClient.close();
  }
}
