class AppConfig {
  const AppConfig._();

  static const String appName = 'Efoy Pay';
  static const String amharicAppName = 'እፎይ ፔይ';
  static const String organization = 'Enqopa Technologies PLC';

  static const String environment = String.fromEnvironment(
    'APP_ENV',
    defaultValue: 'development',
  );

  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000/api/v1',
  );

  static const Duration requestTimeout = Duration(seconds: 15);
}
