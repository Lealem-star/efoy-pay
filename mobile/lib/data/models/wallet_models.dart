import '../../core/utils/etb_formatter.dart';
import 'auth_models.dart';

class IndustryOption {
  const IndustryOption({
    required this.code,
    required this.name,
    required this.defaultTippingEnabled,
  });

  final String code;
  final String name;
  final bool defaultTippingEnabled;

  factory IndustryOption.fromJson(Map<String, dynamic> json) {
    return IndustryOption(
      code: (json['code'] as String?) ?? '',
      name: (json['name'] as String?) ?? '',
      defaultTippingEnabled: (json['defaultTippingEnabled'] as bool?) ?? false,
    );
  }
}

class WalletSummary {
  const WalletSummary({
    required this.walletType,
    required this.currency,
    required this.availableSantim,
    required this.totalCreditedSantim,
    required this.totalDebitedSantim,
  });

  final String walletType;
  final String currency;
  final BigInt availableSantim;
  final BigInt totalCreditedSantim;
  final BigInt totalDebitedSantim;

  factory WalletSummary.fromJson(Map<String, dynamic> json) {
    return WalletSummary(
      walletType: (json['walletType'] as String?) ?? '',
      currency: (json['currency'] as String?) ?? 'ETB',
      availableSantim: EtbFormatter.parseSantim(json['availableSantim']),
      totalCreditedSantim: EtbFormatter.parseSantim(json['totalCreditedSantim']),
      totalDebitedSantim: EtbFormatter.parseSantim(json['totalDebitedSantim']),
    );
  }
}

class TeamTipSummary {
  const TeamTipSummary({
    required this.cashierId,
    required this.fullName,
    required this.availableTipSantim,
    required this.totalTipsEarnedSantim,
  });

  final String cashierId;
  final String fullName;
  final BigInt availableTipSantim;
  final BigInt totalTipsEarnedSantim;

  factory TeamTipSummary.fromJson(Map<String, dynamic> json) {
    return TeamTipSummary(
      cashierId: (json['cashierId'] as String?) ?? '',
      fullName: (json['fullName'] as String?) ?? 'Cashier',
      availableTipSantim: EtbFormatter.parseSantim(json['availableTipSantim']),
      totalTipsEarnedSantim: EtbFormatter.parseSantim(json['totalTipsEarnedSantim']),
    );
  }
}

class TipWithdrawalModel {
  const TipWithdrawalModel({
    required this.id,
    required this.destinationType,
    required this.destinationAccount,
    required this.amountSantim,
    required this.status,
    required this.requestedAt,
    this.providerPayoutRef,
    this.failureReason,
    this.completedAt,
  });

  final String id;
  final String destinationType;
  final String destinationAccount;
  final BigInt amountSantim;
  final String status;
  final String? providerPayoutRef;
  final String? failureReason;
  final DateTime requestedAt;
  final DateTime? completedAt;

  factory TipWithdrawalModel.fromJson(Map<String, dynamic> json) {
    return TipWithdrawalModel(
      id: (json['id'] as String?) ?? '',
      destinationType: (json['destinationType'] as String?) ?? 'TELEBIRR',
      destinationAccount: (json['destinationAccount'] as String?) ?? '',
      amountSantim: EtbFormatter.parseSantim(json['amountSantim']),
      status: (json['status'] as String?) ?? 'PROCESSING',
      providerPayoutRef: json['providerPayoutRef'] as String?,
      failureReason: json['failureReason'] as String?,
      requestedAt: DateTime.tryParse((json['requestedAt'] as String?) ?? '') ??
          DateTime.now(),
      completedAt: json['completedAt'] != null
          ? DateTime.tryParse(json['completedAt'] as String)
          : null,
    );
  }
}

class MerchantProfile {
  const MerchantProfile({
    required this.id,
    required this.businessName,
    required this.displayName,
    required this.primaryPhone,
    required this.status,
    required this.tippingEnabled,
    required this.taxRateBps,
    required this.maxDiscountBps,
    this.primaryEmail,
    this.tinNumber,
    this.industryName,
    this.industryCode,
    this.receiptFooter,
  });

  final String id;
  final String businessName;
  final String displayName;
  final String primaryPhone;
  final String? primaryEmail;
  final String? tinNumber;
  final String status;
  final bool tippingEnabled;
  final int taxRateBps;
  final int maxDiscountBps;
  final String? industryName;
  final String? industryCode;
  final String? receiptFooter;

  bool get isActive => status == 'ACTIVE';

  factory MerchantProfile.fromJson(Map<String, dynamic> json) {
    final ind = json['industry'] as Map<String, dynamic>?;
    return MerchantProfile(
      id: (json['id'] as String?) ?? '',
      businessName: (json['businessName'] as String?) ?? '',
      displayName: (json['displayName'] as String?) ?? '',
      primaryPhone: (json['primaryPhone'] as String?) ?? '',
      primaryEmail: json['primaryEmail'] as String?,
      tinNumber: json['tinNumber'] as String?,
      status: (json['status'] as String?) ?? 'PENDING_REVIEW',
      tippingEnabled: (json['tippingEnabled'] as bool?) ?? false,
      taxRateBps: (json['taxRateBps'] as int?) ?? 0,
      maxDiscountBps: (json['maxDiscountBps'] as int?) ?? 0,
      industryName: ind?['name'] as String?,
      industryCode: ind?['code'] as String?,
      receiptFooter: json['receiptFooter'] as String?,
    );
  }
}

class StaffMember {
  const StaffMember({
    required this.id,
    required this.fullName,
    required this.phone,
    required this.role,
    required this.status,
    required this.branches,
  });

  final String id;
  final String fullName;
  final String phone;
  final String role;
  final String status;
  final List<BranchInfo> branches;

  factory StaffMember.fromJson(Map<String, dynamic> json) {
    return StaffMember(
      id: (json['id'] as String?) ?? '',
      fullName: (json['fullName'] as String?) ?? '',
      phone: (json['phone'] as String?) ?? '',
      role: (json['role'] as String?) ?? 'CASHIER',
      status: (json['status'] as String?) ?? 'ACTIVE',
      branches: (json['branches'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(BranchInfo.fromJson)
          .toList(),
    );
  }
}

class SettlementRecord {
  const SettlementRecord({
    required this.id,
    required this.batchRef,
    required this.providerCode,
    required this.providerName,
    required this.grossSantim,
    required this.providerFeeSantim,
    required this.netSettledSantim,
    required this.status,
    required this.periodStart,
    required this.periodEnd,
    this.settledAt,
  });

  final String id;
  final String batchRef;
  final String providerCode;
  final String providerName;
  final BigInt grossSantim;
  final BigInt providerFeeSantim;
  final BigInt netSettledSantim;
  final String status;
  final DateTime periodStart;
  final DateTime periodEnd;
  final DateTime? settledAt;

  factory SettlementRecord.fromJson(Map<String, dynamic> json) {
    return SettlementRecord(
      id: (json['id'] as String?) ?? '',
      batchRef: (json['batchRef'] as String?) ?? '',
      providerCode: (json['providerCode'] as String?) ?? '',
      providerName: (json['providerName'] as String?) ?? '',
      grossSantim: EtbFormatter.parseSantim(json['grossSantim']),
      providerFeeSantim: EtbFormatter.parseSantim(json['providerFeeSantim']),
      netSettledSantim: EtbFormatter.parseSantim(json['netSettledSantim']),
      status: (json['status'] as String?) ?? 'OPEN',
      periodStart: DateTime.tryParse((json['periodStart'] as String?) ?? '') ??
          DateTime.now(),
      periodEnd: DateTime.tryParse((json['periodEnd'] as String?) ?? '') ??
          DateTime.now(),
      settledAt: json['settledAt'] != null
          ? DateTime.tryParse(json['settledAt'] as String)
          : null,
    );
  }
}
