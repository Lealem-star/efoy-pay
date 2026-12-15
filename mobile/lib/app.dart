import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'core/config/app_config.dart';
import 'core/theme/efoy_theme.dart';
import 'features/auth/presentation/app_lock_screen.dart';
import 'features/auth/presentation/login_screen.dart';
import 'features/owner/presentation/owner_shell_screen.dart';
import 'features/pos/presentation/pos_home_screen.dart';
import 'features/startup/presentation/splash_screen.dart';
import 'state/app_controller.dart';

class EfoyPayApp extends StatefulWidget {
  const EfoyPayApp({
    super.key,
    this.controller,
    this.autoInitialize = true,
  });

  final AppController? controller;
  final bool autoInitialize;

  @override
  State<EfoyPayApp> createState() => _EfoyPayAppState();
}

class _EfoyPayAppState extends State<EfoyPayApp> with WidgetsBindingObserver {
  late final AppController _controller;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _ownsController = widget.controller == null;
    _controller = widget.controller ?? AppController();
    if (widget.autoInitialize) {
      _controller.initialize();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) {
      _controller.onAppBackgrounded();
    } else if (state == AppLifecycleState.resumed) {
      _controller.onAppResumed();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AppController>.value(
      value: _controller,
      child: Consumer<AppController>(
        builder: (context, controller, _) {
          final home = switch (controller.authStatus) {
            AuthStatus.initializing => const SplashScreen(),
            AuthStatus.unauthenticated => const LoginScreen(),
            AuthStatus.authenticated => controller.isAppLocked
                ? const AppLockScreen()
                : (controller.user?.isOwner == true
                    ? const OwnerShellScreen()
                    : const PosHomeScreen()),
          };

          return MaterialApp(
            title: AppConfig.appName,
            debugShowCheckedModeBanner: false,
            theme: EfoyTheme.light(),
            darkTheme: EfoyTheme.dark(),
            themeMode: controller.themeMode,
            home: home,
          );
        },
      ),
    );
  }
}
