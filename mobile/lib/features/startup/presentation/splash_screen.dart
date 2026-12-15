import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/config/app_config.dart';
import '../../../core/theme/efoy_theme.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// SCREEN 01 — Splash Screen & Session Verification
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppController>().strings;
    return Scaffold(
      backgroundColor: EfoyColors.navy,
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const EfoyLogoMark(size: 76),
                const SizedBox(height: 20),
                Text(
                  '${AppConfig.appName} (${AppConfig.amharicAppName})',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: EfoyColors.surface,
                    fontSize: 26,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.3,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  s.t('app_tagline'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Color(0xFFCBD5E1),
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 36),
                const SizedBox(
                  width: 28,
                  height: 28,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.8,
                    color: EfoyColors.gold,
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  s.t('initializing'),
                  style: const TextStyle(
                    color: Color(0xFF94A3B8),
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 48),
                Text(
                  s.t('org'),
                  style: const TextStyle(
                    color: Color(0xFF64748B),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
