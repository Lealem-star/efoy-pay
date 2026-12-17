import '../../core/network/api_client.dart';
import '../models/auth_models.dart';
import '../models/pos_models.dart';
import '../models/wallet_models.dart';

class MerchantRepository {
  MerchantRepository(this._api);

  final ApiClient _api;

  Future<List<IndustryOption>> listIndustries() async {
    final data = await _api.getData('/industries', auth: false);
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(IndustryOption.fromJson)
        .toList();
  }

  Future<Map<String, dynamic>> registerMerchant({
    required String businessName,
    required String displayName,
    required String industryCode,
    required String primaryPhone,
    required String ownerFullName,
    required String ownerPassword,
    String? primaryEmail,
    String? tinNumber,
    String? defaultBranchName,
    String? defaultBranchAddress,
    String? ownerPin,
  }) async {
    final data = await _api.postData(
      '/merchants/register',
      auth: false,
      body: {
        'businessName': businessName.trim(),
        'displayName': displayName.trim(),
        'industryCode': industryCode,
        'primaryPhone': primaryPhone.trim(),
        'ownerFullName': ownerFullName.trim(),
        'ownerPassword': ownerPassword,
        if (primaryEmail != null && primaryEmail.trim().isNotEmpty)
          'primaryEmail': primaryEmail.trim(),
        if (tinNumber != null && tinNumber.trim().isNotEmpty)
          'tinNumber': tinNumber.trim(),
        if (defaultBranchName != null && defaultBranchName.trim().isNotEmpty)
          'defaultBranchName': defaultBranchName.trim(),
        if (defaultBranchAddress != null && defaultBranchAddress.trim().isNotEmpty)
          'defaultBranchAddress': defaultBranchAddress.trim(),
        if (ownerPin != null && ownerPin.trim().isNotEmpty)
          'ownerPin': ownerPin.trim(),
      },
    ) as Map<String, dynamic>;
    return data;
  }

  Future<MerchantProfile> getProfile() async {
    final data = await _api.getData('/merchant/profile') as Map<String, dynamic>;
    return MerchantProfile.fromJson(data);
  }

  Future<MerchantProfile> updateProfile({
    String? displayName,
    bool? tippingEnabled,
    int? taxRateBps,
    int? maxDiscountBps,
    String? receiptFooter,
  }) async {
    final data = await _api.patchData(
      '/merchant/profile',
      body: {
        if (displayName != null) 'displayName': displayName.trim(),
        'tippingEnabled': ?tippingEnabled,
        'taxRateBps': ?taxRateBps,
        'maxDiscountBps': ?maxDiscountBps,
        if (receiptFooter != null) 'receiptFooter': receiptFooter.trim(),
      },
    ) as Map<String, dynamic>;
    return MerchantProfile.fromJson(data);
  }

  Future<List<BranchInfo>> listBranches() async {
    final data = await _api.getData('/branches');
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(BranchInfo.fromJson)
        .toList();
  }

  Future<BranchInfo> createBranch({
    required String name,
    required String code,
    String? address,
    String? phone,
  }) async {
    final data = await _api.postData(
      '/branches',
      body: {
        'name': name.trim(),
        'code': code.trim().toUpperCase(),
        if (address != null && address.trim().isNotEmpty) 'address': address.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      },
    ) as Map<String, dynamic>;
    return BranchInfo.fromJson(data);
  }

  Future<({List<CatalogCategory> categories, List<CatalogItem> items})> getCatalog({
    String? branchId,
  }) async {
    final data = await _api.getData(
      '/catalog',
      query: {'branchId': ?branchId},
    ) as Map<String, dynamic>;

    final cats = (data['categories'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(CatalogCategory.fromJson)
        .toList();
    final items = (data['items'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(CatalogItem.fromJson)
        .toList();
    return (categories: cats, items: items);
  }

  Future<CatalogCategory> createCategory(String name, {int sortOrder = 0}) async {
    final data = await _api.postData(
      '/catalog/categories',
      body: {'name': name.trim(), 'sortOrder': sortOrder},
    ) as Map<String, dynamic>;
    return CatalogCategory.fromJson(data);
  }

  Future<CatalogItem> createCatalogItem({
    required String categoryId,
    required String name,
    required BigInt priceSantim,
    String? sku,
    String? unitLabel,
  }) async {
    final data = await _api.postData(
      '/catalog/items',
      body: {
        'categoryId': categoryId,
        'name': name.trim(),
        'priceSantim': priceSantim.toString(),
        if (sku != null && sku.trim().isNotEmpty) 'sku': sku.trim(),
        if (unitLabel != null && unitLabel.trim().isNotEmpty)
          'unitLabel': unitLabel.trim(),
      },
    ) as Map<String, dynamic>;
    return CatalogItem.fromJson(data);
  }

  Future<CatalogItem> updateCatalogItem({
    required String itemId,
    bool? isAvailable,
    String? status,
  }) async {
    final data = await _api.patchData(
      '/catalog/items/$itemId',
      body: {
        'isAvailable': ?isAvailable,
        'status': ?status,
      },
    ) as Map<String, dynamic>;
    return CatalogItem.fromJson(data);
  }

  Future<List<StaffMember>> listStaff({String? branchId}) async {
    final data = await _api.getData(
      '/staff',
      query: {'branchId': ?branchId},
    );
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(StaffMember.fromJson)
        .toList();
  }

  Future<Map<String, dynamic>> createCashier({
    required String fullName,
    required String phone,
    required String branchId,
  }) async {
    final data = await _api.postData(
      '/staff',
      body: {
        'fullName': fullName.trim(),
        'phone': phone.trim(),
        'branchId': branchId,
      },
    ) as Map<String, dynamic>;
    return data;
  }

  Future<Map<String, dynamic>> resetCashierPin(String userId) async {
    final data = await _api.postData('/staff/$userId/reset-pin')
        as Map<String, dynamic>;
    return data;
  }

  Future<StaffMember> updateCashierStatus({
    required String userId,
    required String status,
  }) async {
    final data = await _api.patchData(
      '/staff/$userId',
      body: {'status': status},
    ) as Map<String, dynamic>;
    return StaffMember.fromJson(data);
  }

  Future<List<SettlementRecord>> listSettlements() async {
    final data = await _api.getData('/merchant/settlements');
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(SettlementRecord.fromJson)
        .toList();
  }
}
