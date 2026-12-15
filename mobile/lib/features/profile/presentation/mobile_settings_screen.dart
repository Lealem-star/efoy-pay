import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/config/app_config.dart';
import '../../../core/l10n/app_strings.dart';
import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';

/// Shared mobile settings screen for Language, App Lock, Change PIN, Theme, and Owner Business Setup.
class MobileSettingsScreen extends StatefulWidget {
  const MobileSettingsScreen({super.key});

  @override
  State<MobileSettingsScreen> createState() => _MobileSettingsScreenState();
}

class _MobileSettingsScreenState extends State<MobileSettingsScreen> {
  bool _savingBusiness = false;

  Future<void> _showChangePinDialog() async {
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    String? dialogErr;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: Text(context.read<AppController>().strings.t('change_pin')),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (dialogErr != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(
                    dialogErr!,
                    style: const TextStyle(color: EfoyColors.danger, fontSize: 12.5),
                  ),
                ),
              TextField(
                controller: currentCtrl,
                keyboardType: TextInputType.number,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Current PIN / Secret'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: newCtrl,
                keyboardType: TextInputType.number,
                obscureText: true,
                decoration:
                    const InputDecoration(labelText: 'New PIN (4–10 digits)'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(context.read<AppController>().strings.t('cancel')),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(110, 44)),
              onPressed: saving
                  ? null
                  : () async {
                      if (!RegExp(r'^\d{4,10}$').hasMatch(newCtrl.text.trim())) {
                        setModalState(
                          () => dialogErr = 'New PIN must be 4 to 10 digits.',
                        );
                        return;
                      }
                      setModalState(() {
                        saving = true;
                        dialogErr = null;
                      });
                      try {
                        await context.read<AppController>().authRepo.changePin(
                          currentPin: currentCtrl.text.trim(),
                          newPin: newCtrl.text.trim(),
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('PIN updated successfully')),
                          );
                        }
                      } catch (e) {
                        setModalState(() {
                          saving = false;
                          dialogErr = AppController.formatError(e);
                        });
                      }
                    },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showCreateBranchDialog() async {
    final nameCtrl = TextEditingController();
    final codeCtrl = TextEditingController();
    String? err;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Create Branch'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (err != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(
                    err!,
                    style: const TextStyle(color: EfoyColors.danger, fontSize: 12.5),
                  ),
                ),
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Branch Name'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: codeCtrl,
                decoration:
                    const InputDecoration(labelText: 'Branch Code (e.g. BOLE)'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(110, 44)),
              onPressed: saving
                  ? null
                  : () async {
                      setModalState(() {
                        saving = true;
                        err = null;
                      });
                      try {
                        final app = context.read<AppController>();
                        await app.merchantRepo.createBranch(
                          name: nameCtrl.text,
                          code: codeCtrl.text,
                        );
                        await app.refreshHomeData();
                        if (ctx.mounted) Navigator.of(ctx).pop();
                      } catch (e) {
                        setModalState(() {
                          saving = false;
                          err = AppController.formatError(e);
                        });
                      }
                    },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<AppController>(
      builder: (context, controller, _) {
        final s = controller.strings;
        final user = controller.user;
        final merchant = controller.merchant;
        final isDark = controller.themeMode == ThemeMode.dark;
        final isAm = controller.language == AppLanguage.am;
        final textCol = EfoyColors.textPrimaryOf(context);
        final muted = EfoyColors.textSecondaryOf(context);
        final brandCol = EfoyColors.brandOf(context);
        final brandSoft = EfoyColors.brandSoftOf(context);

        return Scaffold(
          appBar: AppBar(title: Text(s.t('settings'))),
          body: EfoyResponsiveContainer(
            maxWidth: 640,
            child: ListView(
              padding: EdgeInsets.all(EfoyResponsive.horizontalPadding(context)),
              children: [
                _SettingsRow(
                  icon: Icons.language_rounded,
                  iconBg: brandSoft,
                  iconColor: brandCol,
                  title: 'Language',
                  subtitle: isAm ? 'አማርኛ' : 'English',
                  onTap: controller.toggleLanguage,
                ),
                const SizedBox(height: 10),
                _SettingsRow(
                  icon: Icons.lock_outline_rounded,
                  iconBg: brandSoft,
                  iconColor: brandCol,
                  title: s.t('lock_app'),
                  subtitle: 'Require account verification before resuming',
                  onTap: () {
                    Navigator.of(context).popUntil((route) => route.isFirst);
                    controller.lockApp();
                  },
                ),
                const SizedBox(height: 10),
                Material(
                  color: EfoyColors.surfaceOf(context),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                    side: BorderSide(color: EfoyColors.borderOf(context)),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: SwitchListTile(
                    secondary: Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: brandSoft,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        Icons.fingerprint_rounded,
                        color: brandCol,
                      ),
                    ),
                    title: Text(
                      s.t('biometric_setting_title'),
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14.5,
                        color: textCol,
                      ),
                    ),
                    subtitle: Text(
                      controller.biometricSupported
                          ? s.t('biometric_setting_sub')
                          : s.t('biometric_unavailable'),
                      style: TextStyle(fontSize: 12, color: muted),
                    ),
                    value: controller.biometricEnabled,
                    onChanged: !controller.biometricSupported
                        ? null
                        : (val) async {
                            final ok =
                                await controller.setBiometricEnabled(val);
                            if (!ok && val && context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(s.t('biometric_failed')),
                                ),
                              );
                            }
                          },
                  ),
                ),
                const SizedBox(height: 10),
                _SettingsRow(
                  icon: Icons.pin_outlined,
                  iconBg: brandSoft,
                  iconColor: brandCol,
                  title: s.t('change_pin'),
                  subtitle: 'Use 4 to 10 digits',
                  onTap: _showChangePinDialog,
                ),
                const SizedBox(height: 10),
                _SettingsRow(
                  icon: isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
                  iconBg: EfoyColors.warningSoft,
                  iconColor: EfoyColors.warning,
                  title: s.t('theme'),
                  subtitle: isDark
                      ? 'Dark theme active. Tap for light mode'
                      : 'Light theme active. Tap for dark mode',
                  onTap: controller.toggleThemeMode,
                ),
                if (user?.isOwner == true && merchant != null) ...[
                  const SizedBox(height: 20),
                  Padding(
                    padding: const EdgeInsets.only(left: 2, bottom: 8),
                    child: Text(
                      'BUSINESS SETUP',
                      style: TextStyle(
                        fontSize: 11,
                        letterSpacing: 0.8,
                        fontWeight: FontWeight.w700,
                        color: muted,
                      ),
                    ),
                  ),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  merchant.businessName,
                                  style: TextStyle(
                                    fontSize: 15.5,
                                    fontWeight: FontWeight.w800,
                                    color: textCol,
                                  ),
                                ),
                              ),
                              OrderStatusPill(status: merchant.status),
                            ],
                          ),
                          if (merchant.industryName != null) ...[
                            const SizedBox(height: 4),
                            Text(
                              merchant.industryName!,
                              style: TextStyle(fontSize: 12.5, color: muted),
                            ),
                          ],
                          const Divider(height: 24),
                          SwitchListTile(
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Enable Cashier Digital Tipping'),
                            subtitle: const Text(
                              'Tips belong 100% to cashiers and are separated from business proceeds',
                            ),
                            value: merchant.tippingEnabled,
                            onChanged: _savingBusiness
                                ? null
                                : (val) async {
                                    setState(() => _savingBusiness = true);
                                    try {
                                      await controller.merchantRepo
                                          .updateProfile(tippingEnabled: val);
                                      await controller
                                          .refreshHomeData(silent: true);
                                    } finally {
                                      if (mounted) {
                                        setState(() => _savingBusiness = false);
                                      }
                                    }
                                  },
                          ),
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: _showCreateBranchDialog,
                            icon: const Icon(Icons.add_business_outlined),
                            label: const Text('Create New Branch'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 20),
                OutlinedButton.icon(
                  onPressed: () async {
                    Navigator.of(context).popUntil((route) => route.isFirst);
                    await controller.logout();
                  },
                  icon: const Icon(Icons.logout_rounded, color: EfoyColors.danger),
                  label: Text(
                    s.t('logout'),
                    style: const TextStyle(color: EfoyColors.danger),
                  ),
                ),
                const SizedBox(height: 24),
                Text(
                  '© ${AppConfig.organization}',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: muted),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _SettingsRow extends StatelessWidget {
  const _SettingsRow({
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textCol = EfoyColors.textPrimaryOf(context);
    final muted = EfoyColors.textSecondaryOf(context);

    return Card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: iconBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: iconColor, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: textCol,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: TextStyle(fontSize: 12.5, color: muted),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: muted),
            ],
          ),
        ),
      ),
    );
  }
}
