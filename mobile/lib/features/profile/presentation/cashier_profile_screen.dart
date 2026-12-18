import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../state/app_controller.dart';
import 'mobile_settings_screen.dart';

/// Cashier Profile — Account details, Settings, Change PIN, and Logout.
class CashierProfileScreen extends StatefulWidget {
  const CashierProfileScreen({super.key});

  @override
  State<CashierProfileScreen> createState() => _CashierProfileScreenState();
}

class _CashierProfileScreenState extends State<CashierProfileScreen> {
  Future<void> _showChangePinDialog() async {
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    String? dialogErr;
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            return AlertDialog(
              title: Text(context.read<AppController>().strings.t('change_pin')),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (dialogErr != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        dialogErr!,
                        style: const TextStyle(
                            color: EfoyColors.danger, fontSize: 12.5),
                      ),
                    ),
                  TextField(
                    controller: currentCtrl,
                    keyboardType: TextInputType.number,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Current PIN'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: newCtrl,
                    keyboardType: TextInputType.number,
                    obscureText: true,
                    decoration:
                        const InputDecoration(labelText: 'New PIN (4-10 digits)'),
                  ),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child:
                      Text(context.read<AppController>().strings.t('cancel')),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                      minimumSize: const Size(110, 42)),
                  onPressed: saving
                      ? null
                      : () async {
                          if (!RegExp(r'^\d{4,10}$')
                              .hasMatch(newCtrl.text.trim())) {
                            setModalState(() =>
                                dialogErr = 'New PIN must be 4-10 digits');
                            return;
                          }
                          setModalState(() => saving = true);
                          try {
                            await context
                                .read<AppController>()
                                .authRepo
                                .changePin(
                                  currentPin: currentCtrl.text.trim(),
                                  newPin: newCtrl.text.trim(),
                                );
                            if (ctx.mounted) Navigator.of(ctx).pop();
                            if (mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                    content: Text('PIN changed successfully')),
                              );
                            }
                          } catch (err) {
                            setModalState(() {
                              saving = false;
                              dialogErr = AppController.formatError(err);
                            });
                          }
                        },
                  child: const Text('Save'),
                ),
              ],
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final controller = context.watch<AppController>();
    final s = controller.strings;
    final user = controller.user!;
    final merchant = controller.merchant;
    final branch = controller.selectedBranch;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Cashier Profile'),
        actions: [
          IconButton(
            tooltip: s.t('settings'),
            icon: const Icon(Icons.tune_rounded),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => const MobileSettingsScreen(),
                ),
              );
            },
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: EfoyResponsiveContainer(
          maxWidth: 640,
          child: ListView(
            padding: EdgeInsets.fromLTRB(
              EfoyResponsive.horizontalPadding(context),
              16,
              EfoyResponsive.horizontalPadding(context),
              28,
            ),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            radius: 22,
                            backgroundColor: EfoyColors.emerald,
                            child: Text(
                              user.fullName.isNotEmpty
                                  ? user.fullName[0].toUpperCase()
                                  : 'C',
                              style: const TextStyle(
                                color: EfoyColors.surface,
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  user.fullName,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: EfoyColors.navy,
                                  ),
                                ),
                                Text(
                                  user.role,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: EfoyColors.emeraldDark,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const Divider(height: 22),
                      if (user.phone != null) _ProfileLine('Phone', user.phone!),
                      if (merchant != null)
                        _ProfileLine('Business', merchant.displayName),
                      if (branch != null)
                        _ProfileLine(
                            'Assigned Branch', '${branch.name} (${branch.code})'),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              OutlinedButton.icon(
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => const MobileSettingsScreen(),
                    ),
                  );
                },
                icon: const Icon(Icons.tune_rounded),
                label: Text('${s.t('settings')} (Theme, Language & Lock)'),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: _showChangePinDialog,
                icon: const Icon(Icons.pin_outlined),
                label: Text(s.t('change_pin')),
              ),
              const SizedBox(height: 10),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: EfoyColors.dangerSoft,
                  foregroundColor: EfoyColors.danger,
                ),
                onPressed: () async {
                  final nav = Navigator.of(context);
                  await context.read<AppController>().logout();
                  nav.popUntil((route) => route.isFirst);
                },
                icon: const Icon(Icons.logout),
                label: Text(s.t('logout')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ProfileLine extends StatelessWidget {
  const _ProfileLine(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(color: EfoyColors.textSecondary, fontSize: 13),
          ),
          Text(
            value,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              color: EfoyColors.navy,
              fontSize: 13.5,
            ),
          ),
        ],
      ),
    );
  }
}
