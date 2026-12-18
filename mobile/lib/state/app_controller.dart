import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../core/auth/biometric_service.dart';
import '../core/errors/app_exception.dart';
import '../core/l10n/app_strings.dart';
import '../core/network/api_client.dart';
import '../core/platform/device_share_service.dart';
import '../core/storage/biometric_storage.dart';
import '../core/storage/session_storage.dart';
import '../core/storage/shared_prefs_session_storage.dart';
import '../core/utils/phone_utils.dart';
import '../data/models/auth_models.dart';
import '../data/models/pos_models.dart';
import '../data/models/wallet_models.dart';
import '../data/repositories/auth_repository.dart';
import '../data/repositories/merchant_repository.dart';
import '../data/repositories/pos_repository.dart';
import '../data/repositories/wallet_repository.dart';

enum AuthStatus {
  initializing,
  unauthenticated,
  authenticated,
}

class AppController extends ChangeNotifier {
  AppController({
    SessionStorage? storage,
    ApiClient? apiClient,
    BiometricAuthService? biometricService,
    BiometricPreferenceStorage? biometricStorage,
    DeviceShareService? shareService,
  })  : _storage = storage ?? LocalFileSessionStorage(),
        _biometricService = biometricService ?? MethodChannelBiometricService(),
        _biometricStorage =
            biometricStorage ?? AndroidPrefsBiometricStorage(),
        shareService = shareService ?? MethodChannelDeviceShareService() {
    _apiClient = apiClient ??
        ApiClient(
          storage: _storage,
          onSessionExpired: _handleSessionExpired,
          onTokenRefreshed: _syncBiometricRefreshToken,
        );
    authRepo = AuthRepository(apiClient: _apiClient, storage: _storage);
    merchantRepo = MerchantRepository(_apiClient);
    posRepo = PosRepository(_apiClient);
    walletRepo = WalletRepository(_apiClient);
  }

  final SessionStorage _storage;
  final BiometricAuthService _biometricService;
  final BiometricPreferenceStorage _biometricStorage;
  final DeviceShareService shareService;
  late final ApiClient _apiClient;
  late final AuthRepository authRepo;
  late final MerchantRepository merchantRepo;
  late final PosRepository posRepo;
  late final WalletRepository walletRepo;

  AuthStatus _authStatus = AuthStatus.initializing;
  AuthStatus get authStatus => _authStatus;

  String _language = AppLanguage.en;
  String get language => _language;
  AppStrings get strings => AppStrings(_language);

  UserProfile? _user;
  UserProfile? get user => _user;

  MerchantProfile? _merchant;
  MerchantProfile? get merchant => _merchant;

  List<BranchInfo> _branches = const [];
  List<BranchInfo> get branches => _branches;

  BranchInfo? _selectedBranch;
  BranchInfo? get selectedBranch => _selectedBranch;

  WalletSummary? _primaryWallet;
  WalletSummary? get primaryWallet => _primaryWallet;

  List<OrderModel> _recentOrders = const [];
  List<OrderModel> get recentOrders => _recentOrders;

  List<PaymentProviderInfo> _providers = const [];
  List<PaymentProviderInfo> get providers => _providers;

  bool _gatewayConfigured = false;
  bool get gatewayConfigured => _gatewayConfigured;

  bool _balanceHidden = false;
  bool get balanceHidden => _balanceHidden;

  ThemeMode _themeMode = ThemeMode.light;
  ThemeMode get themeMode => _themeMode;

  bool _isAppLocked = false;
  bool get isAppLocked => _isAppLocked;

  bool _biometricSupported = false;
  bool get biometricSupported => _biometricSupported;

  BiometricSettingsRecord _biometricSettings =
      const BiometricSettingsRecord(enabled: false, preferredOnLogin: true);
  bool get biometricEnabled => _biometricSettings.enabled && _biometricSupported;
  bool get biometricPreferredOnLogin => _biometricSettings.preferredOnLogin;
  String? get biometricAccountLabel => _biometricSettings.displayName;
  String? get biometricMaskedIdentifier => _biometricSettings.maskedIdentifier;
  String? get lastLoginIdentifier {
    final saved = _biometricSettings.lastLoginIdentifier ??
        _biometricSettings.normalizedIdentifier;
    if (saved == null || saved.trim().isEmpty) return null;
    final trimmed = saved.trim();
    if (trimmed.startsWith('+251') && trimmed.length == 13) {
      return trimmed.substring(4);
    }
    return trimmed;
  }
  bool get canLoginWithBiometric =>
      _biometricSupported &&
      _biometricSettings.enabled &&
      (_biometricSettings.savedRefreshToken?.isNotEmpty ?? false);

  bool matchesBiometricAccount(String rawIdentifier) {
    if (!canLoginWithBiometric) return false;
    final enrolled = _biometricSettings.normalizedIdentifier;
    if (enrolled == null || enrolled.isEmpty) return true;
    final trimmed = rawIdentifier.trim();
    if (trimmed.contains('@')) {
      return trimmed.toLowerCase() == enrolled.toLowerCase();
    }
    final norm = PhoneUtils.normalizeEthiopian(trimmed);
    return norm != null && norm == enrolled;
  }

  bool _isBiometricPromptActive = false;
  bool get isBiometricPromptActive => _isBiometricPromptActive;
  bool _biometricLoginInFlight = false;
  DateTime? _backgroundedAt;

  List<StaffMember> _staffMembers = const [];
  List<StaffMember> get staffMembers => _staffMembers;

  List<TeamTipSummary> _teamTips = const [];
  List<TeamTipSummary> get teamTips => _teamTips;

  List<SettlementRecord> _settlements = const [];
  List<SettlementRecord> get settlements => _settlements;

  List<CatalogCategory> _catalogCategories = const [];
  List<CatalogCategory> get catalogCategories => _catalogCategories;

  List<CatalogItem> _catalogItems = const [];
  List<CatalogItem> get catalogItems => _catalogItems;

  final List<DraftCartItem> _cart = [];
  List<DraftCartItem> get cart => List.unmodifiable(_cart);

  int get cartItemCount =>
      _cart.fold<int>(0, (sum, item) => sum + item.quantity);

  BigInt get cartSubtotalSantim => _cart.fold<BigInt>(
        BigInt.zero,
        (sum, item) => sum + item.lineTotalSantim,
      );

  bool _loadingHome = false;
  bool get loadingHome => _loadingHome;

  String? _homeError;
  String? get homeError => _homeError;

  Future<void> initialize() async {
    final savedLang = await _storage.readLanguage();
    if (savedLang == AppLanguage.am || savedLang == AppLanguage.en) {
      _language = savedLang!;
    }

    _biometricSupported = await _biometricService.isSupported();
    _biometricSettings = await _biometricStorage.readSettings();

    final session = await _storage.readSession();
    if (session == null || session.accessToken.isEmpty) {
      _authStatus = AuthStatus.unauthenticated;
      notifyListeners();
      return;
    }

    try {
      await _loadAuthenticatedSession();
      _authStatus = AuthStatus.authenticated;
      if (_biometricSupported &&
          _biometricSettings.preferredOnLogin &&
          !_biometricSettings.enabled &&
          _user != null &&
          session.refreshToken.isNotEmpty) {
        await _saveBiometricEnrollment(_user!, session.refreshToken);
      }
      if (_biometricSupported && _biometricSettings.enabled) {
        _isAppLocked = true;
      }
    } catch (_) {
      await _storage.clearSession();
      _authStatus = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }

  Future<void> toggleLanguage() async {
    await setLanguage(
      _language == AppLanguage.en ? AppLanguage.am : AppLanguage.en,
    );
  }

  Future<void> setLanguage(String code) async {
    if (code != AppLanguage.en && code != AppLanguage.am) return;
    _language = code;
    await _storage.writeLanguage(code);
    notifyListeners();
  }

  void toggleBalanceHidden() {
    _balanceHidden = !_balanceHidden;
    notifyListeners();
  }

  void toggleThemeMode() {
    _themeMode =
        _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    notifyListeners();
  }

  void lockApp() {
    if (_authStatus != AuthStatus.authenticated) return;
    _isAppLocked = true;
    notifyListeners();
  }

  /// Re-authenticates an active locked user with the backend API before unlocking.
  Future<void> unlockWithSecret(String secret) async {
    final u = _user;
    if (u == null) return;
    final identifier = (u.phone != null && u.phone!.isNotEmpty)
        ? u.phone!
        : (u.email ?? '');
    if (identifier.isEmpty) {
      throw const ApiException(
        'No account identifier available to unlock.',
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      );
    }
    final loginRes = await authRepo.login(identifier: identifier, secret: secret);
    if (_biometricSettings.enabled) {
      await _saveBiometricEnrollment(loginRes.user, loginRes.refreshToken);
    }
    _isAppLocked = false;
    notifyListeners();
  }

  /// Unlocks a locked active session using device-native fingerprint/biometric verification,
  /// followed by server session validation.
  Future<bool> unlockWithBiometric() async {
    if (_authStatus != AuthStatus.authenticated || !_biometricSupported) {
      return false;
    }
    final ok = await _promptBiometric(
      title: strings.t('biometric_unlock_title'),
      subtitle: strings.t('biometric_unlock_sub'),
      negativeButtonText: strings.t('biometric_use_secret'),
    );
    if (!ok) return false;

    await authRepo.getMe();
    _isAppLocked = false;
    notifyListeners();
    return true;
  }

  /// Authenticates from the Login screen via device-native biometrics using the
  /// stored refresh token (rotated server-side via POST /auth/refresh).
  Future<bool> loginWithBiometric() async {
    if (_biometricLoginInFlight || !canLoginWithBiometric) return false;
    _biometricLoginInFlight = true;
    final storedToken = _biometricSettings.savedRefreshToken!;
    try {
      final ok = await _promptBiometric(
        title: strings.t('biometric_login_btn'),
        subtitle: strings.t('biometric_unlock_sub'),
        negativeButtonText: strings.t('biometric_use_secret'),
      );
      if (!ok) return false;

      final rotatedRefresh = await authRepo.refreshWithToken(
        storedToken,
        preferredBranchId: _biometricSettings.preferredBranchId,
      );
      // Persist the rotated refresh token before loading profile/branches so
      // a subsequent network failure never leaves a consumed token enrolled.
      _biometricSettings = _biometricSettings.copyWith(
        savedRefreshToken: rotatedRefresh,
      );
      await _biometricStorage.writeSettings(_biometricSettings);

      await _loadAuthenticatedSession();
      if (_user != null) {
        await _saveBiometricEnrollment(_user!, rotatedRefresh);
      }
      _authStatus = AuthStatus.authenticated;
      _isAppLocked = false;
      notifyListeners();
      return true;
    } catch (err) {
      if (err is ApiException && (err.statusCode == 401 || err.statusCode == 403)) {
        await _biometricStorage.clearEnrollment();
        _biometricSettings = await _biometricStorage.readSettings();
        notifyListeners();
        throw ApiException(
          'Fingerprint session expired or was reset. Please sign in with your PIN or password to re-enable it.',
          statusCode: err.statusCode,
          code: err.code,
        );
      }
      rethrow;
    } finally {
      _biometricLoginInFlight = false;
    }
  }

  Future<bool> setBiometricEnabled(bool enabled) async {
    if (enabled && !_biometricSupported) {
      return false;
    }
    if (enabled) {
      final verified = await _promptBiometric(
        title: strings.t('biometric_setting_title'),
        subtitle: strings.t('biometric_setting_sub'),
        negativeButtonText: strings.t('cancel'),
      );
      if (!verified) return false;

      final session = await _storage.readSession();
      if (_user != null && session != null && session.refreshToken.isNotEmpty) {
        await _saveBiometricEnrollment(_user!, session.refreshToken);
      } else {
        _biometricSettings = _biometricSettings.copyWith(
          enabled: true,
          preferredOnLogin: true,
        );
        await _biometricStorage.writeSettings(_biometricSettings);
      }
    } else {
      await _biometricStorage.writeSettings(
        BiometricSettingsRecord(
          enabled: false,
          preferredOnLogin: false,
        ),
      );
      _biometricSettings = await _biometricStorage.readSettings();
    }
    notifyListeners();
    return true;
  }

  void onAppBackgrounded() {
    if (_isBiometricPromptActive) return;
    _backgroundedAt = DateTime.now();
  }

  void onAppResumed() {
    final pausedAt = _backgroundedAt;
    _backgroundedAt = null;
    if (pausedAt == null || _isBiometricPromptActive) return;
    if (_authStatus == AuthStatus.authenticated &&
        biometricEnabled &&
        DateTime.now().difference(pausedAt) >= const Duration(seconds: 15)) {
      _isAppLocked = true;
      notifyListeners();
    }
  }

  Future<bool> _promptBiometric({
    required String title,
    required String subtitle,
    required String negativeButtonText,
  }) async {
    _isBiometricPromptActive = true;
    try {
      return await _biometricService.authenticate(
        title: title,
        subtitle: subtitle,
        negativeButtonText: negativeButtonText,
      );
    } finally {
      _isBiometricPromptActive = false;
    }
  }

  Future<void> _saveBiometricEnrollment(
    UserProfile user,
    String refreshToken,
  ) async {
    final rawIdentifier = (user.phone != null && user.phone!.isNotEmpty)
        ? user.phone!
        : (user.email ?? '');
    final normalized = rawIdentifier.contains('@')
        ? rawIdentifier.trim().toLowerCase()
        : (PhoneUtils.normalizeEthiopian(rawIdentifier) ?? rawIdentifier.trim());
    final masked = rawIdentifier.contains('@')
        ? rawIdentifier
        : PhoneUtils.maskEthiopian(rawIdentifier);
    _biometricSettings = BiometricSettingsRecord(
      enabled: true,
      preferredOnLogin: true,
      lastLoginIdentifier: normalized,
      normalizedIdentifier: normalized,
      maskedIdentifier: masked,
      displayName: user.fullName,
      savedRefreshToken: refreshToken,
      preferredBranchId: _selectedBranch?.id,
    );
    await _biometricStorage.writeSettings(_biometricSettings);
  }

  Future<void> _rememberLastIdentifier(String rawIdentifier, UserProfile? user) async {
    final raw = (user?.phone != null && user!.phone!.isNotEmpty)
        ? user.phone!
        : (user?.email?.isNotEmpty == true ? user!.email! : rawIdentifier.trim());
    if (raw.isEmpty) return;
    final normalized = raw.contains('@')
        ? raw.toLowerCase()
        : (PhoneUtils.normalizeEthiopian(raw) ?? raw);
    _biometricSettings = _biometricSettings.copyWith(
      lastLoginIdentifier: normalized,
    );
    await _biometricStorage.writeSettings(_biometricSettings);
  }

  Future<void> _syncBiometricRefreshToken(TokenPair tokens) async {
    if (!_biometricSettings.enabled) return;
    _biometricSettings = _biometricSettings.copyWith(
      savedRefreshToken: tokens.refreshToken,
      preferredBranchId: _selectedBranch?.id,
    );
    await _biometricStorage.writeSettings(_biometricSettings);
  }

  Future<void> login({
    required String identifier,
    required String secret,
    bool? enableBiometric,
  }) async {
    final loginRes = await authRepo.login(
      identifier: identifier,
      secret: secret,
    );
    _user = loginRes.user;
    if (loginRes.user.preferredLanguage == AppLanguage.am ||
        loginRes.user.preferredLanguage == AppLanguage.en) {
      _language = loginRes.user.preferredLanguage;
    }
    final shouldEnrollBiometric =
        (enableBiometric ?? _biometricSettings.preferredOnLogin) &&
            _biometricSupported;
    if (shouldEnrollBiometric) {
      await _saveBiometricEnrollment(
        loginRes.user,
        loginRes.refreshToken,
      );
    } else {
      await _rememberLastIdentifier(identifier, loginRes.user);
      if (enableBiometric == false) {
        await _biometricStorage.writeSettings(
          BiometricSettingsRecord(
            enabled: false,
            preferredOnLogin: false,
            lastLoginIdentifier: _biometricSettings.lastLoginIdentifier,
          ),
        );
        _biometricSettings = await _biometricStorage.readSettings();
      }
    }
    await _loadAuthenticatedSession();
    if (shouldEnrollBiometric && _user != null) {
      await _saveBiometricEnrollment(_user!, loginRes.refreshToken);
    }
    _authStatus = AuthStatus.authenticated;
    _isAppLocked = false;
    notifyListeners();
  }

  Future<void> _loadAuthenticatedSession() async {
    final me = await authRepo.getMe();
    _user = me;

    final branchList = await merchantRepo.listBranches();
    _branches = branchList.isNotEmpty ? branchList : me.branches;
    if (_branches.isNotEmpty) {
      final session = await _storage.readSession();
      final preferredId = session?.preferredBranchId;
      _selectedBranch = _branches.firstWhere(
        (b) => b.id == preferredId,
        orElse: () => _branches.first,
      );
    } else {
      _selectedBranch = null;
    }

    await refreshHomeData(silent: true);
  }

  Future<void> refreshHomeData({bool silent = false}) async {
    if (_user == null) return;
    if (!silent) {
      _loadingHome = true;
      _homeError = null;
      notifyListeners();
    }

    try {
      final isOwner = _user!.isOwner;
      final futures = <Future<dynamic>>[
        merchantRepo.getProfile(),
        isOwner
            ? walletRepo.getBusinessWallet()
            : walletRepo.getCashierTipWallet(),
        posRepo.listOrders(
          branchId: _selectedBranch?.id,
          limit: isOwner ? 100 : 50,
        ),
        posRepo.getPaymentProviders(),
        merchantRepo.getCatalog(branchId: _selectedBranch?.id).catchError(
              (_) => (categories: <CatalogCategory>[], items: <CatalogItem>[]),
            ),
        if (isOwner) ...[
          merchantRepo.listStaff().catchError((_) => <StaffMember>[]),
          walletRepo.getTeamTips().catchError((_) => <TeamTipSummary>[]),
          merchantRepo.listSettlements().catchError((_) => <SettlementRecord>[]),
        ],
      ];

      final results = await Future.wait(futures);
      _merchant = results[0] as MerchantProfile;
      _primaryWallet = results[1] as WalletSummary;
      final orderPage =
          results[2] as ({List<OrderModel> items, int total, int page, int totalPages});
      _recentOrders = orderPage.items;
      final provData = results[3]
          as ({bool gatewayConfigured, List<PaymentProviderInfo> providers});
      _gatewayConfigured = provData.gatewayConfigured;
      _providers = provData.providers;
      final catData =
          results[4] as ({List<CatalogCategory> categories, List<CatalogItem> items});
      _catalogCategories = catData.categories;
      _catalogItems = catData.items;
      if (isOwner) {
        _staffMembers = results[5] as List<StaffMember>;
        _teamTips = results[6] as List<TeamTipSummary>;
        _settlements = results[7] as List<SettlementRecord>;
      } else {
        _staffMembers = const [];
        _teamTips = const [];
        _settlements = const [];
      }
      _homeError = null;
    } catch (e) {
      _homeError = formatError(e);
    } finally {
      _loadingHome = false;
      notifyListeners();
    }
  }

  Future<void> selectBranch(BranchInfo branch) async {
    if (_user?.isCashier == true &&
        !_user!.assignedBranchIds.contains(branch.id)) {
      return;
    }
    _selectedBranch = branch;
    final current = await _storage.readSession();
    if (current != null) {
      await _storage.writeSession(
        StoredAuthSession(
          accessToken: current.accessToken,
          refreshToken: current.refreshToken,
          preferredBranchId: branch.id,
        ),
      );
    }
    await refreshHomeData();
  }

  void addCatalogItem(CatalogItem item) {
    final idx = _cart.indexWhere((c) => c.catalogItemId == item.id);
    if (idx >= 0) {
      _cart[idx] = _cart[idx].copyWith(quantity: _cart[idx].quantity + 1);
    } else {
      _cart.add(
        DraftCartItem(
          catalogItemId: item.id,
          itemName: item.name,
          unitPriceSantim: item.effectivePriceSantim,
          quantity: 1,
        ),
      );
    }
    notifyListeners();
  }

  void addOneTimeItem({
    required String itemName,
    required BigInt unitPriceSantim,
  }) {
    _cart.add(
      DraftCartItem(
        itemName: itemName.trim(),
        unitPriceSantim: unitPriceSantim,
        quantity: 1,
      ),
    );
    notifyListeners();
  }

  void updateCartQuantity(int index, int delta) {
    if (index < 0 || index >= _cart.length) return;
    final nextQty = _cart[index].quantity + delta;
    if (nextQty <= 0) {
      _cart.removeAt(index);
    } else {
      _cart[index] = _cart[index].copyWith(quantity: nextQty);
    }
    notifyListeners();
  }

  void clearCart() {
    _cart.clear();
    notifyListeners();
  }

  String generateIdempotencyKey(String prefix) {
    final rand = Random.secure().nextInt(999999).toString().padLeft(6, '0');
    final ts = DateTime.now().millisecondsSinceEpoch;
    return '$prefix-$ts-$rand';
  }

  /// Returns cleanly to Step 1 of Login without revoking device biometric enrollment,
  /// so the user can sign back in with Fingerprint after entering their phone number.
  Future<void> exitToLogin() async {
    await _storage.clearSession();
    _resetState();
  }

  /// Fully revokes the active session on the backend and unlinks biometric enrollment.
  Future<void> logout() async {
    await authRepo.logout();
    await _biometricStorage.clearEnrollment();
    _biometricSettings = await _biometricStorage.readSettings();
    _resetState();
  }

  Future<void> _handleSessionExpired() async {
    await _biometricStorage.clearEnrollment();
    _biometricSettings = await _biometricStorage.readSettings();
    _resetState();
  }

  void _resetState() {
    _authStatus = AuthStatus.unauthenticated;
    _user = null;
    _merchant = null;
    _branches = const [];
    _selectedBranch = null;
    _primaryWallet = null;
    _recentOrders = const [];
    _providers = const [];
    _staffMembers = const [];
    _teamTips = const [];
    _settlements = const [];
    _catalogCategories = const [];
    _catalogItems = const [];
    _isAppLocked = false;
    _cart.clear();
    _homeError = null;
    notifyListeners();
  }

  static String formatError(Object err) {
    if (err is AppException) return err.message;
    return err.toString();
  }
}
