import 'package:material_ui/material_ui.dart';

import 'core/config/app_config.dart';
import 'features/startup/presentation/startup_screen.dart';

class EfoyPayApp extends StatelessWidget {
  const EfoyPayApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF0F766E),
        ),
      ),
      home: const StartupScreen(),
    );
  }
}
