import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../state/app_controller.dart';

/// Displays a newly generated Cashier Initial POS PIN (or reset PIN) so the owner
/// can copy it or send it directly via their own SMS app, WhatsApp, or OS Share sheet.
Future<void> showCashierCredentialsDialog(
  BuildContext context, {
  required String fullName,
  required String phone,
  required String initialPin,
  String? branchName,
  String? businessName,
  bool isReset = false,
}) async {
  final controller = context.read<AppController>();
  final business = (businessName != null && businessName.trim().isNotEmpty)
      ? businessName.trim()
      : (controller.merchant?.displayName ?? 'Efoy Pay POS');
  final branchLine = (branchName != null && branchName.trim().isNotEmpty)
      ? '\nBranch: $branchName'
      : '';

  final shareMessage = 'Efoy Pay POS Cashier Access ($business)\n'
      'Name: $fullName\n'
      'Phone: $phone$branchLine\n'
      'Initial POS PIN: $initialPin\n\n'
      'Open the Efoy Pay Mobile App, sign in with your phone number and this PIN, '
      'and change your PIN anytime in Settings.';

  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) {
      bool copied = false;
      String? launchStatus;

      return StatefulBuilder(
        builder: (ctx, setDialogState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final textCol = EfoyColors.textPrimaryOf(ctx);
          final muted = EfoyColors.textSecondaryOf(ctx);

          return AlertDialog(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
            ),
            title: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: EfoyColors.emeraldSoft,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.verified_user_outlined,
                    color: EfoyColors.emerald,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    isReset ? 'New Cashier PIN Ready' : 'Cashier Ready to Sign In',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: textCol,
                    ),
                  ),
                ),
              ],
            ),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    isReset
                        ? 'Send this new PIN to $fullName using your own SMS, WhatsApp, or clipboard.'
                        : 'No SMS OTP required. Copy or send this initial PIN directly to $fullName.',
                    style: TextStyle(fontSize: 12.5, color: muted, height: 1.4),
                  ),
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isDark
                          ? const Color(0xFF0E1726)
                          : const Color(0xFFF6F8FA),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: EfoyColors.borderOf(ctx)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          fullName,
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 14.5,
                            color: textCol,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          branchName != null && branchName.isNotEmpty
                              ? '$phone · $branchName'
                              : phone,
                          style: TextStyle(fontSize: 12.5, color: muted),
                        ),
                        const Divider(height: 20),
                        Text(
                          'INITIAL POS PIN',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                            color: muted,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            SelectableText(
                              initialPin,
                              style: const TextStyle(
                                fontSize: 26,
                                fontWeight: FontWeight.w900,
                                letterSpacing: 4,
                                color: EfoyColors.emerald,
                              ),
                            ),
                            IconButton(
                              tooltip: 'Copy PIN',
                              onPressed: () async {
                                await controller.shareService.copyText(initialPin);
                                if (ctx.mounted) {
                                  setDialogState(() {
                                    copied = true;
                                    launchStatus = 'PIN copied to clipboard';
                                  });
                                }
                              },
                              icon: Icon(
                                copied ? Icons.check_circle_rounded : Icons.copy_rounded,
                                color: EfoyColors.emerald,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  if (launchStatus != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      launchStatus!,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: EfoyColors.emerald,
                      ),
                    ),
                  ],
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            await controller.shareService.copyText(shareMessage);
                            if (ctx.mounted) {
                              setDialogState(() {
                                copied = true;
                                launchStatus = 'Login details copied to clipboard';
                              });
                            }
                          },
                          icon: const Icon(Icons.copy_all_rounded, size: 17),
                          label: const Text('Copy'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 44),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            final ok = await controller.shareService.sendSms(
                              phone: phone,
                              message: shareMessage,
                            );
                            if (!ok && ctx.mounted) {
                              setDialogState(() {
                                launchStatus =
                                    'No SMS app available — use Copy or Share.';
                              });
                            }
                          },
                          icon: const Icon(Icons.sms_outlined, size: 17),
                          label: const Text('SMS'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 44),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: () async {
                            final ok = await controller.shareService.sendWhatsApp(
                              phone: phone,
                              message: shareMessage,
                            );
                            if (!ok && ctx.mounted) {
                              setDialogState(() {
                                launchStatus =
                                    'WhatsApp not detected — use Share or Copy.';
                              });
                            }
                          },
                          icon: const Icon(Icons.chat_rounded, size: 17),
                          label: const Text('WhatsApp'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF128C7E),
                            foregroundColor: Colors.white,
                            minimumSize: const Size(0, 44),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            await controller.shareService.shareText(
                              subject: 'Efoy Pay POS Cashier Credentials',
                              message: shareMessage,
                            );
                          },
                          icon: const Icon(Icons.share_rounded, size: 17),
                          label: const Text('Share'),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 44),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Done'),
              ),
            ],
          );
        },
      );
    },
  );
}
