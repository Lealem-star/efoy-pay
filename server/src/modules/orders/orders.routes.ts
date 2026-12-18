import { Router } from "express";
import { z } from "zod";
import {
  OrderStatus,
  ProviderCode,
  RoleCode,
} from "../../generated/prisma/enums.js";
import {
  authenticate,
  requireActiveMerchant,
  requirePermission,
  requireRole,
} from "../../middleware/auth.js";
import { AppError } from "../../utils/appError.js";
import { parseSchema } from "../../utils/validate.js";
import { isAddisPayConfigured } from "../providers/addispay.adapter.js";
import {
  initiateHostedDigitalPayment,
  syncDigitalOrderStatus,
} from "./digital-payment.service.js";
import {
  addOrderItem,
  cancelOrder,
  confirmOrder,
  createDraftOrder,
  getOrderDetail,
  getOrderReceipt,
  listOrders,
  recordCashPayment,
  removeOrderItem,
  updateDraftOrderAdjustments,
  updateOrderItem,
} from "./orders.service.js";

export const ordersRouter = Router();

const santimSchema = z
  .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
  .transform((v) => BigInt(v));

const positiveSantimSchema = santimSchema.refine((v) => v > 0n, "Amount must be greater than 0");

const metadataValueSchema = z.union([
  z.string().trim().min(1).max(120),
  z.number().finite(),
  z.boolean(),
]);

const draftItemSchema = z
  .object({
    catalogItemId: z.string().min(1).max(32).optional(),
    oneTimeItem: z
      .object({
        itemName: z.string().trim().min(1).max(150),
        unitPriceSantim: positiveSantimSchema,
      })
      .strict()
      .optional(),
    quantity: z.number().int().min(1).max(1000).default(1),
  })
  .strict()
  .refine(
    (v) => Boolean(v.catalogItemId) !== Boolean(v.oneTimeItem),
    "Each item must provide either catalogItemId or oneTimeItem"
  );

const createOrderSchema = z
  .object({
    branchId: z.string().min(1).max(32),
    items: z.array(draftItemSchema).max(100).optional(),
    discountSantim: santimSchema.optional(),
    tipAmountSantim: santimSchema.optional(),
    customerReferenceId: z.string().min(1).max(32).optional(),
    customerReference: z
      .object({
        refType: z.string().trim().min(1).max(40),
        externalRef: z.string().trim().min(1).max(80),
        label: z.string().trim().min(1).max(120).optional(),
      })
      .strict()
      .optional(),
    industryMetadata: z.record(z.string().min(1).max(40), metadataValueSchema).optional(),
  })
  .strict();

const updateOrderSchema = z
  .object({
    discountSantim: santimSchema.optional(),
    tipAmountSantim: santimSchema.optional(),
    industryMetadata: z.record(z.string().min(1).max(40), metadataValueSchema).optional(),
  })
  .strict();

const updateItemSchema = z
  .object({
    quantity: z.number().int().min(1).max(1000),
  })
  .strict();

const confirmOrderSchema = z
  .object({
    providerCode: z.nativeEnum(ProviderCode).optional(),
    discountSantim: santimSchema.optional(),
    tipAmountSantim: santimSchema.optional(),
  })
  .strict();

const recordCashSchema = z
  .object({
    amountTenderedSantim: positiveSantimSchema,
    note: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

const cancelOrderSchema = z
  .object({
    reason: z.string().trim().min(2).max(200),
  })
  .strict();

const digitalPaySchema = z
  .object({
    providerCode: z.enum([
      ProviderCode.TELEBIRR,
      ProviderCode.CBE_BIRR,
      ProviderCode.MPESA,
      ProviderCode.AWASH,
    ]),
    channel: z.enum(["QR", "USSD_PUSH"]),
    customerPhone: z.string().trim().min(6).max(32).optional(),
    customerAccount: z.string().trim().min(6).max(32).optional(),
    tipAmountSantim: santimSchema.optional(),
  })
  .strict();

const listOrdersQuerySchema = z
  .object({
    branchId: z.string().min(1).max(32).optional(),
    status: z.nativeEnum(OrderStatus).optional(),
    settledProviderCode: z.nativeEnum(ProviderCode).optional(),
    search: z.string().trim().min(1).max(40).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

ordersRouter.post(
  "/orders",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:create"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const body = parseSchema(createOrderSchema, req.body);
      const order = await createDraftOrder(req.auth!, body, req.ip ?? null);
      res.status(201).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.get(
  "/orders",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:read"),
  async (req, res, next) => {
    try {
      const query = parseSchema(listOrdersQuerySchema, req.query);
      const result = await listOrders(req.auth!, {
        branchId: query.branchId,
        status: query.status,
        settledProviderCode: query.settledProviderCode,
        search: query.search,
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
        page: query.page,
        limit: query.limit,
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.get(
  "/orders/:orderId",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:read"),
  async (req, res, next) => {
    try {
      const orderId = String(req.params.orderId);
      let order = await getOrderDetail(req.auth!, orderId);
      if (order.status === OrderStatus.AWAITING_PAYMENT && isAddisPayConfigured()) {
        try {
          order = await syncDigitalOrderStatus(req.auth!, orderId, req.ip ?? null);
        } catch {
          // Keep current order snapshot when background sync hits transient gateway error
        }
      }
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.patch(
  "/orders/:orderId",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:update"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const body = parseSchema(updateOrderSchema, req.body);
      const order = await updateDraftOrderAdjustments(
        req.auth!,
        String(req.params.orderId),
        body,
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.post(
  "/orders/:orderId/items",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:update"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const body = parseSchema(draftItemSchema, req.body);
      const order = await addOrderItem(
        req.auth!,
        String(req.params.orderId),
        body,
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.patch(
  "/orders/:orderId/items/:itemId",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:update"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const body = parseSchema(updateItemSchema, req.body);
      const order = await updateOrderItem(
        req.auth!,
        String(req.params.orderId),
        String(req.params.itemId),
        body.quantity,
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.delete(
  "/orders/:orderId/items/:itemId",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:update"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const order = await removeOrderItem(
        req.auth!,
        String(req.params.orderId),
        String(req.params.itemId),
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.post(
  "/orders/:orderId/confirm",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:update"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const body = parseSchema(confirmOrderSchema, req.body ?? {});
      const order = await confirmOrder(
        req.auth!,
        String(req.params.orderId),
        body,
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.post(
  "/orders/:orderId/pay/cash",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:pay_cash"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const idempotencyKey = req.header("idempotency-key");
      if (!idempotencyKey || !idempotencyKey.trim()) {
        throw new AppError(
          "Idempotency-Key header is required for cash payment recording",
          400,
          "MISSING_IDEMPOTENCY_KEY"
        );
      }

      const body = parseSchema(recordCashSchema, req.body);
      const result = await recordCashPayment(
        req.auth!,
        String(req.params.orderId),
        {
          idempotencyKey,
          amountTenderedSantim: body.amountTenderedSantim,
          note: body.note,
        },
        req.ip ?? null
      );

      res.status(200).json({
        success: true,
        data: result.order,
        idempotentReplay: result.idempotentReplay,
      });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.post(
  "/orders/:orderId/pay/digital",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:create"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const idempotencyKey = req.header("idempotency-key")?.trim() ?? "";
      const body = parseSchema(digitalPaySchema, req.body);

      const result = await initiateHostedDigitalPayment(
        req.auth!,
        String(req.params.orderId),
        {
          idempotencyKey,
          providerCode: body.providerCode,
          channel: body.channel,
          customerPhone: body.customerPhone,
          customerAccount: body.customerAccount,
          tipAmountSantim: body.tipAmountSantim,
        },
        req.ip ?? null
      );

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.post(
  "/orders/:orderId/pay/digital/sync",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:read"),
  async (req, res, next) => {
    try {
      const order = await syncDigitalOrderStatus(
        req.auth!,
        String(req.params.orderId),
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.post(
  "/orders/:orderId/cancel",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("order:cancel"),
  requireActiveMerchant,
  async (req, res, next) => {
    try {
      const body = parseSchema(cancelOrderSchema, req.body);
      const order = await cancelOrder(
        req.auth!,
        String(req.params.orderId),
        body.reason,
        req.ip ?? null
      );
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
);

ordersRouter.get(
  "/orders/:orderId/receipt",
  authenticate,
  requireRole(RoleCode.OWNER, RoleCode.CASHIER),
  requirePermission("receipt:read"),
  async (req, res, next) => {
    try {
      const receipt = await getOrderReceipt(req.auth!, String(req.params.orderId));
      res.status(200).json({ success: true, data: receipt });
    } catch (err) {
      next(err);
    }
  }
);
