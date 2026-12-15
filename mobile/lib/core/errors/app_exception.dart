sealed class AppException implements Exception {
  const AppException(this.message, {this.code});

  final String message;
  final String? code;

  @override
  String toString() => code != null ? '$code: $message' : message;
}

class NetworkException extends AppException {
  const NetworkException(super.message, {super.code = 'NETWORK_ERROR'});
}

class ApiException extends AppException {
  const ApiException(
    super.message, {
    required this.statusCode,
    super.code,
  });

  final int statusCode;

  bool get isUnauthorized => statusCode == 401;
  bool get isProviderNotConfigured =>
      statusCode == 501 ||
      code == 'PROVIDER_NOT_CONFIGURED' ||
      code == 'CAPABILITY_NOT_VERIFIED';
}
