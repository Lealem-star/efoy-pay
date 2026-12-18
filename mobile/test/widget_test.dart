import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';

import 'package:efoy_pay/app.dart';
import 'package:efoy_pay/core/auth/biometric_service.dart';
import 'package:qr_flutter/qr_flutter.dart';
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
import 'package:efoy_pay/features/profile/presentation/cashier_profile_screen.dart';
import 'package:efoy_pay/features/profile/presentation/cashier_wallet_screen.dart';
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
  bool operationalGateway = false,
}) {
  String lastDigitalProvider = 'TELEBIRR';
  String lastTipSantim = '0';
  String lastTotalSantim = '5075';
  String lastOrderStatus = 'AWAITING_PAYMENT';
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
        'gatewayConfigured': operationalGateway,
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
            'operational': operationalGateway,
            'availabilityReason': operationalGateway
                ? 'Active'
                : 'Pending AddisPay configuration',
          },
          if (operationalGateway) ...[
            {
              'code': 'CBE_BIRR',
              'name': 'CBE Birr',
              'supportsQr': true,
              'supportsUssdPush': true,
              'defaultExpirySeconds': 90,
              'operational': true,
              'availabilityReason': 'Active',
            },
            {
              'code': 'MPESA',
              'name': 'M-Pesa',
              'supportsQr': true,
              'supportsUssdPush': true,
              'defaultExpirySeconds': 90,
              'operational': true,
              'availabilityReason': 'Active',
            },
          ],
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
      if (!operationalGateway) {
        return _jsonErr(
          'PROVIDER_NOT_CONFIGURED',
          'AddisPay USSD push integration is not configured yet',
          501,
        );
      }
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      lastDigitalProvider = (body['providerCode'] as String?) ?? 'TELEBIRR';
      lastTipSantim = body['tipAmountSantim']?.toString() ?? '0';
      final tipVal = int.tryParse(lastTipSantim) ?? 0;
      lastTotalSantim = (5075 + tipVal).toString();
      final channel = (body['channel'] as String?) ?? 'QR';
      return _jsonOk({
        'paymentAttemptId': 'att-1',
        'providerCode': lastDigitalProvider,
        'channel': channel,
        'status': 'AWAITING_CUSTOMER_AUTHORIZATION',
        'orderStatus': 'AWAITING_PAYMENT',
        'providerIntentRef': channel == 'QR' ? 'qr-uuid-1' : 'push-uuid-1',
        'checkoutUrl': channel == 'QR'
            ? 'https://uat.checkout.addispay.et/pay/qr-uuid-1'
            : null,
        'feeAmountSantim': '75',
        'tipAmountSantim': lastTipSantim,
        'totalPayableSantim': lastTotalSantim,
        'expiresAt': DateTime.now()
            .toUtc()
            .add(const Duration(minutes: 10))
            .toIso8601String(),
      });
    }
    if (path.endsWith('/orders/ord-1/pay/digital/sync') &&
        request.method == 'POST') {
      lastOrderStatus = 'PAID';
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
        'feeAmountSantim': '75',
        'tipAmountSantim': lastTipSantim,
        'totalPayableSantim': lastTotalSantim,
        'status': 'PAID',
        'settledProviderCode': lastDigitalProvider,
        'isOneTimeSale': true,
        'createdAt': '2026-12-12T12:00:00.000Z',
        'paidAt': DateTime.now().toUtc().toIso8601String(),
        'items': [
          {
            'id': 'item-1',
            'itemName': 'Macchiato',
            'unitPriceSantim': '5000',
            'quantity': 1,
            'lineTotalSantim': '5000',
          }
        ],
      });
    }
    if (path.endsWith('/orders/ord-1') && request.method == 'GET') {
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
        'feeAmountSantim': '75',
        'tipAmountSantim': lastTipSantim,
        'totalPayableSantim': lastTotalSantim,
        'status': lastOrderStatus,
        'settledProviderCode':
            lastOrderStatus == 'PAID' ? lastDigitalProvider : null,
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
      });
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

    // Open Current Sale bottom sheet -> tap Cash
    await tester.tap(find.text('View Sale'));
    await tester.pumpAndSettle();

    expect(find.text('Current Sale'), findsOneWidget);
    await tester.tap(find.text('Cash'));
    await tester.pumpAndSettle();

    expect(find.text('Payment Successful'), findsAtLeastNWidgets(1));
    expect(find.text('EFY-TEST0001'), findsOneWidget);
  });

  testWidgets(
      'View Sale -> QR / Prompt -> Send payment prompt with tip -> Payment Successful',
      (tester) async {
    final controller =
        _buildMockController(role: 'CASHIER', operationalGateway: true);
    await controller.initialize();
    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    await controller.login(identifier: '0911223344', secret: '123456');
    await tester.pumpAndSettle();

    // Add One-Time Sale item
    await tester.tap(find.text('One-Time Sale'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'Item Name'), 'Macchiato');
    await tester.enterText(find.widgetWithText(TextField, 'Sale Amount (ETB)'), '50.00');
    await tester.tap(find.text('Add to Sale'));
    await tester.pumpAndSettle();

    // Open Current Sale bottom sheet -> tap QR / Prompt
    await tester.tap(find.text('View Sale'));
    await tester.pumpAndSettle();

    expect(find.text('Current Sale'), findsOneWidget);
    await tester.tap(find.text('QR / Prompt'));
    await tester.pumpAndSettle();

    // QR Screen is rendered with Sale Summary and bottom Send payment prompt bar
    expect(find.text('Show this QR code to your customer to pay'), findsOneWidget);
    expect(find.byType(QrImageView), findsOneWidget);
    expect(find.text("Customer can't scan? Send payment prompt"), findsOneWidget);

    // Open Send payment prompt bottom sheet
    await tester.tap(find.text("Customer can't scan? Send payment prompt"));
    await tester.pumpAndSettle();

    // Select CBE Birr, enter customer phone + 10.00 ETB tip, tap Send prompt
    await tester.tap(find.text('CBE Birr'));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.widgetWithText(TextField, 'Customer phone (09... / bank account)'),
      '0911223344',
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Tip Amount (ETB)'),
      '10.00',
    );
    await tester.tap(find.text('Send prompt'));
    await tester.pumpAndSettle();

    // Now waiting on USSD_PUSH confirmation with updated 60.75 ETB total
    expect(find.text('Waiting for customer PIN confirmation on CBE_BIRR'),
        findsOneWidget);
    expect(find.text('60.75 ETB'), findsAtLeastNWidgets(1));

    // Refresh Status resolves PAID -> Payment Successful
    final refreshBtn = find.text('Refresh Status');
    await tester.ensureVisible(refreshBtn);
    await tester.pumpAndSettle();
    await tester.tap(refreshBtn);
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
      find.widgetWithText(TextField, 'Customer Phone or Bank Account'),
      '0911223344',
    );
    final sendBtn = find.text('Send Digital Payment Request');
    await tester.scrollUntilVisible(sendBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(sendBtn);
    await tester.pumpAndSettle();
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
    expect(find.byIcon(Icons.logout_rounded), findsNothing);
    expect(find.byIcon(Icons.qr_code_2_rounded), findsNothing);
    expect(find.text('My Wallet'), findsOneWidget);
    expect(find.text('One-Time Sale'), findsOneWidget);
    expect(find.text('My Sales'), findsOneWidget);
    final walletX = tester.getCenter(find.text('My Wallet')).dx;
    final oneTimeX = tester.getCenter(find.text('One-Time Sale')).dx;
    final salesX = tester.getCenter(find.text('My Sales')).dx;
    expect(walletX, lessThan(oneTimeX));
    expect(oneTimeX, lessThan(salesX));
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

    // Step 2 shows masked phone, Login With Fingerprint, Log in with another option, Forgot Password?
    expect(find.text('+25191****44'), findsOneWidget);
    expect(find.text('Login With Fingerprint'), findsOneWidget);
    expect(find.text('Log in with another option'), findsOneWidget);
    expect(find.text('Forgot Password?'), findsOneWidget);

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

  test('loginWithBiometric saves rotated refresh token immediately before loading profile',
      () async {
    final storage = InMemorySessionStorage();
    final bioStorage = InMemoryBiometricPreferenceStorage();
    await bioStorage.writeSettings(
      const BiometricSettingsRecord(
        enabled: true,
        preferredOnLogin: true,
        lastLoginIdentifier: '+251911223344',
        normalizedIdentifier: '+251911223344',
        maskedIdentifier: '+25191****44',
        displayName: 'Tigist Cashier',
        savedRefreshToken: 'refresh-1',
      ),
    );
    var failGetMe = true;
    final usedRefreshTokens = <String>[];
    final mockHttp = MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/auth/refresh')) {
        final token = (jsonDecode(request.body) as Map<String, dynamic>)['refreshToken']
            as String;
        usedRefreshTokens.add(token);
        if (token == 'refresh-1') {
          return _jsonOk({
            'accessToken': 'access-2',
            'refreshToken': 'refresh-2',
          });
        }
        if (token == 'refresh-2') {
          return _jsonOk({
            'accessToken': 'access-3',
            'refreshToken': 'refresh-3',
          });
        }
        return _jsonErr('UNAUTHORIZED', 'Refresh token reuse detected.', 401);
      }
      if (path.endsWith('/auth/me')) {
        if (failGetMe) {
          return http.Response('Gateway error', 502);
        }
        return _jsonOk({
          'id': 'usr-cashier',
          'fullName': 'Tigist Cashier',
          'phone': '+251911223344',
          'role': 'CASHIER',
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
          {'id': 'br-1', 'name': 'Main Branch', 'code': 'MAIN', 'status': 'ACTIVE'},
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
          'industry': {'code': 'RESTAURANT_CAFE', 'name': 'Restaurants & Cafes'},
        });
      }
      if (path.endsWith('/wallets/tips')) {
        return _jsonOk({
          'walletType': 'CASHIER_TIP',
          'currency': 'ETB',
          'availableSantim': '0',
          'totalCreditedSantim': '0',
          'totalDebitedSantim': '0',
        });
      }
      if (path.endsWith('/orders')) {
        return _jsonOk({
          'items': [],
          'pagination': {'page': 1, 'limit': 50, 'total': 0, 'totalPages': 1},
        });
      }
      if (path.endsWith('/payment-providers')) {
        return _jsonOk({'gatewayConfigured': false, 'providers': []});
      }
      if (path.endsWith('/catalog')) {
        return _jsonOk({'categories': [], 'items': []});
      }
      return http.Response('{}', 404);
    });

    final apiClient = ApiClient(
      storage: storage,
      httpClient: mockHttp,
      baseUrl: AppConfig.apiBaseUrl,
    );
    final controller = AppController(
      storage: storage,
      apiClient: apiClient,
      biometricService: StubBiometricAuthService(supported: true, shouldSucceed: true),
      biometricStorage: bioStorage,
    );
    await controller.initialize();

    await expectLater(controller.loginWithBiometric(), throwsA(anything));
    final savedAfterFail = await bioStorage.readSettings();
    expect(savedAfterFail.savedRefreshToken, 'refresh-2');

    failGetMe = false;
    final ok = await controller.loginWithBiometric();
    expect(ok, isTrue);
    expect(usedRefreshTokens, ['refresh-1', 'refresh-2']);
    final savedAfterOk = await bioStorage.readSettings();
    expect(savedAfterOk.savedRefreshToken, 'refresh-3');
  });

  testWidgets('Hosted AddisPay digital checkout renders QR code, link actions, and confirms on sync',
      (tester) async {
    final storage = InMemorySessionStorage();
    final shareStub = StubDeviceShareService();
    var isPaid = false;

    final mockHttp = MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/auth/login')) {
        return _jsonOk({
          'accessToken': 'mock-access',
          'refreshToken': 'mock-refresh',
          'user': {
            'id': 'usr-cashier',
            'fullName': 'Tigist Cashier',
            'phone': '+251911223344',
            'role': 'CASHIER',
            'merchantId': 'mer-1',
            'assignedBranchIds': ['br-1'],
            'preferredLanguage': 'en',
          },
        });
      }
      if (path.endsWith('/auth/me')) {
        return _jsonOk({
          'id': 'usr-cashier',
          'fullName': 'Tigist Cashier',
          'phone': '+251911223344',
          'role': 'CASHIER',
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
          {'id': 'br-1', 'name': 'Main Branch', 'code': 'MAIN', 'status': 'ACTIVE'},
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
          'industry': {'code': 'RESTAURANT_CAFE', 'name': 'Restaurants & Cafes'},
        });
      }
      if (path.endsWith('/wallets/tips')) {
        return _jsonOk({
          'walletType': 'CASHIER_TIP',
          'currency': 'ETB',
          'availableSantim': isPaid ? '500' : '0',
          'totalCreditedSantim': isPaid ? '500' : '0',
          'totalDebitedSantim': '0',
        });
      }
      if (path.endsWith('/payment-providers')) {
        return _jsonOk({
          'gatewayConfigured': true,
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
              'operational': true,
              'availabilityReason': 'Active via AddisPay Hosted Checkout v2',
            },
          ],
        });
      }
      if (path.endsWith('/pricing/quote')) {
        return _jsonOk({
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'baseAmountSantim': '10000',
          'taxSantim': '0',
          'platformFeeSantim': '150',
          'providerFeeSantim': '0',
          'feeAmountSantim': '150',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10150',
          'appliedScope': 'GLOBAL',
        });
      }
      if (path.endsWith('/orders') && request.method == 'POST') {
        return _jsonOk({
          'id': 'ord-dig-1',
          'merchantId': 'mer-1',
          'branchId': 'br-1',
          'cashierUserId': 'usr-cashier',
          'orderNumber': 2,
          'referenceCode': 'EFY-HOSTED1',
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'taxSantim': '0',
          'baseAmountSantim': '10000',
          'feeAmountSantim': '0',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10000',
          'status': 'DRAFT',
          'isOneTimeSale': true,
          'createdAt': '2026-12-18T06:00:00.000Z',
          'items': const [],
        }, status: 201);
      }
      if (path.endsWith('/orders/ord-dig-1/confirm')) {
        return _jsonOk({
          'id': 'ord-dig-1',
          'merchantId': 'mer-1',
          'branchId': 'br-1',
          'cashierUserId': 'usr-cashier',
          'orderNumber': 2,
          'referenceCode': 'EFY-HOSTED1',
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'taxSantim': '0',
          'baseAmountSantim': '10000',
          'feeAmountSantim': '150',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10150',
          'status': 'AWAITING_PAYMENT',
          'isOneTimeSale': true,
          'createdAt': '2026-12-18T06:00:00.000Z',
          'items': const [],
        });
      }
      if (path.endsWith('/orders/ord-dig-1/pay/digital')) {
        return _jsonOk({
          'paymentAttemptId': 'att-dig-1',
          'orderId': 'ord-dig-1',
          'referenceCode': 'EFY-HOSTED1',
          'providerCode': 'TELEBIRR',
          'channel': 'QR',
          'status': 'AWAITING_CUSTOMER_AUTHORIZATION',
          'providerIntentRef': 'uuid-hosted-1',
          'checkoutUrl': 'https://uat.checkout.addispay.et/pay/uuid-hosted-1',
          'qrPayload': 'https://uat.checkout.addispay.et/pay/uuid-hosted-1',
          'totalPayableSantim': '10150',
          'expiresAt': '2026-12-18T06:30:00.000Z',
          'idempotentReplay': false,
        });
      }
      if (path.endsWith('/orders/ord-dig-1/pay/digital/sync')) {
        return _jsonOk({
          'id': 'ord-dig-1',
          'merchantId': 'mer-1',
          'branchId': 'br-1',
          'cashierUserId': 'usr-cashier',
          'orderNumber': 2,
          'referenceCode': 'EFY-HOSTED1',
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'taxSantim': '0',
          'baseAmountSantim': '10000',
          'feeAmountSantim': '150',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10150',
          'status': isPaid ? 'PAID' : 'AWAITING_PAYMENT',
          'settledProviderCode': isPaid ? 'TELEBIRR' : null,
          'isOneTimeSale': true,
          'createdAt': '2026-12-18T06:00:00.000Z',
          'items': const [],
          'paymentAttempts': [
            {
              'id': 'att-dig-1',
              'channel': 'QR',
              'status': isPaid ? 'SUCCESSFUL' : 'AWAITING_CUSTOMER_AUTHORIZATION',
              'amountRequestedSantim': '10150',
              'providerIntentRef': 'uuid-hosted-1',
              'checkoutUrl': 'https://uat.checkout.addispay.et/pay/uuid-hosted-1',
            }
          ],
        });
      }
      if (path.endsWith('/orders') && request.method == 'GET') {
        return _jsonOk({
          'items': [],
          'pagination': {'page': 1, 'limit': 50, 'total': 0, 'totalPages': 1},
        });
      }
      if (path.endsWith('/catalog')) {
        return _jsonOk({'categories': [], 'items': []});
      }
      return http.Response('{}', 404);
    });

    final controller = AppController(
      storage: storage,
      apiClient: ApiClient(
        storage: storage,
        httpClient: mockHttp,
        baseUrl: AppConfig.apiBaseUrl,
      ),
      biometricService: StubBiometricAuthService(),
      biometricStorage: InMemoryBiometricPreferenceStorage(),
      shareService: shareStub,
    );
    await controller.login(identifier: '0911223344', secret: '123456');
    controller.addOneTimeItem(
      itemName: 'Special Kitfo',
      unitPriceSantim: BigInt.from(10000),
    );

    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(
          home: CheckoutScreen(initialProviderCode: 'TELEBIRR'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Account Prompt'), findsOneWidget);
    await tester.tap(find.text('Customer QR'));
    await tester.pumpAndSettle();

    final sendBtn = find.text('Send Digital Payment Request');
    await tester.scrollUntilVisible(sendBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(sendBtn);
    await tester.pumpAndSettle();
    await tester.tap(sendBtn);
    await tester.pumpAndSettle();

    // Pending screen shows scannable QR code and checkout link controls
    expect(find.byType(QrImageView), findsOneWidget);
    expect(find.text('Show this QR code to your customer to pay'), findsOneWidget);

    final openBtn = find.text('Open');
    await tester.scrollUntilVisible(openBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(openBtn);
    await tester.pumpAndSettle();
    await tester.tap(openBtn);
    await tester.pumpAndSettle();
    expect(
      shareStub.lastOpenedUrl,
      'https://uat.checkout.addispay.et/pay/uuid-hosted-1',
    );

    final shareBtn = find.text('Share');
    await tester.scrollUntilVisible(shareBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(shareBtn);
    await tester.pumpAndSettle();
    await tester.tap(shareBtn);
    await tester.pumpAndSettle();
    expect(
      shareStub.lastSharedMessage,
      contains('https://uat.checkout.addispay.et/pay/uuid-hosted-1'),
    );

    isPaid = true;
    final checkBtn = find.text('Refresh Status');
    await tester.scrollUntilVisible(checkBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(checkBtn);
    await tester.pumpAndSettle();
    await tester.tap(checkBtn);
    await tester.pumpAndSettle();

    expect(find.text('Payment Successful'), findsAtLeastNWidgets(1));
  });

  testWidgets('Cashier initiates direct push by bank account and sees instant Payment Successful',
      (tester) async {
    final storage = InMemorySessionStorage();
    String? sentAccount;

    final mockHttp = MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/auth/login')) {
        return _jsonOk({
          'accessToken': 'mock-access',
          'refreshToken': 'mock-refresh',
          'user': {
            'id': 'usr-cashier',
            'fullName': 'Tigist Cashier',
            'phone': '+251911223344',
            'role': 'CASHIER',
            'merchantId': 'mer-1',
            'assignedBranchIds': ['br-1'],
            'preferredLanguage': 'en',
          },
        });
      }
      if (path.endsWith('/auth/me')) {
        return _jsonOk({
          'id': 'usr-cashier',
          'fullName': 'Tigist Cashier',
          'phone': '+251911223344',
          'role': 'CASHIER',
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
          {'id': 'br-1', 'name': 'Main Branch', 'code': 'MAIN', 'status': 'ACTIVE'},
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
          'industry': {'code': 'RESTAURANT_CAFE', 'name': 'Restaurants & Cafes'},
        });
      }
      if (path.endsWith('/wallets/tips')) {
        return _jsonOk({
          'walletType': 'CASHIER_TIP',
          'currency': 'ETB',
          'availableSantim': '0',
          'totalCreditedSantim': '0',
          'totalDebitedSantim': '0',
        });
      }
      if (path.endsWith('/payment-providers')) {
        return _jsonOk({
          'gatewayConfigured': true,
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
              'code': 'CBE_BIRR',
              'name': 'CBE Birr',
              'supportsQr': true,
              'supportsUssdPush': true,
              'defaultExpirySeconds': 90,
              'operational': true,
              'availabilityReason': 'Active via AddisPay Hosted Checkout v2',
            },
          ],
        });
      }
      if (path.endsWith('/pricing/quote')) {
        return _jsonOk({
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'baseAmountSantim': '10000',
          'taxSantim': '0',
          'platformFeeSantim': '150',
          'providerFeeSantim': '0',
          'feeAmountSantim': '150',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10150',
          'appliedScope': 'GLOBAL',
        });
      }
      if (path.endsWith('/orders') && request.method == 'POST') {
        return _jsonOk({
          'id': 'ord-push-1',
          'merchantId': 'mer-1',
          'branchId': 'br-1',
          'cashierUserId': 'usr-cashier',
          'orderNumber': 3,
          'referenceCode': 'EFY-PUSH1',
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'taxSantim': '0',
          'baseAmountSantim': '10000',
          'feeAmountSantim': '0',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10000',
          'status': 'DRAFT',
          'isOneTimeSale': true,
          'createdAt': '2026-12-18T07:00:00.000Z',
          'items': const [],
        }, status: 201);
      }
      if (path.endsWith('/orders/ord-push-1/confirm')) {
        return _jsonOk({
          'id': 'ord-push-1',
          'merchantId': 'mer-1',
          'branchId': 'br-1',
          'cashierUserId': 'usr-cashier',
          'orderNumber': 3,
          'referenceCode': 'EFY-PUSH1',
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'taxSantim': '0',
          'baseAmountSantim': '10000',
          'feeAmountSantim': '150',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10150',
          'status': 'AWAITING_PAYMENT',
          'isOneTimeSale': true,
          'createdAt': '2026-12-18T07:00:00.000Z',
          'items': const [],
        });
      }
      if (path.endsWith('/orders/ord-push-1/pay/digital')) {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        sentAccount = body['customerAccount'] as String?;
        return _jsonOk({
          'paymentAttemptId': 'att-push-1',
          'orderId': 'ord-push-1',
          'referenceCode': 'EFY-PUSH1',
          'providerCode': 'CBE_BIRR',
          'channel': 'USSD_PUSH',
          'status': 'SUCCESSFUL',
          'orderStatus': 'PAID',
          'providerIntentRef': 'uuid-push-1',
          'checkoutUrl': 'https://uat.checkout.addispay.et/pay/uuid-push-1',
          'qrPayload': 'https://uat.checkout.addispay.et/pay/uuid-push-1',
          'totalPayableSantim': '10150',
          'idempotentReplay': false,
        });
      }
      if (path.endsWith('/orders/ord-push-1') && request.method == 'GET') {
        return _jsonOk({
          'id': 'ord-push-1',
          'merchantId': 'mer-1',
          'branchId': 'br-1',
          'cashierUserId': 'usr-cashier',
          'orderNumber': 3,
          'referenceCode': 'EFY-PUSH1',
          'subtotalSantim': '10000',
          'discountSantim': '0',
          'taxSantim': '0',
          'baseAmountSantim': '10000',
          'feeAmountSantim': '150',
          'tipAmountSantim': '0',
          'totalPayableSantim': '10150',
          'status': 'PAID',
          'settledProviderCode': 'CBE_BIRR',
          'isOneTimeSale': true,
          'createdAt': '2026-12-18T07:00:00.000Z',
          'items': const [],
        });
      }
      if (path.endsWith('/orders') && request.method == 'GET') {
        return _jsonOk({
          'items': [],
          'pagination': {'page': 1, 'limit': 50, 'total': 0, 'totalPages': 1},
        });
      }
      if (path.endsWith('/catalog')) {
        return _jsonOk({'categories': [], 'items': []});
      }
      return http.Response('{}', 404);
    });

    final controller = AppController(
      storage: storage,
      apiClient: ApiClient(
        storage: storage,
        httpClient: mockHttp,
        baseUrl: AppConfig.apiBaseUrl,
      ),
      biometricService: StubBiometricAuthService(),
      biometricStorage: InMemoryBiometricPreferenceStorage(),
    );
    await controller.login(identifier: '0911223344', secret: '123456');
    controller.addOneTimeItem(
      itemName: 'Coffee Beans',
      unitPriceSantim: BigInt.from(10000),
    );

    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(
          home: CheckoutScreen(initialProviderCode: 'CBE_BIRR'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(
      find.widgetWithText(TextField, 'Customer Phone or Bank Account'),
      '1000123456789',
    );
    final sendBtn = find.text('Send Digital Payment Request');
    await tester.scrollUntilVisible(sendBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(sendBtn);
    await tester.pumpAndSettle();
    await tester.tap(sendBtn);
    await tester.pumpAndSettle();

    expect(sentAccount, '1000123456789');
    expect(find.text('Payment Successful'), findsAtLeastNWidgets(1));
  });

  testWidgets(
      'CashierWalletScreen omits Settings/PIN/Logout and withdraws tips; CashierProfileScreen holds Profile/Settings/PIN/Logout',
      (tester) async {
    final storage = InMemorySessionStorage();
    String availableTipSantim = '4500';
    final withdrawals = <Map<String, dynamic>>[];

    final mockHttp = MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/auth/login')) {
        return _jsonOk({
          'accessToken': 'mock-access-token',
          'refreshToken': 'mock-refresh-token-123456',
          'user': {
            'id': 'usr-cashier',
            'fullName': 'Tigist Cashier',
            'phone': '+251911223344',
            'role': 'CASHIER',
            'merchantId': 'mer-1',
            'assignedBranchIds': ['br-1'],
            'preferredLanguage': 'en',
          },
        });
      }
      if (path.endsWith('/auth/me')) {
        return _jsonOk({
          'id': 'usr-cashier',
          'fullName': 'Tigist Cashier',
          'phone': '+251911223344',
          'role': 'CASHIER',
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
          {'id': 'br-1', 'name': 'Main Branch', 'code': 'MAIN', 'status': 'ACTIVE', 'isDefault': true},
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
      if (path.endsWith('/payment-providers')) {
        return _jsonOk({
          'gatewayConfigured': true,
          'providers': [],
        });
      }
      if (path.endsWith('/wallets/tips')) {
        return _jsonOk({
          'walletType': 'CASHIER_TIP',
          'currency': 'ETB',
          'availableSantim': availableTipSantim,
          'totalCreditedSantim': '4500',
          'totalDebitedSantim': '0',
        });
      }
      if (path.endsWith('/wallets/tips/withdrawals')) {
        return _jsonOk(withdrawals);
      }
      if (path.endsWith('/wallets/tips/withdraw') && request.method == 'POST') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['destinationType'], 'TELEBIRR');
        expect(body['amountSantim'], '4500');
        availableTipSantim = '0';
        final row = {
          'id': 'wd-1',
          'destinationType': 'TELEBIRR',
          'destinationAccount': '251911223344',
          'amountSantim': '4500',
          'status': 'COMPLETED',
          'providerPayoutRef': 'ADP-B2C-1',
          'requestedAt': '2026-12-18T10:00:00.000Z',
          'completedAt': '2026-12-18T10:00:02.000Z',
        };
        withdrawals.add(row);
        return _jsonOk({
          'withdrawal': row,
          'walletAvailableSantim': '0',
        });
      }
      if (path.endsWith('/orders')) {
        return _jsonOk({
          'items': [],
          'pagination': {'page': 1, 'limit': 25, 'total': 0, 'totalPages': 1},
        });
      }
      if (path.endsWith('/catalog')) {
        return _jsonOk({'categories': [], 'items': []});
      }
      return http.Response('{}', 404);
    });

    final controller = AppController(
      storage: storage,
      apiClient: ApiClient(
        storage: storage,
        httpClient: mockHttp,
        baseUrl: AppConfig.apiBaseUrl,
      ),
      biometricService: StubBiometricAuthService(),
      biometricStorage: InMemoryBiometricPreferenceStorage(),
    );
    await controller.login(identifier: '0911223344', secret: '123456');

    // 1. Verify CashierWalletScreen has Tip Wallet & Withdraw Tips, and NO Settings/Change My PIN/Logout
    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(home: CashierWalletScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('My Wallet'), findsOneWidget);
    expect(find.text('45.00 ETB'), findsOneWidget);
    expect(find.text('Withdraw Tips'), findsOneWidget);
    expect(find.textContaining('Settings'), findsNothing);
    expect(find.text('Change My PIN'), findsNothing);
    expect(find.text('Logout'), findsNothing);

    await tester.tap(find.text('Withdraw Tips'));
    await tester.pumpAndSettle();
    expect(find.text('Withdraw via AddisPay'), findsOneWidget);
    await tester.tap(find.text('Withdraw via AddisPay'));
    await tester.pumpAndSettle();

    expect(find.text('0.00 ETB'), findsOneWidget);
    expect(find.text('Recent Tip Withdrawals'), findsOneWidget);

    // 2. Verify CashierProfileScreen holds Profile, Settings, Change My PIN, and Logout
    await tester.pumpWidget(
      ChangeNotifierProvider<AppController>.value(
        value: controller,
        child: const MaterialApp(home: CashierProfileScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Cashier Profile'), findsOneWidget);
    expect(find.text('Tigist Cashier'), findsOneWidget);
    expect(find.textContaining('Settings'), findsOneWidget);
    expect(find.text('Change My PIN'), findsOneWidget);
    expect(find.text('Logout'), findsOneWidget);
  });

  testWidgets('Forgot Password resets Owner credentials by email directly without PIN toggle',
      (tester) async {
    final storage = InMemorySessionStorage();
    String? requestedEmail;
    Map<String, dynamic>? confirmedBody;

    final mockHttp = MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/auth/recovery/request') && request.method == 'POST') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        requestedEmail = body['email'] as String?;
        return _jsonOk({'sent': true, 'expiresInSeconds': 300});
      }
      if (path.endsWith('/auth/recovery/confirm') && request.method == 'POST') {
        confirmedBody = jsonDecode(request.body) as Map<String, dynamic>;
        return _jsonOk({'reset': true});
      }
      return http.Response('{}', 404);
    });

    final controller = AppController(
      storage: storage,
      apiClient: ApiClient(
        storage: storage,
        httpClient: mockHttp,
        baseUrl: AppConfig.apiBaseUrl,
      ),
      biometricService: StubBiometricAuthService(),
      biometricStorage: InMemoryBiometricPreferenceStorage(),
    );
    await controller.initialize();

    await tester.pumpWidget(EfoyPayApp(controller: controller, autoInitialize: false));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).first, 'owner@zema.et');
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Forgot Password?'));
    await tester.pumpAndSettle();

    expect(find.text('Reset Password by Email'), findsOneWidget);
    expect(find.widgetWithText(TextField, 'Registered Owner Email'), findsOneWidget);

    await tester.tap(find.text('Send Code to Email'));
    await tester.pumpAndSettle();

    expect(requestedEmail, 'owner@zema.et');
    expect(find.text('6-Digit Email Code'), findsOneWidget);
    expect(find.text('New PIN'), findsNothing);

    await tester.enterText(
      find.widgetWithText(TextField, '6-Digit Email Code'),
      '482910',
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'New Password (min 10 chars)'),
      'NewOwnerPass123!',
    );
    await tester.tap(find.text('Verify & Reset Password'));
    await tester.pumpAndSettle();

    expect(confirmedBody?['email'], 'owner@zema.et');
    expect(confirmedBody?['otpCode'], '482910');
    expect(confirmedBody?['newPassword'], 'NewOwnerPass123!');
    expect(find.text('Password Updated Successfully'), findsOneWidget);
  });
}
