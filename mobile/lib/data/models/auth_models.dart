class BranchInfo {
  const BranchInfo({
    required this.id,
    required this.name,
    required this.code,
    this.address,
    this.phone,
    this.status = 'ACTIVE',
    this.isDefault = false,
  });

  final String id;
  final String name;
  final String code;
  final String? address;
  final String? phone;
  final String status;
  final bool isDefault;

  factory BranchInfo.fromJson(Map<String, dynamic> json) {
    return BranchInfo(
      id: (json['id'] as String?) ?? '',
      name: (json['name'] as String?) ?? 'Branch',
      code: (json['code'] as String?) ?? 'MAIN',
      address: json['address'] as String?,
      phone: json['phone'] as String?,
      status: (json['status'] as String?) ?? 'ACTIVE',
      isDefault: (json['isDefault'] as bool?) ?? false,
    );
  }
}

class UserProfile {
  const UserProfile({
    required this.id,
    required this.fullName,
    required this.role,
    required this.preferredLanguage,
    this.phone,
    this.email,
    this.merchantId,
    this.status = 'ACTIVE',
    this.assignedBranchIds = const [],
    this.branches = const [],
  });

  final String id;
  final String fullName;
  final String role; // OWNER | CASHIER
  final String preferredLanguage;
  final String? phone;
  final String? email;
  final String? merchantId;
  final String status;
  final List<String> assignedBranchIds;
  final List<BranchInfo> branches;

  bool get isOwner => role == 'OWNER';
  bool get isCashier => role == 'CASHIER';

  factory UserProfile.fromLoginJson(Map<String, dynamic> json) {
    return UserProfile(
      id: (json['id'] as String?) ?? '',
      fullName: (json['fullName'] as String?) ?? '',
      role: (json['role'] as String?) ?? 'CASHIER',
      preferredLanguage: (json['preferredLanguage'] as String?) ?? 'en',
      merchantId: json['merchantId'] as String?,
      assignedBranchIds: (json['assignedBranchIds'] as List<dynamic>? ?? [])
          .map((e) => e.toString())
          .toList(),
    );
  }

  factory UserProfile.fromMeJson(Map<String, dynamic> json) {
    final branches = (json['branches'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(BranchInfo.fromJson)
        .toList();
    return UserProfile(
      id: (json['id'] as String?) ?? '',
      fullName: (json['fullName'] as String?) ?? '',
      role: (json['role'] as String?) ?? 'CASHIER',
      preferredLanguage: (json['preferredLanguage'] as String?) ?? 'en',
      phone: json['phone'] as String?,
      email: json['email'] as String?,
      merchantId: json['merchantId'] as String?,
      status: (json['status'] as String?) ?? 'ACTIVE',
      assignedBranchIds: branches.map((b) => b.id).toList(),
      branches: branches,
    );
  }

  UserProfile copyWith({List<BranchInfo>? branches}) {
    return UserProfile(
      id: id,
      fullName: fullName,
      role: role,
      preferredLanguage: preferredLanguage,
      phone: phone,
      email: email,
      merchantId: merchantId,
      status: status,
      assignedBranchIds: assignedBranchIds,
      branches: branches ?? this.branches,
    );
  }
}

class LoginResult {
  const LoginResult({
    required this.accessToken,
    required this.refreshToken,
    required this.user,
  });

  final String accessToken;
  final String refreshToken;
  final UserProfile user;

  factory LoginResult.fromJson(Map<String, dynamic> json) {
    return LoginResult(
      accessToken: (json['accessToken'] as String?) ?? '',
      refreshToken: (json['refreshToken'] as String?) ?? '',
      user: UserProfile.fromLoginJson(
        (json['user'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }
}
