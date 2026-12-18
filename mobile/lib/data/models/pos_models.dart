import '../../core/utils/etb_formatter.dart';

class CatalogCategory {
  const CatalogCategory({
    required this.id,
    required this.name,
    this.sortOrder = 0,
    this.status = 'ACTIVE',
  });

  final String id;
  final String name;
  final int sortOrder;
  final String status;

  factory CatalogCategory.fromJson(Map<String, dynamic> json) {
    return CatalogCategory(
      id: (json['id'] as String?) ?? '',
      name: (json['name'] as String?) ?? '',
      sortOrder: (json['sortOrder'] as int?) ?? 0,
      status: (json['status'] as String?) ?? 'ACTIVE',
    );
  }
}

class CatalogItem {
  const CatalogItem({
    required this.id,
    required this.categoryId,
    required this.name,
    required this.effectivePriceSantim,
    required this.effectiveAvailable,
    this.sku,
    this.unitLabel,
  });

  final String id;
  final String categoryId;
  final String name;
  final BigInt effectivePriceSantim;
  final bool effectiveAvailable;
  final String? sku;
  final String? unitLabel;

  factory CatalogItem.fromJson(Map<String, dynamic> json) {
    final priceRaw = json['effectivePriceSantim'] ?? json['priceSantim'];
    final availRaw = json['effectiveAvailable'] ?? json['isAvailable'];
    return CatalogItem(
      id: (json['id'] as String?) ?? '',
      categoryId: (json['categoryId'] as String?) ?? '',
      name: (json['name'] as String?) ?? '',
      effectivePriceSantim: EtbFormatter.parseSantim(priceRaw),
      effectiveAvailable: availRaw == null ? true : (availRaw as bool),
      sku: json['sku'] as String?,
      unitLabel: json['unitLabel'] as String?,
    );
  }
}

class DraftCartItem {
  const DraftCartItem({
    this.catalogItemId,
    required this.itemName,
    required this.unitPriceSantim,
    required this.quantity,
  });

  final String? catalogItemId;
  final String itemName;
  final BigInt unitPriceSantim;
  final int quantity;

  bool get isOneTime => catalogItemId == null;
  BigInt get lineTotalSantim => unitPriceSantim * BigInt.from(quantity);

  DraftCartItem copyWith({int? quantity}) {
    return DraftCartItem(
      catalogItemId: catalogItemId,
      itemName: itemName,
      unitPriceSantim: unitPriceSantim,
      quantity: quantity ?? this.quantity,
    );
  }

  Map<String, dynamic> toCreatePayload() {
    if (catalogItemId != null) {
      return {
        'catalogItemId': catalogItemId,
        'quantity': quantity,
      };
    }
    return {
      'oneTimeItem': {
        'itemName': itemName,
        'unitPriceSantim': unitPriceSantim.toString(),
      },
      'quantity': quantity,
    };
  }
}

class PaymentProviderInfo {
  const PaymentProviderInfo({
    required this.code,
    required this.name,
    required this.supportsQr,
    required this.supportsUssdPush,
    required this.defaultExpirySeconds,
    required this.operational,
    required this.availabilityReason,
  });

  final String code;
  final String name;
  final bool supportsQr;
  final bool supportsUssdPush;
  final int defaultExpirySeconds;
  final bool operational;
  final String availabilityReason;

  factory PaymentProviderInfo.fromJson(Map<String, dynamic> json) {
    return PaymentProviderInfo(
      code: (json['code'] as String?) ?? '',
      name: (json['name'] as String?) ?? '',
      supportsQr: (json['supportsQr'] as bool?) ?? false,
      supportsUssdPush: (json['supportsUssdPush'] as bool?) ?? false,
      defaultExpirySeconds: (json['defaultExpirySeconds'] as int?) ?? 90,
      operational: (json['operational'] as bool?) ?? false,
      availabilityReason: (json['availabilityReason'] as String?) ?? '',
    );
  }
}

class PricingQuote {
  const PricingQuote({
    required this.subtotalSantim,
    required this.discountSantim,
    required this.baseAmountSantim,
    required this.taxSantim,
    required this.platformFeeSantim,
    required this.providerFeeSantim,
    required this.feeAmountSantim,
    required this.tipAmountSantim,
    required this.totalPayableSantim,
    required this.appliedScope,
  });

  final BigInt subtotalSantim;
  final BigInt discountSantim;
  final BigInt baseAmountSantim;
  final BigInt taxSantim;
  final BigInt platformFeeSantim;
  final BigInt providerFeeSantim;
  final BigInt feeAmountSantim;
  final BigInt tipAmountSantim;
  final BigInt totalPayableSantim;
  final String appliedScope;

  factory PricingQuote.fromJson(Map<String, dynamic> json) {
    return PricingQuote(
      subtotalSantim: EtbFormatter.parseSantim(json['subtotalSantim']),
      discountSantim: EtbFormatter.parseSantim(json['discountSantim']),
      baseAmountSantim: EtbFormatter.parseSantim(json['baseAmountSantim']),
      taxSantim: EtbFormatter.parseSantim(json['taxSantim']),
      platformFeeSantim: EtbFormatter.parseSantim(json['platformFeeSantim']),
      providerFeeSantim: EtbFormatter.parseSantim(json['providerFeeSantim']),
      feeAmountSantim: EtbFormatter.parseSantim(json['feeAmountSantim']),
      tipAmountSantim: EtbFormatter.parseSantim(json['tipAmountSantim']),
      totalPayableSantim: EtbFormatter.parseSantim(json['totalPayableSantim']),
      appliedScope: (json['appliedScope'] as String?) ?? 'NONE',
    );
  }
}

class OrderLineModel {
  const OrderLineModel({
    required this.id,
    required this.itemName,
    required this.unitPriceSantim,
    required this.quantity,
    required this.lineTotalSantim,
    this.catalogItemId,
  });

  final String id;
  final String? catalogItemId;
  final String itemName;
  final BigInt unitPriceSantim;
  final int quantity;
  final BigInt lineTotalSantim;

  factory OrderLineModel.fromJson(Map<String, dynamic> json) {
    return OrderLineModel(
      id: (json['id'] as String?) ?? '',
      catalogItemId: json['catalogItemId'] as String?,
      itemName: (json['itemName'] as String?) ?? '',
      unitPriceSantim: EtbFormatter.parseSantim(json['unitPriceSantim']),
      quantity: (json['quantity'] as int?) ?? 1,
      lineTotalSantim: EtbFormatter.parseSantim(json['lineTotalSantim']),
    );
  }
}

class PaymentAttemptModel {
  const PaymentAttemptModel({
    required this.id,
    required this.channel,
    required this.status,
    required this.amountRequestedSantim,
    this.providerIntentRef,
    this.providerTxRef,
    this.checkoutUrl,
    this.expiresAt,
    this.confirmedAt,
  });

  final String id;
  final String channel;
  final String status;
  final BigInt amountRequestedSantim;
  final String? providerIntentRef;
  final String? providerTxRef;
  final String? checkoutUrl;
  final DateTime? expiresAt;
  final DateTime? confirmedAt;

  bool get isUnresolvedDigital =>
      channel != 'CASH' &&
      (status == 'PENDING' ||
          status == 'AWAITING_CUSTOMER_AUTHORIZATION' ||
          status == 'PROCESSING' ||
          status == 'UNKNOWN_RECONCILIATION_REQUIRED');

  factory PaymentAttemptModel.fromJson(Map<String, dynamic> json) {
    return PaymentAttemptModel(
      id: (json['id'] as String?) ?? '',
      channel: (json['channel'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'PENDING',
      amountRequestedSantim: EtbFormatter.parseSantim(json['amountRequestedSantim']),
      providerIntentRef: json['providerIntentRef'] as String?,
      providerTxRef: json['providerTxRef'] as String?,
      checkoutUrl: (json['checkoutUrl'] as String?) ?? (json['qrPayload'] as String?),
      expiresAt: json['expiresAt'] != null
          ? DateTime.tryParse(json['expiresAt'] as String)
          : null,
      confirmedAt: json['confirmedAt'] != null
          ? DateTime.tryParse(json['confirmedAt'] as String)
          : null,
    );
  }
}

class OrderModel {
  const OrderModel({
    required this.id,
    required this.merchantId,
    required this.branchId,
    required this.cashierUserId,
    required this.orderNumber,
    required this.referenceCode,
    required this.subtotalSantim,
    required this.discountSantim,
    required this.taxSantim,
    required this.baseAmountSantim,
    required this.feeAmountSantim,
    required this.tipAmountSantim,
    required this.totalPayableSantim,
    required this.status,
    required this.isOneTimeSale,
    required this.createdAt,
    this.settledProviderCode,
    this.paidAt,
    this.branchName,
    this.cashierName,
    this.items = const [],
    this.paymentAttempts = const [],
  });

  final String id;
  final String merchantId;
  final String branchId;
  final String cashierUserId;
  final int orderNumber;
  final String referenceCode;
  final BigInt subtotalSantim;
  final BigInt discountSantim;
  final BigInt taxSantim;
  final BigInt baseAmountSantim;
  final BigInt feeAmountSantim;
  final BigInt tipAmountSantim;
  final BigInt totalPayableSantim;
  final String status;
  final String? settledProviderCode;
  final bool isOneTimeSale;
  final DateTime createdAt;
  final DateTime? paidAt;
  final String? branchName;
  final String? cashierName;
  final List<OrderLineModel> items;
  final List<PaymentAttemptModel> paymentAttempts;

  PaymentAttemptModel? get activeDigitalAttempt {
    for (final a in paymentAttempts) {
      if (a.isUnresolvedDigital) return a;
    }
    return null;
  }

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    final branchMap = json['branch'] as Map<String, dynamic>?;
    final cashierMap = json['cashier'] as Map<String, dynamic>?;
    return OrderModel(
      id: (json['id'] as String?) ?? '',
      merchantId: (json['merchantId'] as String?) ?? '',
      branchId: (json['branchId'] as String?) ?? '',
      cashierUserId: (json['cashierUserId'] as String?) ?? '',
      orderNumber: (json['orderNumber'] as int?) ?? 0,
      referenceCode: (json['referenceCode'] as String?) ?? '',
      subtotalSantim: EtbFormatter.parseSantim(json['subtotalSantim']),
      discountSantim: EtbFormatter.parseSantim(json['discountSantim']),
      taxSantim: EtbFormatter.parseSantim(json['taxSantim']),
      baseAmountSantim: EtbFormatter.parseSantim(json['baseAmountSantim']),
      feeAmountSantim: EtbFormatter.parseSantim(json['feeAmountSantim']),
      tipAmountSantim: EtbFormatter.parseSantim(json['tipAmountSantim']),
      totalPayableSantim: EtbFormatter.parseSantim(json['totalPayableSantim']),
      status: (json['status'] as String?) ?? 'DRAFT',
      settledProviderCode: json['settledProviderCode'] as String?,
      isOneTimeSale: (json['isOneTimeSale'] as bool?) ?? false,
      createdAt: DateTime.tryParse((json['createdAt'] as String?) ?? '') ??
          DateTime.now(),
      paidAt: json['paidAt'] != null
          ? DateTime.tryParse(json['paidAt'] as String)
          : null,
      branchName: branchMap?['name'] as String?,
      cashierName: cashierMap?['fullName'] as String?,
      items: (json['items'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(OrderLineModel.fromJson)
          .toList(),
      paymentAttempts: (json['paymentAttempts'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(PaymentAttemptModel.fromJson)
          .toList(),
    );
  }
}

class ReceiptModel {
  const ReceiptModel({
    required this.receiptNumber,
    required this.orderNumber,
    required this.merchantName,
    required this.branchName,
    required this.branchCode,
    required this.cashierName,
    required this.paymentMethod,
    required this.currency,
    required this.subtotalSantim,
    required this.discountSantim,
    required this.taxSantim,
    required this.baseAmountSantim,
    required this.feeAmountSantim,
    required this.tipAmountSantim,
    required this.totalPaidSantim,
    required this.items,
    this.merchantTin,
    this.paidAt,
  });

  final String receiptNumber;
  final int orderNumber;
  final String merchantName;
  final String? merchantTin;
  final String branchName;
  final String branchCode;
  final String cashierName;
  final String paymentMethod;
  final String currency;
  final DateTime? paidAt;
  final BigInt subtotalSantim;
  final BigInt discountSantim;
  final BigInt taxSantim;
  final BigInt baseAmountSantim;
  final BigInt feeAmountSantim;
  final BigInt tipAmountSantim;
  final BigInt totalPaidSantim;
  final List<OrderLineModel> items;

  factory ReceiptModel.fromJson(Map<String, dynamic> json) {
    return ReceiptModel(
      receiptNumber: (json['receiptNumber'] as String?) ?? '',
      orderNumber: (json['orderNumber'] as int?) ?? 0,
      merchantName: (json['merchantName'] as String?) ?? '',
      merchantTin: json['merchantTin'] as String?,
      branchName: (json['branchName'] as String?) ?? '',
      branchCode: (json['branchCode'] as String?) ?? '',
      cashierName: (json['cashierName'] as String?) ?? '',
      paymentMethod: (json['paymentMethod'] as String?) ?? 'CASH',
      currency: (json['currency'] as String?) ?? 'ETB',
      paidAt: json['paidAt'] != null
          ? DateTime.tryParse(json['paidAt'] as String)
          : null,
      subtotalSantim: EtbFormatter.parseSantim(json['subtotalSantim']),
      discountSantim: EtbFormatter.parseSantim(json['discountSantim']),
      taxSantim: EtbFormatter.parseSantim(json['taxSantim']),
      baseAmountSantim: EtbFormatter.parseSantim(json['baseAmountSantim']),
      feeAmountSantim: EtbFormatter.parseSantim(json['feeAmountSantim']),
      tipAmountSantim: EtbFormatter.parseSantim(json['tipAmountSantim']),
      totalPaidSantim: EtbFormatter.parseSantim(json['totalPaidSantim']),
      items: (json['items'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(OrderLineModel.fromJson)
          .toList(),
    );
  }
}
