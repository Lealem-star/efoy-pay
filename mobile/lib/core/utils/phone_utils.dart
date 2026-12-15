class PhoneUtils {
  const PhoneUtils._();

  /// Normalizes Ethiopian phone input (09..., 07..., 9..., 7..., +2519...) to +2519/7XXXXXXXX.
  /// Returns null if the input does not match a valid 9-digit local mobile pattern.
  static String? normalizeEthiopian(String raw) {
    final stripped = raw.replaceAll(RegExp(r'[\s\-()]'), '');
    if (RegExp(r'^\+251[79]\d{8}$').hasMatch(stripped)) {
      return stripped;
    }
    if (RegExp(r'^251[79]\d{8}$').hasMatch(stripped)) {
      return '+$stripped';
    }
    if (RegExp(r'^0[79]\d{8}$').hasMatch(stripped)) {
      return '+251${stripped.substring(1)}';
    }
    if (RegExp(r'^[79]\d{8}$').hasMatch(stripped)) {
      return '+251$stripped';
    }
    return null;
  }

  /// Masks middle digits for customer-facing pending screens (e.g. +251 91****34).
  static String maskEthiopian(String raw) {
    final norm = normalizeEthiopian(raw) ?? raw.trim();
    if (norm.length < 8) return norm;
    final prefix = norm.substring(0, 6);
    final suffix = norm.substring(norm.length - 2);
    return '$prefix****$suffix';
  }
}
