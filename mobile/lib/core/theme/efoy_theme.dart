import 'package:material_ui/material_ui.dart';

class EfoyColors {
  const EfoyColors._();

  static const Color navy = Color(0xFF0F1750);
  static const Color navyDeep = Color(0xFF070C2B);
  static const Color navyLight = Color(0xFF1B2A78);
  static const Color brand = Color(0xFF2F54EB);
  static const Color brandSoft = Color(0xFFE8EDFF);
  static const Color brandInk = Color(0xFF1F3BB3);
  static const Color gold = Color(0xFFFFB81C);
  static const Color goldHover = Color(0xFFD99400);
  static const Color emerald = Color(0xFF11895A);
  static const Color emeraldDark = Color(0xFF0D6B46);
  static const Color emeraldSoft = Color(0xFFDCF4E8);
  static const Color background = Color(0xFFF4F5FA);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color textPrimary = Color(0xFF121A33);
  static const Color textSecondary = Color(0xFF656F8C);
  static const Color border = Color(0xFFE3E6F1);
  static const Color danger = Color(0xFFB4372A);
  static const Color dangerSoft = Color(0xFFFAE6E3);
  static const Color warning = Color(0xFF8F6209);
  static const Color warningSoft = Color(0xFFFDF0D0);
  static const Color info = Color(0xFF0B7F94);
  static const Color infoSoft = Color(0xFFDCF2F6);
  static const Color violet = Color(0xFF6F45C8);
  static const Color violetSoft = Color(0xFFEEE8FA);
  static const Color pink = Color(0xFFC23A7A);
  static const Color pinkSoft = Color(0xFFFBE6F0);

  // Dark palette
  static const Color darkBackground = Color(0xFF0A0E22);
  static const Color darkSurface = Color(0xFF141A36);
  static const Color darkTextPrimary = Color(0xFFE9ECF8);
  static const Color darkTextSecondary = Color(0xFF97A0C4);
  static const Color darkBorder = Color(0xFF252D52);
  static const Color darkBrand = Color(0xFF7D97FF);
  static const Color darkBrandSoft = Color(0xFF1C2650);

  static bool isDark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  static Color bgOf(BuildContext context) =>
      isDark(context) ? darkBackground : background;
  static Color surfaceOf(BuildContext context) =>
      isDark(context) ? darkSurface : surface;
  static Color textPrimaryOf(BuildContext context) =>
      isDark(context) ? darkTextPrimary : textPrimary;
  static Color textSecondaryOf(BuildContext context) =>
      isDark(context) ? darkTextSecondary : textSecondary;
  static Color borderOf(BuildContext context) =>
      isDark(context) ? darkBorder : border;
  static Color brandOf(BuildContext context) =>
      isDark(context) ? darkBrand : brand;
  static Color brandSoftOf(BuildContext context) =>
      isDark(context) ? darkBrandSoft : brandSoft;
}

class EfoyTheme {
  const EfoyTheme._();

  static ThemeData light() => _build(Brightness.light);

  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final bg = isDark ? EfoyColors.darkBackground : EfoyColors.background;
    final surf = isDark ? EfoyColors.darkSurface : EfoyColors.surface;
    final fg = isDark ? EfoyColors.darkTextPrimary : EfoyColors.textPrimary;
    final borderCol = isDark ? EfoyColors.darkBorder : EfoyColors.border;
    final brandCol = isDark ? EfoyColors.darkBrand : EfoyColors.brand;
    final btnFg = isDark ? EfoyColors.navyDeep : EfoyColors.surface;

    final base = ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: ColorScheme.fromSeed(
        brightness: brightness,
        seedColor: brandCol,
        primary: brandCol,
        secondary: EfoyColors.gold,
        surface: surf,
        error: isDark ? const Color(0xFFFF8D7D) : EfoyColors.danger,
      ),
      scaffoldBackgroundColor: bg,
    );

    return base.copyWith(
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        foregroundColor: fg,
        elevation: 0,
        scrolledUnderElevation: 0.5,
        centerTitle: false,
        titleTextStyle: TextStyle(
          inherit: true,
          color: fg,
          fontSize: 18,
          fontWeight: FontWeight.w800,
        ),
      ),
      cardTheme: CardThemeData(
        color: surf,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: borderCol),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surf,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: borderCol),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: borderCol),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: brandCol, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: EfoyColors.danger),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: brandCol,
          foregroundColor: btnFg,
          minimumSize: const Size(double.infinity, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          textStyle: const TextStyle(
            inherit: true,
            fontSize: 14.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: brandCol,
          side: BorderSide(color: brandCol, width: 1.3),
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          textStyle: const TextStyle(
            inherit: true,
            fontSize: 14.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}
