import '../../core/network/api_client.dart';
import '../models/pos_models.dart';

class PosRepository {
  PosRepository(this._api);

  final ApiClient _api;

  Future<({bool gatewayConfigured, List<PaymentProviderInfo> providers})>
      getPaymentProviders() async {
    final data = await _api.getData('/payment-providers') as Map<String, dynamic>;
    final configured = (data['gatewayConfigured'] as bool?) ?? false;
    final list = (data['providers'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(PaymentProviderInfo.fromJson)
        .toList();
    return (gatewayConfigured: configured, providers: list);
  }

  Future<PricingQuote> quotePricing({
    required String branchId,
    required String providerCode,
    required BigInt baseAmountSantim,
    BigInt? discountSantim,
    BigInt? tipAmountSantim,
  }) async {
    final data = await _api.postData(
      '/pricing/quote',
      body: {
        'branchId': branchId,
        'providerCode': providerCode,
        'baseAmountSantim': baseAmountSantim.toString(),
        if (discountSantim != null && discountSantim > BigInt.zero)
          'discountSantim': discountSantim.toString(),
        if (tipAmountSantim != null && tipAmountSantim > BigInt.zero)
          'tipAmountSantim': tipAmountSantim.toString(),
      },
    ) as Map<String, dynamic>;
    return PricingQuote.fromJson(data);
  }

  Future<OrderModel> createOrder({
    required String branchId,
    required List<DraftCartItem> items,
    BigInt? discountSantim,
    BigInt? tipAmountSantim,
  }) async {
    final data = await _api.postData(
      '/orders',
      body: {
        'branchId': branchId,
        'items': items.map((e) => e.toCreatePayload()).toList(),
        if (discountSantim != null && discountSantim > BigInt.zero)
          'discountSantim': discountSantim.toString(),
        if (tipAmountSantim != null && tipAmountSantim > BigInt.zero)
          'tipAmountSantim': tipAmountSantim.toString(),
      },
    ) as Map<String, dynamic>;
    return OrderModel.fromJson(data);
  }

  Future<OrderModel> confirmOrder({
    required String orderId,
    required String providerCode,
    BigInt? discountSantim,
    BigInt? tipAmountSantim,
  }) async {
    final data = await _api.postData(
      '/orders/$orderId/confirm',
      body: {
        'providerCode': providerCode,
        if (discountSantim != null && discountSantim > BigInt.zero)
          'discountSantim': discountSantim.toString(),
        if (tipAmountSantim != null && tipAmountSantim > BigInt.zero)
          'tipAmountSantim': tipAmountSantim.toString(),
      },
    ) as Map<String, dynamic>;
    return OrderModel.fromJson(data);
  }

  Future<OrderModel> recordCashPayment({
    required String orderId,
    required BigInt amountTenderedSantim,
    required String idempotencyKey,
    String? note,
  }) async {
    final data = await _api.postData(
      '/orders/$orderId/pay/cash',
      idempotencyKey: idempotencyKey,
      body: {
        'amountTenderedSantim': amountTenderedSantim.toString(),
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      },
    ) as Map<String, dynamic>;
    return OrderModel.fromJson(data);
  }

  /// Calls the AddisPay digital payment initiation endpoint (USSD/SMS push or QR hosted checkout).
  /// Throws ApiException(501, code: 'PROVIDER_NOT_CONFIGURED') when AddisPay API key is unset.
  Future<Map<String, dynamic>> initiateDigitalPayment({
    required String orderId,
    required String providerCode,
    required String channel, // 'QR' | 'USSD_PUSH'
    required String idempotencyKey,
    String? customerPhone,
    String? customerAccount,
    BigInt? tipAmountSantim,
  }) async {
    final data = await _api.postData(
      '/orders/$orderId/pay/digital',
      idempotencyKey: idempotencyKey,
      body: {
        'providerCode': providerCode,
        'channel': channel,
        if (customerPhone != null && customerPhone.trim().isNotEmpty)
          'customerPhone': customerPhone.trim(),
        if (customerAccount != null && customerAccount.trim().isNotEmpty)
          'customerAccount': customerAccount.trim(),
        if (tipAmountSantim != null)
          'tipAmountSantim': tipAmountSantim.toString(),
      },
    ) as Map<String, dynamic>;
    return data;
  }

  /// Queries backend -> AddisPay /transaction/check-status to verify digital payment status.
  Future<OrderModel> syncDigitalOrderStatus(String orderId) async {
    final data =
        await _api.postData('/orders/$orderId/pay/digital/sync') as Map<String, dynamic>;
    return OrderModel.fromJson(data);
  }

  Future<OrderModel> cancelOrder({
    required String orderId,
    required String reason,
  }) async {
    final data = await _api.postData(
      '/orders/$orderId/cancel',
      body: {'reason': reason.trim()},
    ) as Map<String, dynamic>;
    return OrderModel.fromJson(data);
  }

  Future<({List<OrderModel> items, int total, int page, int totalPages})> listOrders({
    String? branchId,
    String? status,
    String? settledProviderCode,
    String? search,
    DateTime? from,
    DateTime? to,
    int page = 1,
    int limit = 25,
  }) async {
    final data = await _api.getData(
      '/orders',
      query: {
        'branchId': ?branchId,
        'status': ?status,
        'settledProviderCode': ?settledProviderCode,
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
        if (from != null) 'from': from.toUtc().toIso8601String(),
        if (to != null) 'to': to.toUtc().toIso8601String(),
        'page': page.toString(),
        'limit': limit.toString(),
      },
    ) as Map<String, dynamic>;

    final items = (data['items'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(OrderModel.fromJson)
        .toList();
    final pagination = (data['pagination'] as Map<String, dynamic>?) ?? const {};
    return (
      items: items,
      total: (pagination['total'] as int?) ?? items.length,
      page: (pagination['page'] as int?) ?? page,
      totalPages: (pagination['totalPages'] as int?) ?? 1,
    );
  }

  Future<OrderModel> getOrderDetail(String orderId) async {
    final data = await _api.getData('/orders/$orderId') as Map<String, dynamic>;
    return OrderModel.fromJson(data);
  }

  Future<ReceiptModel> getReceipt(String orderId) async {
    final data = await _api.getData('/orders/$orderId/receipt') as Map<String, dynamic>;
    return ReceiptModel.fromJson(data);
  }
}
