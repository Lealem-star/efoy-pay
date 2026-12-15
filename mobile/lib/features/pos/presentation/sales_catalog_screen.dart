import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/efoy_theme.dart';
import '../../../core/ui/responsive.dart';
import '../../../core/utils/etb_formatter.dart';
import '../../../data/models/pos_models.dart';
import '../../../state/app_controller.dart';
import '../../shared/efoy_widgets.dart';
import 'checkout_screen.dart';

Future<void> showOneTimeSaleDialog(BuildContext context) async {
  final controller = context.read<AppController>();
  final s = controller.strings;
  final nameCtrl = TextEditingController();
  final amountCtrl = TextEditingController();
  String? errorText;

  await showDialog<void>(
    context: context,
    builder: (dialogCtx) {
      return StatefulBuilder(
        builder: (ctx, setModalState) {
          return AlertDialog(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            title: Text(
              s.t('one_time_sale'),
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                color: EfoyColors.navy,
              ),
            ),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    s.t('one_time_subtitle'),
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: EfoyColors.textSecondary,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 14),
                  if (errorText != null) ...[
                    Text(
                      errorText!,
                      style: const TextStyle(
                        color: EfoyColors.danger,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  TextField(
                    controller: nameCtrl,
                    decoration: InputDecoration(
                      labelText: s.t('item_name'),
                      prefixIcon: const Icon(Icons.edit_note),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: amountCtrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: s.t('sale_amount'),
                      hintText: '215.00',
                      prefixIcon: const Icon(Icons.payments_outlined),
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogCtx).pop(),
                child: Text(s.t('cancel')),
              ),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: EfoyColors.emerald,
                  minimumSize: const Size(120, 44),
                ),
                onPressed: () {
                  final name = nameCtrl.text.trim();
                  if (name.isEmpty) {
                    setModalState(() => errorText = 'Enter an item name');
                    return;
                  }
                  final santim = EtbFormatter.tryParseEtbInputToSantim(amountCtrl.text);
                  if (santim == null) {
                    setModalState(() => errorText = 'Enter a valid ETB amount (> 0)');
                    return;
                  }
                  controller.addOneTimeItem(
                    itemName: name,
                    unitPriceSantim: santim,
                  );
                  Navigator.of(dialogCtx).pop();
                },
                child: Text(s.t('add_to_sale')),
              ),
            ],
          );
        },
      );
    },
  );
}

/// SCREEN 06 — Product Catalog & One-Time Sale
class SalesCatalogScreen extends StatefulWidget {
  const SalesCatalogScreen({super.key});

  @override
  State<SalesCatalogScreen> createState() => _SalesCatalogScreenState();
}

class _SalesCatalogScreenState extends State<SalesCatalogScreen> {
  List<CatalogCategory> _categories = const [];
  List<CatalogItem> _items = const [];
  String? _selectedCategoryId;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadCatalog();
  }

  Future<void> _loadCatalog() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final app = context.read<AppController>();
      final res = await app.merchantRepo.getCatalog(
        branchId: app.selectedBranch?.id,
      );
      if (mounted) {
        setState(() {
          _categories = res.categories;
          _items = res.items;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = AppController.formatError(err));
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  void _openCartSheet() {
    final s = context.read<AppController>().strings;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) {
        return Consumer<AppController>(
          builder: (_, app, _) {
            final items = app.cart;
            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: EfoyColors.border,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          s.t('current_sale'),
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.navy,
                          ),
                        ),
                        if (items.isNotEmpty)
                          TextButton(
                            onPressed: () {
                              app.clearCart();
                              Navigator.of(sheetCtx).pop();
                            },
                            child: Text(
                              s.t('clear_all'),
                              style: const TextStyle(color: EfoyColors.danger),
                            ),
                          ),
                      ],
                    ),
                    const Divider(),
                    if (items.isEmpty)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 24),
                        child: Text(
                          'No items in sale.',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: EfoyColors.textSecondary),
                        ),
                      )
                    else
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxHeight: 280),
                        child: ListView.separated(
                          shrinkWrap: true,
                          itemCount: items.length,
                          separatorBuilder: (_, _) => const Divider(height: 12),
                          itemBuilder: (_, idx) {
                            final item = items[idx];
                            return Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.itemName,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 14,
                                        ),
                                      ),
                                      Text(
                                        EtbFormatter.formatEtb(item.unitPriceSantim),
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: EfoyColors.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Container(
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: EfoyColors.border),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      IconButton(
                                        visualDensity: VisualDensity.compact,
                                        icon: const Icon(Icons.remove, size: 16),
                                        onPressed: () =>
                                            app.updateCartQuantity(idx, -1),
                                      ),
                                      Text(
                                        '${item.quantity}',
                                        style: const TextStyle(fontWeight: FontWeight.w700),
                                      ),
                                      IconButton(
                                        visualDensity: VisualDensity.compact,
                                        icon: const Icon(Icons.add,
                                            size: 16, color: EfoyColors.emerald),
                                        onPressed: () =>
                                            app.updateCartQuantity(idx, 1),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Text(
                                  EtbFormatter.formatEtb(item.lineTotalSantim),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 13.5,
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
                      ),
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          s.t('subtotal'),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        Text(
                          EtbFormatter.formatEtb(app.cartSubtotalSantim),
                          style: const TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w800,
                            color: EfoyColors.emeraldDark,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: items.isEmpty
                                ? null
                                : () {
                                    Navigator.of(sheetCtx).pop();
                                    Navigator.of(context).push(
                                      MaterialPageRoute(
                                        builder: (_) => const CheckoutScreen(
                                          initialProviderCode: 'CASH',
                                        ),
                                      ),
                                    );
                                  },
                            icon: const Icon(Icons.payments_outlined),
                            label: const Text('Cash'),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          flex: 2,
                          child: ElevatedButton.icon(
                            onPressed: items.isEmpty
                                ? null
                                : () {
                                    Navigator.of(sheetCtx).pop();
                                    Navigator.of(context).push(
                                      MaterialPageRoute(
                                        builder: (_) => const CheckoutScreen(
                                          initialProviderCode: 'TELEBIRR',
                                        ),
                                      ),
                                    );
                                  },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: EfoyColors.emerald,
                            ),
                            icon: const Icon(Icons.qr_code_2),
                            label: const Text('QR / Payment Prompt'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final filteredItems = _selectedCategoryId == null
        ? _items
        : _items.where((i) => i.categoryId == _selectedCategoryId).toList();

    return Consumer<AppController>(
      builder: (context, controller, _) {
        final s = controller.strings;
        return Scaffold(
          appBar: AppBar(
            title: Text(s.t('catalog_title')),
            actions: [
              Padding(
                padding: const EdgeInsets.only(right: 12),
                child: EfoyResponsive.isCompactPhone(context)
                    ? IconButton(
                        tooltip: s.t('one_time_sale'),
                        onPressed: () => showOneTimeSaleDialog(context),
                        icon: const Icon(Icons.add_circle_outline,
                            color: EfoyColors.emerald),
                      )
                    : OutlinedButton.icon(
                        onPressed: () => showOneTimeSaleDialog(context),
                        icon: const Icon(Icons.add_circle_outline,
                            size: 18, color: EfoyColors.emerald),
                        label: Text(s.t('one_time_sale')),
                      ),
              ),
            ],
          ),
          body: _loading
              ? const Center(child: CircularProgressIndicator())
              : EfoyResponsiveContainer(
                  maxWidth: 880,
                  child: Column(
                    children: [
                    if (_error != null)
                      Padding(
                        padding: const EdgeInsets.all(16),
                        child: EfoyErrorBanner(
                          message: _error!,
                          onRetry: _loadCatalog,
                        ),
                      ),
                    if (_categories.isNotEmpty)
                      SizedBox(
                        height: 54,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: ChoiceChip(
                                label: Text(s.t('all_categories')),
                                selected: _selectedCategoryId == null,
                                onSelected: (_) =>
                                    setState(() => _selectedCategoryId = null),
                              ),
                            ),
                            ..._categories.map(
                              (c) => Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: ChoiceChip(
                                  label: Text(c.name),
                                  selected: _selectedCategoryId == c.id,
                                  onSelected: (_) =>
                                      setState(() => _selectedCategoryId = c.id),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    Expanded(
                      child: filteredItems.isEmpty
                          ? Center(
                              child: Padding(
                                padding: const EdgeInsets.all(24),
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    const Icon(Icons.inventory_2_outlined,
                                        size: 48, color: EfoyColors.textSecondary),
                                    const SizedBox(height: 12),
                                    const Text(
                                      'No catalog items in this category yet.',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w700,
                                        color: EfoyColors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    const Text(
                                      'Add items from the Owner Workspace or use One-Time Sale.',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(color: EfoyColors.textSecondary),
                                    ),
                                    const SizedBox(height: 16),
                                    OutlinedButton.icon(
                                      onPressed: () =>
                                          showOneTimeSaleDialog(context),
                                      icon: const Icon(Icons.add),
                                      label: Text(s.t('one_time_sale')),
                                    ),
                                  ],
                                ),
                              ),
                            )
                          : EfoyResponsive.isTablet(context)
                              ? GridView.builder(
                                  padding:
                                      const EdgeInsets.fromLTRB(16, 12, 16, 100),
                                  gridDelegate:
                                      SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount:
                                        EfoyResponsive.gridColumns(context),
                                    crossAxisSpacing: 12,
                                    mainAxisSpacing: 12,
                                    childAspectRatio: 2.5,
                                  ),
                                  itemCount: filteredItems.length,
                                  itemBuilder: (_, idx) {
                                    final item = filteredItems[idx];
                                    return Card(
                                      child: ListTile(
                                        contentPadding:
                                            const EdgeInsets.symmetric(
                                                horizontal: 14, vertical: 6),
                                        title: Text(
                                          item.name,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: EfoyColors.navy,
                                          ),
                                        ),
                                        subtitle: Text(
                                          EtbFormatter.formatEtb(
                                              item.effectivePriceSantim),
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: EfoyColors.emeraldDark,
                                          ),
                                        ),
                                        trailing: ElevatedButton(
                                          style: ElevatedButton.styleFrom(
                                            minimumSize: const Size(52, 36),
                                            backgroundColor:
                                                item.effectiveAvailable
                                                    ? EfoyColors.navy
                                                    : EfoyColors.border,
                                          ),
                                          onPressed: item.effectiveAvailable
                                              ? () => controller
                                                  .addCatalogItem(item)
                                              : null,
                                          child: const Icon(Icons.add, size: 18),
                                        ),
                                      ),
                                    );
                                  },
                                )
                              : ListView.separated(
                                  padding:
                                      const EdgeInsets.fromLTRB(16, 12, 16, 100),
                                  itemCount: filteredItems.length,
                                  separatorBuilder: (_, _) =>
                                      const SizedBox(height: 10),
                                  itemBuilder: (_, idx) {
                                    final item = filteredItems[idx];
                                    return Card(
                                      child: ListTile(
                                        contentPadding:
                                            const EdgeInsets.symmetric(
                                                horizontal: 16, vertical: 6),
                                        title: Text(
                                          item.name,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: EfoyColors.navy,
                                          ),
                                        ),
                                        subtitle: Text(
                                          EtbFormatter.formatEtb(
                                              item.effectivePriceSantim),
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: EfoyColors.emeraldDark,
                                          ),
                                        ),
                                        trailing: ElevatedButton(
                                          style: ElevatedButton.styleFrom(
                                            minimumSize: const Size(64, 38),
                                            backgroundColor:
                                                item.effectiveAvailable
                                                    ? EfoyColors.navy
                                                    : EfoyColors.border,
                                          ),
                                          onPressed: item.effectiveAvailable
                                              ? () => controller
                                                  .addCatalogItem(item)
                                              : null,
                                          child: const Icon(Icons.add, size: 18),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                    ),
                  ],
                  ),
                ),
          bottomNavigationBar: controller.cartItemCount > 0
              ? SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                    child: InkWell(
                      onTap: _openCartSheet,
                      borderRadius: BorderRadius.circular(14),
                      child: Container(
                        padding:
                            const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                        decoration: BoxDecoration(
                          color: EfoyColors.emerald,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.white24,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                '${controller.cartItemCount}',
                                style: const TextStyle(
                                  color: EfoyColors.surface,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                s.t('view_sale'),
                                style: const TextStyle(
                                  color: EfoyColors.surface,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 15,
                                ),
                              ),
                            ),
                            Text(
                              EtbFormatter.formatEtb(controller.cartSubtotalSantim),
                              style: const TextStyle(
                                color: EfoyColors.surface,
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                              ),
                            ),
                            const SizedBox(width: 4),
                            const Icon(Icons.chevron_right, color: EfoyColors.surface),
                          ],
                        ),
                      ),
                    ),
                  ),
                )
              : null,
        );
      },
    );
  }
}
