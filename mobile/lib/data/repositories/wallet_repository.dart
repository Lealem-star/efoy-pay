import '../../core/network/api_client.dart';
import '../models/wallet_models.dart';

class WalletRepository {
  WalletRepository(this._api);

  final ApiClient _api;

  Future<WalletSummary> getBusinessWallet() async {
    final data = await _api.getData('/wallets/business') as Map<String, dynamic>;
    return WalletSummary.fromJson(data);
  }

  Future<WalletSummary> getCashierTipWallet() async {
    final data = await _api.getData('/wallets/tips') as Map<String, dynamic>;
    return WalletSummary.fromJson(data);
  }

  Future<List<TeamTipSummary>> getTeamTips() async {
    final data = await _api.getData('/wallets/tips/team');
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(TeamTipSummary.fromJson)
        .toList();
  }
}
