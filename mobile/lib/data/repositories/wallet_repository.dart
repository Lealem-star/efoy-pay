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

  Future<List<TipWithdrawalModel>> getCashierWithdrawals() async {
    final data = await _api.getData('/wallets/tips/withdrawals');
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(TipWithdrawalModel.fromJson)
        .toList();
  }

  Future<({TipWithdrawalModel withdrawal, BigInt walletAvailableSantim})>
      withdrawCashierTips({
    required String destinationType,
    required String destinationAccount,
    required BigInt amountSantim,
    required String idempotencyKey,
  }) async {
    final data = await _api.postData(
      '/wallets/tips/withdraw',
      idempotencyKey: idempotencyKey,
      body: {
        'destinationType': destinationType,
        'destinationAccount': destinationAccount,
        'amountSantim': amountSantim.toString(),
      },
    ) as Map<String, dynamic>;

    final wd = TipWithdrawalModel.fromJson(
      (data['withdrawal'] as Map<String, dynamic>?) ?? const {},
    );
    final bal = BigInt.tryParse(
          (data['walletAvailableSantim'] ?? '0').toString(),
        ) ??
        BigInt.zero;

    return (withdrawal: wd, walletAvailableSantim: bal);
  }
}
