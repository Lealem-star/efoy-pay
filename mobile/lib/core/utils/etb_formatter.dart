/// Exact integer BigInt santim <-> ETB formatter and parser.
/// Never uses IEEE-754 floating-point arithmetic for monetary math.
class EtbFormatter {
  const EtbFormatter._();

  static BigInt parseSantim(dynamic raw) {
    if (raw == null) return BigInt.zero;
    if (raw is BigInt) return raw;
    if (raw is int) return BigInt.from(raw);
    final str = raw.toString().trim();
    if (str.isEmpty) return BigInt.zero;
    return BigInt.tryParse(str) ?? BigInt.zero;
  }

  /// Parses an ETB decimal string like "215", "215.5", "215.50" into exact santim BigInt.
  /// Returns null if invalid or <= 0 when [requirePositive] is true.
  static BigInt? tryParseEtbInputToSantim(
    String input, {
    bool allowZero = false,
  }) {
    final cleaned = input.trim().replaceAll(',', '');
    if (cleaned.isEmpty) return allowZero ? BigInt.zero : null;
    final match = RegExp(r'^(\d+)(?:\.(\d{1,2}))?$').firstMatch(cleaned);
    if (match == null) return null;

    final wholePart = BigInt.parse(match.group(1)!);
    final fracRaw = match.group(2) ?? '';
    final fracPadded = fracRaw.padRight(2, '0');
    final fracPart = BigInt.parse(fracPadded);
    final total = wholePart * BigInt.from(100) + fracPart;
    if (!allowZero && total <= BigInt.zero) return null;
    return total;
  }

  /// Formats integer santim (e.g. "21500" or BigInt(21500)) as "215.00".
  static String formatAmount(dynamic santimValue) {
    final value = parseSantim(santimValue);
    final isNeg = value < BigInt.zero;
    final abs = isNeg ? -value : value;
    final hundred = BigInt.from(100);
    final whole = abs ~/ hundred;
    final frac = (abs % hundred).toString().padLeft(2, '0');
    final wholeFormatted = _insertCommas(whole.toString());
    return '${isNeg ? '-' : ''}$wholeFormatted.$frac';
  }

  static String formatEtb(dynamic santimValue) => '${formatAmount(santimValue)} ETB';

  static String _insertCommas(String digits) {
    if (digits.length <= 3) return digits;
    final buffer = StringBuffer();
    int count = 0;
    for (int i = digits.length - 1; i >= 0; i--) {
      buffer.write(digits[i]);
      count++;
      if (count % 3 == 0 && i != 0) {
        buffer.write(',');
      }
    }
    return buffer.toString().split('').reversed.join();
  }
}
