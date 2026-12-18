import { Router } from "express";
import { adminRouter } from "../modules/admin/admin.routes.js";
import { authRouter } from "../modules/auth/auth.routes.js";
import { branchesRouter } from "../modules/branches/branches.routes.js";
import { catalogRouter } from "../modules/catalog/catalog.routes.js";
import { ledgerRouter } from "../modules/ledger/ledger.routes.js";
import { merchantsRouter } from "../modules/merchants/merchants.routes.js";
import { ordersRouter } from "../modules/orders/orders.routes.js";
import { pricingRouter } from "../modules/pricing/pricing.routes.js";
import { providersRouter } from "../modules/providers/providers.routes.js";
import { webhooksRouter } from "../modules/providers/webhooks.routes.js";
import { staffRouter } from "../modules/staff/staff.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiV1Router = Router();

apiV1Router.use(healthRouter);
apiV1Router.use("/auth", authRouter);
apiV1Router.use("/admin", adminRouter);
apiV1Router.use(merchantsRouter);
apiV1Router.use(branchesRouter);
apiV1Router.use(staffRouter);
apiV1Router.use(catalogRouter);
apiV1Router.use(pricingRouter);
apiV1Router.use(providersRouter);
apiV1Router.use("/webhooks", webhooksRouter);
apiV1Router.use(ledgerRouter);
apiV1Router.use(ordersRouter);
