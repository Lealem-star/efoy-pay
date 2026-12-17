import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';

import 'package:efoy_pay/app.dart';
import 'package:efoy_pay/core/auth/biometric_service.dart';
import 'package:efoy_pay/core/config/app_config.dart';
import 'package:efoy_pay/core/network/api_client.dart';
import 'package:efoy_pay/core/platform/device_share_service.dart';
import 'package:efoy_pay/core/storage/biometric_storage.dart';
import 'package:efoy_pay/core/storage/session_storage.dart';
import 'package:efoy_pay/core/utils/etb_formatter.dart';
import 'package:efoy_pay/core/utils/phone_utils.dart';
import 'package:efoy_pay/features/owner/presentation/owner_shell_screen.dart';
import 'package:efoy_pay/features/owner/presentation/owner_workspace_screen.dart';
import 'package:efoy_pay/features/pos/presentation/checkout_screen.dart';
import 'package:efoy_pay/features/shared/efoy_widgets.dart';
import 'package:efoy_pay/state/app_controller.dart';

http.Response _jsonOk(dynamic data, {int status = 200}) => http.Response(
      jsonEncode({'success': true, 'data': data}),
      status,
      headers: {'content-type': 'application/json'},
    );

http.Response _jsonErr(String code, String message, int status) =>
    http.Response(
      jsonEncode({
        'success': false,
        'error': {'code': code, 'message': message},
      }),
      status,
      headers: {'content-type': 'application/json'},
    );

AppController _buildMockController({
  required String role,
  BiometricAuthService? biometricService,
  BiometricPreferenceStorage? biometricStorage,
  DeviceShareService? shareService,
}) {
  final storage = InMemorySessionStorage();
  final mockHttp = MockClient((request) async {
    final path = request.url.path;
    if (path.endsWith('/auth/login')) {
      return _jsonOk({
        'accessToken': 'mock-access-token',
        'refreshToken': 'mock-refresh-token-123456',
        'user': {
          'id': role == 'OWNER' ? 'usr-owner' : 'usr-cashier',
          'fullName': role == 'OWNER' ? 'Abebe Owner' : 'Tigist Cashier',
          'phone': '+251911223344',
          'role': role,
          'merchantId': 'mer-1',
          'assignedBranchIds': ['br-1'],
          'preferredLanguage': 'en',
        },
      });
    }
    if (path.endsWith('/auth/refresh')) {
      final decoded = jsonDecode(request.body) as Map<String, dynamic>;
      if (decoded['refreshToken'] == 'mock-refresh-token-123456' ||
          decoded['refreshToken'] == 'rotated-refresh-token-2') {
        return _jsonOk({
          'accessToken': 'mock-access-token-2',
          'refreshToken': 'rotated-refresh-token-2',
        });
      }
      return _jsonErr('UNAUTHORIZED', 'Invalid refresh token', 401);
    }
    if (path.endsWith('/auth/me')) {
      return _jsonOk({
        'id': role == 'OWNER' ? 'usr-owner' : 'usr-cashier',
        'fullName': role == 'OWNER' ? 'Abebe Owner' : 'Tigist Cashier',
        'phone': '+251911223344',
        'role': role,
        'merchantId': 'mer-1',
        'status': 'ACTIVE',
        'preferredLanguage': 'en',
        'branches': [
          {'id': 'br-1', 'name': 'Main Branch', 'code': 'MAIN', 'status': 'ACTIVE'},
        ],
      });
    }
    if (path.endsWith('/branches')) {
      return _jsonOk([
        {
          'id': 'br-1',
          'name': 'Main Branch',
          'code': 'MAIN',
          'status': 'ACTIVE',
          'isDefault': true,
        },
      ]);
    }
    if (path.endsWith('/merchant/profile')) {
      return _jsonOk({
        'id': 'mer-1',
        'businessName': 'Zema Coffee House',
        'displayName': 'Zema Coffee House',
        'primaryPhone': '+251911223344',
        'status': 'ACTIVE',
        'tippingEnabled': true,
        'taxRateBps': 0,
        'maxDiscountBps': 0,
        'industry': {'code': 'RESTAURANT_CAFE', 'name': 'Restaurants & Cafés'},
      });
    }
    if (path.endsWith('/wallets/tips')) {
      return _jsonOk({
        'walletType': 'CASHIER_TIP',
        'currency': 'ETB',
        'availableSantim': '4500',
        'totalCreditedSantim': '4500',
        'totalDebitedSantim': '0',
      });
    }
    if (path.endsWith('/wallets/business')) {
      return _jsonOk({
        'walletType': 'MERCHANT_BUSINESS',
        'currency': 'ETB',
        'availableSantim': '125000',
        'totalCreditedSantim': '125000',
        'totalDebitedSantim': '0',
      });
    }
    if (path.endsWith('/payment-providers')) {
      return _jsonOk({
        'gatewayConfigured': false,
        'providers': [
          {
            'code': 'CASH',
            'name': 'Cash',
            'supportsQr': false,
            'supportsUssdPush': false,
            'defaultExpirySeconds': 0,
            'operational': true,
            'availabilityReason': 'Active',
          },
          {
            'code': 'TELEBIRR',
            'name': 'Telebirr',
            'supportsQr': true,
            'supportsUssdPush': true,
            'defaultExpirySeconds': 90,
            'operational': false,
            'availabilityReason': 'Pending AddisPay configuration',
          },
        ],
      });
    }
    if (path.endsWith('/pricing/quote')) {
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      final base = BigInt.parse(body['baseAmountSantim'].toString());
      final tip = BigInt.tryParse(body['tipAmountSantim']?.toString() ?? '0') ??
          BigInt.zero;
      final isCash = body['providerCode'] == 'CASH';
      final fee = isCash ? BigInt.zero : (base * BigInt.from(150)) ~/ BigInt.from(10000);
      return _jsonOk({
        'subtotalSantim': base.toString(),
        'discountSantim': '0',
        'baseAmountSantim': base.toString(),
        'taxSantim': '0',
        'platformFeeSantim': fee.toString(),
        'providerFeeSantim': '0',
        'feeAmountSantim': fee.toString(),
        'tipAmountSantim': tip.toString(),
        'totalPayableSantim': (base + fee + tip).toString(),
        'appliedScope': isCash ? 'NONE' : 'GLOBAL',
      });
    }
    if (path.endsWith('/orders') && request.method == 'POST') {
      return _jsonOk({
        'id': 'ord-1',
        'merchantId': 'mer-1',
        'branchId': 'br-1',
        'cashierUserId': 'usr-cashier',
        'orderNumber': 1,
        'referenceCode': 'EFY-TEST0001',
        'subtotalSantim': '5000',
        'discountSantim': '0',
        'taxSantim': '0',
        'baseAmountSantim': '5000',
        'feeAmountSantim': '0',
        'tipAmountSantim': '0',
        'totalPayableSantim': '5000',
        'status': 'DRAFT',
        'isOneTimeSale': true,
        'createdAt': '2026-12-12T12:00:00.000Z',
        'items': [
          {
            'id': 'item-1',
            'itemName': 'Macchiato',
            'unitPriceSantim': '5000',
            'quantity': 1,
            'lineTotalSantim': '5000',
          }
        ],
      }, status: 201);
    }
    if (path.endsWith('/orders/ord-1/confirm')) {
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      final isCash = body['providerCode'] == 'CASH';
      final fee = isCash ? '0' : '75';
      final total = isCash ? '5000' : '5075';
      return _jsonOk({
        'id': 'ord-1',
        'merchantId': 'mer-1',
        'branchId': 'br-1',
        'cashierUserId': 'usr-cashier',
        'orderNumber': 1,
        'referenceCode': 'EFY-TEST0001',
        'subtotalSantim': '5000',
        'discountSantim': '0',
        'taxSantim': '0',
        'baseAmountSantim': '5000',
        'feeAmountSantim': fee,
        'tipAmountSantim': '0',
        'totalPayableSantim': total,
        'status': 'AWAITING_PAYMENT',
        'isOneTimeSale': true,
        'createdAt': '2026-12-12T12:00:00.000Z',
        'items': const [],
      });
    }
    if (path.endsWith('/orders/ord-1/pay/cash')) {
      expect(request.headers['Idempotency-Key'], isNotNull);
      return _jsonOk({
        'id': 'ord-1',
        'merchantId': 'mer-1',
        'branchId': 'br-1',
        'cashierUserId': 'usr-cashier',
        'orderNumber': 1,
        'referenceCode': 'EFY-TEST0001',
        'subtotalSantim': '5000',
        'discountSantim': '0',
        'taxSantim': '0',
        'baseAmountSantim': '5000',
        'feeAmountSantim': '0',
        'tipAmountSantim': '0',
        'totalPayableSantim': '5000',
        'status': 'PAID',
        'settledProviderCode': 'CASH',
        'isOneTimeSale': true,
        'createdAt': '2026-12-12T12:00:00.000Z',
        'items': const [],
      });
    }
    if (path.endsWith('/orders/ord-1/pay/digital')) {
      return _jsonErr(
        'PROVIDER_NOT_CONFIGURED',
        'AddisPay USSD push integration is not configured yet',
        501,
      );
    }
    if (path.endsWith('/orders') && request.method == 'GET') {
      return _jsonOk({
        'items': [
          {
            'id': 'ord-hist-1',
            'merchantId': 'mer-1',
            'branchId': 'br-1',
            'cashierUserId': 'usr-cashier',
            'orderNumber': 101,
            'referenceCode': 'EFY-TODAY01',
            'subtotalSantim': '18000',
            'discountSantim': '0',
            'taxSantim': '0',
            'baseAmountSantim': '18000',
            'feeAmountSantim': '0',
            'tipAmountSantim': '500',
            'totalPayableSantim': '18500',
            'status': 'PAID',
            'settledProviderCode': 'CASH',
            'isOneTimeSale': false,
            'createdAt': DateTime.now().toUtc().toIso8601String(),
            'paidAt': DateTime.now().toUtc().toIso8601String(),
            'cashier': {'id': 'usr-cashier', 'fullName': 'Tigist Cashier'},
            'items': [
              {
                'id': 'li-1',
                'itemName': 'Shiro',
                'unitPriceSantim': '18000',
                'quantity': 1,
                'lineTotalSantim': '18000',
              }
            ],
          }
        ],
        'pagination': {'page': 1, 'limit': 50, 'total': 1, 'totalPages': 1},
      });
    }
    if (path.endsWith('/catalog') && request.method == 'GET') {
      return _jsonOk({
        'branchId': 'br-1',
        'categories': [
          {
            'id': 'cat-1',
            'name': 'Food',
            'sortOrder': 1,
            'items': [
              {
                'id': 'ci-1',
                'categoryId': 'cat-1',
                'name': 'Shiro',
                'effectivePriceSantim': '18000',
                'isAvailable': true,
              },
            ],
          }
        ],
        'items': [
          {
            'id': 'ci-1',
            'categoryId': 'cat-1',
            'name': 'Shiro',
            'effectivePriceSantim': '18000',
            'isAvailable': true,
          },
        ],
      });
    }
    if (path.endsWith('/staff') && request.method == 'POST') {
      final decoded = jsonDecode(request.body) as Map<String, dynamic>;
      return _jsonOk({
        'id': 'usr-cashier-new',
        'fullName': decoded['fullName'],
        'phone': '+251922334455',
        'role': 'CASHIER',
        'status': 'ACTIVE',
        'branchId': decoded['branchId'],
        'branchName': 'Main Branch',
        'initialPin': '492817',
      }, status: 201);
    }
    if (path.endsWith('/staff') && request.method == 'GET') {
      return _jsonOk([
        {
          'id': 'usr-cashier',
          'fullName': 'Tigist Cashier',
          'phone': '+251911223355',
          'role': 'CASHIER',
          'status': 'ACTIVE',
          'branches': [
            {'id': 'br-1', 'name': 'Main Branch', 'code': 'MAIN'},
          ],
        }
      ]);
    }
    if (path.endsWith('/wallets/tips/team')) {
      return _jsonOk([
        {
          'cashierId': 'usr-cashier',
          'fullName': 'Tigist Cashier',
          'availableTipSantim': '4500',
          'totalTipsEarnedSantim': '4500',
        }
      ]);
    }
    if (path.endsWith('/merchant/settlements')) {
      return _jsonOk(const []);
    }
    if (path.endsWith('/auth/logout')) {
      return _jsonOk({'loggedOut': true});
    }
    return _jsonOk({});
  });

  final apiClient = ApiClient(storage: storage, httpClient: mockHttp);
  return AppController(
    storage: storage,
    apiClient: apiClient,
    biometricService: biometricService ?? StubBiometricAuthService(),
    biometricStorage: biometricStorage ?? InMemoryBiometricPreferenceStorage(),
    shareService: shareService ?? StubDeviceShareService(),
  );
}

void main() {
  test('EtbFormatter performs exact integer santim math without floating point', () {
    expect(EtbFormatter.tryParseEtbInputToSantim('215.50'), BigInt.from(21550));
    expect(EtbFormatter.tryParseEtbInputToSantim('1000.5'), BigInt.from(100050));
    expect(EtbFormatter.tryParseEtbInputToSantim('0'), isNull);
    expect(EtbFormatter.tryParseEtbInputToSantim('-5'), isNull);
    expect(EtbFormatter.formatEtb('101500'), '1,015.00 ETB');
  });

  test('PhoneUtils normalizes and masks Ethiopian mobile numbers', () {
    expect(PhoneUtils.normalizeEthiopian('0911223344'), '+251911223344');
    expect(PhoneUtils.normalizeEthiopian('+251712345678'), '+251712345678');
    expect(PhoneUtils.normalizeEthiopian('12345'), isNull);
    expect(PhoneUtils.maskEthiopian('0911223344'), '+25191****44');
  });

  testWidgets('Splash screen renders Material 3 and Efoy Pay branding', (tester) async {
    final controller = _buildMockController(role: 'CASHIER');
    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));

    expect(
      find.text('${AppConfig.appName} (${AppConfig.amharicAppName})'),
      findsOneWidget,
    );
    expect(find.text(AppConfig.organization), findsOneWidget);

    final materialApp = tester.widget<MaterialApp>(find.byType(MaterialApp));
    expect(materialApp.theme?.useMaterial3, isTrue);
  });

  testWidgets('Login screen switches between English and Amharic cleanly', (tester) async {
    final controller = _buildMockController(role: 'CASHIER');
    await controller.initialize();
    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    expect(find.text('Enter your phone number to continue'), findsOneWidget);
    expect(find.text('Login'), findsOneWidget);

    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();

    expect(find.text('አማ'), findsOneWidget);
    expect(find.text('ለመቀጠል ስልክ ቁጥርዎን ያስገቡ'), findsOneWidget);
  });

  testWidgets('Cashier login -> POS Home -> One-Time Sale -> Cash checkout succeeds',
      (tester) async {
    final controller = _buildMockController(role: 'CASHIER');
    await controller.initialize();
    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    await controller.login(identifier: '0911223344', secret: '123456');
    await tester.pumpAndSettle();

    expect(find.text('Hello, Tigist Cashier (CASHIER)'), findsOneWidget);
    expect(find.text('45.00'), findsOneWidget); // Cashier tip wallet balance

    // Open One-Time Sale dialog
    await tester.tap(find.text('One-Time Sale'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'Item Name'), 'Macchiato');
    await tester.enterText(find.widgetWithText(TextField, 'Sale Amount (ETB)'), '50.00');
    await tester.tap(find.text('Add to Sale'));
    await tester.pumpAndSettle();

    expect(controller.cartSubtotalSantim, BigInt.from(5000));
    expect(find.text('View Sale'), findsOneWidget);
    expect(find.text('50.00 ETB'), findsOneWidget);

    // Proceed to Cash Checkout
    await tester.tap(find.text('View Sale'));
    await tester.pumpAndSettle();

    expect(find.byType(CheckoutScreen), findsOneWidget);
    await tester.tap(find.text('Record Cash Payment'));
    await tester.pumpAndSettle();

    expect(find.text('Payment Successful'), findsAtLeastNWidgets(1));
    expect(find.text('EFY-TEST0001'), findsOneWidget);
  });

  testWidgets('Digital checkout fails closed (501) without simulating payment success',
      (tester) async {
    final controller = _buildMockController(role: 'CASHIER');
    await controller.login(identifier: '0911223344', secret: '123456');
    controller.addOneTimeItem(
      itemName: 'Macchiato',
      unitPriceSantim: BigInt.from(5000),
    );

    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(
          home: CheckoutScreen(
            initialProviderCode: 'TELEBIRR',
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('0.75 ETB'), findsOneWidget); // 1.5% customer-paid fee
    expect(find.text('50.75 ETB'), findsOneWidget); // customer total
    await tester.enterText(
      find.widgetWithText(TextField, 'Customer Phone (09... / 07...)'),
      '0911223344',
    );
    final sendBtn = find.text('Send Digital Payment Request');
    await tester.scrollUntilVisible(sendBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.tap(sendBtn);
    await tester.pumpAndSettle();

    expect(find.text('Gateway Pending Configuration'), findsAtLeastNWidgets(1));
    expect(find.text('Payment Successful'), findsNothing);
  });

  testWidgets('Cashier is blocked from Owner Mobile Workspace (RBAC)', (tester) async {
    final controller = _buildMockController(role: 'CASHIER');
    await controller.login(identifier: '0911223344', secret: '123456');

    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(
          home: OwnerWorkspaceScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('Access Denied: Only Business Owners can access this workspace.'),
      findsOneWidget,
    );
  });

  testWidgets('POS Home renders without overflow on 320dp compact phone', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = _buildMockController(role: 'CASHIER');
    await controller.login(identifier: '0911223344', secret: '123456');

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    expect(find.text('Hello, Tigist Cashier (CASHIER)'), findsOneWidget);
    expect(find.text('One-Time Sale'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Owner Home renders 5-tab shell cleanly on 900dp tablet', (tester) async {
    tester.view.physicalSize = const Size(900, 1200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final controller = _buildMockController(role: 'OWNER');
    await controller.login(identifier: '0911223344', secret: 'StrongPass123!');

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    expect(find.byType(OwnerShellScreen), findsOneWidget);
    expect(find.text('OWNER'), findsOneWidget);
    expect(find.text('POS Mode'), findsOneWidget);
    expect(find.text('SALES BREAKDOWN TODAY'), findsOneWidget);
    expect(find.text('Tigist Cashier'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Owner navigates across 5 bottom tabs, opens Sales Metrics and POS Mode',
      (tester) async {
    final controller = _buildMockController(role: 'OWNER');
    await controller.login(identifier: '0911223344', secret: 'StrongPass123!');

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    // Tab 1: Sales -> toggle Metrics
    await tester.tap(
      find.descendant(
        of: find.byType(EfoyFloatingNavBar),
        matching: find.text('Sales'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Paid sales'), findsAtLeastNWidgets(1));

    await tester.tap(find.text('Metrics'));
    await tester.pumpAndSettle();
    expect(find.text('Sales by hour'), findsOneWidget);
    expect(find.text('Order outcomes'), findsOneWidget);
    expect(find.text('All tickets started in this period'), findsOneWidget);
    expect(find.text('Tap a sale to see what was sold'), findsOneWidget);

    // Tab 2: Wallet
    await tester.tap(
      find.descendant(
        of: find.byType(EfoyFloatingNavBar),
        matching: find.text('Wallet'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Withdraw Proceeds'), findsOneWidget);
    expect(find.text('TEAM TIPS (CASHIER-OWNED)'), findsOneWidget);

    // Tab 3: Team -> drilldown report
    await tester.tap(
      find.descendant(
        of: find.byType(EfoyFloatingNavBar),
        matching: find.text('Team'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Tap for full sales report'), findsOneWidget);

    // Tab 4: Catalog
    await tester.tap(
      find.descendant(
        of: find.byType(EfoyFloatingNavBar),
        matching: find.text('Catalog'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Food'), findsOneWidget);
    expect(find.text('Shiro'), findsOneWidget);

    // Return Home -> POS Mode
    await tester.tap(
      find.descendant(
        of: find.byType(EfoyFloatingNavBar),
        matching: find.text('Home'),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('POS Mode'));
    await tester.pumpAndSettle();

    expect(find.text('Hello, Abebe Owner (OWNER)'), findsOneWidget);
    expect(find.text('One-Time Sale'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Owner Settings toggles Dark theme and locks app cleanly', (tester) async {
    final controller = _buildMockController(role: 'OWNER');
    await controller.login(identifier: '0911223344', secret: 'StrongPass123!');

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.text('Settings'));
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    expect(find.text('Theme'), findsOneWidget);

    await tester.tap(find.text('Theme'));
    await tester.pumpAndSettle();
    expect(controller.themeMode, ThemeMode.dark);

    await tester.tap(find.text('Lock app now'));
    await tester.pumpAndSettle();
    expect(controller.isAppLocked, isTrue);
    expect(find.text('Enter PIN or Password'), findsOneWidget);
  });

  testWidgets('Cashier is blocked from OwnerShellScreen (RBAC)', (tester) async {
    final controller = _buildMockController(role: 'CASHIER');
    await controller.login(identifier: '0911223344', secret: '123456');

    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(
          home: OwnerShellScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('Access Denied: Only Business Owners can access this workspace.'),
      findsOneWidget,
    );
  });

  testWidgets('Cashier unlocks AppLockScreen using native biometric prompt',
      (tester) async {
    final bioService = StubBiometricAuthService(
      supported: true,
      shouldSucceed: false,
    );
    final bioStorage = InMemoryBiometricPreferenceStorage();
    final controller = _buildMockController(
      role: 'CASHIER',
      biometricService: bioService,
      biometricStorage: bioStorage,
    );
    await controller.initialize();
    await controller.login(
      identifier: '0911223344',
      secret: '123456',
      enableBiometric: true,
    );
    expect(controller.biometricEnabled, isTrue);

    controller.lockApp();
    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    expect(find.text('Login With Fingerprint'), findsOneWidget);
    expect(controller.isAppLocked, isTrue);

    bioService.shouldSucceed = true;
    await tester.tap(find.text('Login With Fingerprint'));
    await tester.pumpAndSettle();

    expect(controller.isAppLocked, isFalse);
    expect(find.text('One-Time Sale'), findsOneWidget);
    expect(bioService.authenticateCalls, greaterThanOrEqualTo(2));
  });

  testWidgets('Two-step LoginScreen transitions from Mobile Number to Fingerprint Login',
      (tester) async {
    final bioService = StubBiometricAuthService(
      supported: true,
      shouldSucceed: false,
    );
    final bioStorage = InMemoryBiometricPreferenceStorage();
    await bioStorage.writeSettings(
      const BiometricSettingsRecord(
        enabled: true,
        preferredOnLogin: true,
        normalizedIdentifier: '+251911223344',
        maskedIdentifier: '+25191****44',
        displayName: 'Tigist Cashier',
        savedRefreshToken: 'mock-refresh-token-123456',
      ),
    );
    final controller = _buildMockController(
      role: 'CASHIER',
      biometricService: bioService,
      biometricStorage: bioStorage,
    );
    await controller.initialize();

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    // Step 1 shows Mobile Number + Next
    expect(find.text('Login'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField).first, '911223344');
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();

    // Step 2 shows masked phone, Login With Fingerprint, Log in with another option, Forgot your PIN?
    expect(find.text('+25191****44'), findsOneWidget);
    expect(find.text('Login With Fingerprint'), findsOneWidget);
    expect(find.text('Log in with another option'), findsOneWidget);
    expect(find.text('Forgot your PIN?'), findsOneWidget);

    bioService.shouldSucceed = true;
    await tester.tap(find.text('Login With Fingerprint'));
    await tester.pumpAndSettle();

    expect(controller.authStatus, AuthStatus.authenticated);
    expect(controller.isAppLocked, isFalse);
    expect(find.text('One-Time Sale'), findsOneWidget);
  });

  testWidgets('MobileSettingsScreen toggles Fingerprint Login & Unlock',
      (tester) async {
    final bioService = StubBiometricAuthService(
      supported: true,
      shouldSucceed: true,
    );
    final bioStorage = InMemoryBiometricPreferenceStorage();
    final controller = _buildMockController(
      role: 'OWNER',
      biometricService: bioService,
      biometricStorage: bioStorage,
    );
    await controller.initialize();
    await controller.login(
      identifier: '0911223344',
      secret: 'StrongPass123!',
      enableBiometric: false,
    );
    expect(controller.biometricEnabled, isFalse);

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.text('Settings'));
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();

    expect(find.text('Fingerprint Login & Unlock'), findsOneWidget);
    await tester.tap(find.text('Fingerprint Login & Unlock'));
    await tester.pumpAndSettle();

    expect(controller.biometricEnabled, isTrue);
  });

  testWidgets('exitToLogin preserves fingerprint login after Step 1 Next',
      (tester) async {
    final bioService = StubBiometricAuthService(
      supported: true,
      shouldSucceed: false,
    );
    final bioStorage = InMemoryBiometricPreferenceStorage();
    final controller = _buildMockController(
      role: 'CASHIER',
      biometricService: bioService,
      biometricStorage: bioStorage,
    );
    await controller.initialize();
    await controller.login(
      identifier: '0911223344',
      secret: '123456',
    );
    expect(controller.canLoginWithBiometric, isTrue);

    await controller.exitToLogin();
    expect(controller.authStatus, AuthStatus.unauthenticated);
    expect(controller.canLoginWithBiometric, isTrue);

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    // Logged-in mobile number stays pre-filled even after exiting to Login Step 1.
    expect(find.text('911223344'), findsOneWidget);
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();

    expect(find.text('Login With Fingerprint'), findsOneWidget);
    expect(find.text('Log in with another option'), findsOneWidget);

    bioService.shouldSucceed = true;
    await tester.tap(find.text('Login With Fingerprint'));
    await tester.pumpAndSettle();

    expect(controller.authStatus, AuthStatus.authenticated);
    expect(find.text('One-Time Sale'), findsOneWidget);

    // Even after full logout, Step 1 remembers the last logged-in phone number.
    await controller.logout();
    await tester.pumpAndSettle();
    expect(controller.authStatus, AuthStatus.unauthenticated);
    expect(find.text('911223344'), findsOneWidget);
  });

  testWidgets('Owner creates cashier with generated PIN and delivers via Copy, SMS, WhatsApp, and Share',
      (tester) async {
    final shareStub = StubDeviceShareService();
    final controller = _buildMockController(
      role: 'OWNER',
      shareService: shareStub,
    );
    await controller.login(identifier: '0911223344', secret: 'StrongPass123!');

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    // Navigate to Team tab and tap Add Employee FAB
    await tester.tap(
      find.descendant(
        of: find.byType(EfoyFloatingNavBar),
        matching: find.text('Team'),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.person_add_alt_1_rounded));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'Full Name'), 'Dawit Cashier');
    await tester.enterText(
      find.widgetWithText(TextField, 'Phone number (09... / 07...)'),
      '0922334455',
    );
    await tester.tap(find.text('Create'));
    await tester.pumpAndSettle();

    // Generated Initial PIN dialog appears immediately (no OTP flow)
    expect(find.text('Cashier Ready to Sign In'), findsOneWidget);
    expect(find.text('492817'), findsOneWidget);

    await tester.tap(find.text('Copy'));
    await tester.pumpAndSettle();
    expect(shareStub.lastCopied, contains('492817'));

    await tester.tap(find.text('SMS'));
    await tester.pumpAndSettle();
    expect(shareStub.lastSmsPhone, '+251922334455');
    expect(shareStub.lastSmsMessage, contains('492817'));

    await tester.tap(find.text('WhatsApp'));
    await tester.pumpAndSettle();
    expect(shareStub.lastWhatsAppPhone, '+251922334455');
    expect(shareStub.lastWhatsAppMessage, contains('492817'));

    await tester.tap(find.text('Share'));
    await tester.pumpAndSettle();
    expect(shareStub.lastSharedMessage, contains('492817'));
  });
}
