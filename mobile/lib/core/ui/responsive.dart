import 'package:material_ui/material_ui.dart';

class EfoyResponsive {
  const EfoyResponsive._();

  static bool isCompactPhone(BuildContext context) =>
      MediaQuery.sizeOf(context).width < 360;

  static bool isTablet(BuildContext context) =>
      MediaQuery.sizeOf(context).width >= 600;

  static int gridColumns(BuildContext context) {
    final w = MediaQuery.sizeOf(context).width;
    if (w >= 960) return 3;
    if (w >= 600) return 2;
    return 1;
  }

  static double horizontalPadding(BuildContext context) {
    final w = MediaQuery.sizeOf(context).width;
    if (w < 360) return 12;
    if (w >= 600) return 24;
    return 16;
  }
}

/// Centers content nicely on tablets/foldables while stretching full width on phones.
class EfoyResponsiveContainer extends StatelessWidget {
  const EfoyResponsiveContainer({
    super.key,
    required this.child,
    this.maxWidth = 640,
  });

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: child,
      ),
    );
  }
}
