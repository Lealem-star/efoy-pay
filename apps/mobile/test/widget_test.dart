import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:efoy_pay/app.dart';
import 'package:efoy_pay/core/config/app_config.dart';

void main() {
  testWidgets('EfoyPayApp renders initialization screen with Material 3',
      (WidgetTester tester) async {
    await tester.pumpWidget(const EfoyPayApp());

    expect(find.text(AppConfig.appName), findsOneWidget);
    expect(
      find.text('${AppConfig.appName} (${AppConfig.amharicAppName})'),
      findsOneWidget,
    );
    expect(find.text(AppConfig.organization), findsOneWidget);

    final materialApp = tester.widget<MaterialApp>(find.byType(MaterialApp));
    expect(materialApp.theme?.useMaterial3, isTrue);
  });
}
