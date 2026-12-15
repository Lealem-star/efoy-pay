-- CreateTable
CREATE TABLE `MerchantIndustry` (
    `id` VARCHAR(32) NOT NULL,
    `code` ENUM('RESTAURANT_CAFE', 'HOSPITAL_CLINIC', 'PHARMACY', 'SCHOOL_COLLEGE', 'RETAIL_MINIMARKET') NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `defaultTippingEnabled` BOOLEAN NOT NULL DEFAULT false,
    `allowedMetadataKeys` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MerchantIndustry_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentProvider` (
    `id` VARCHAR(32) NOT NULL,
    `code` ENUM('TELEBIRR', 'CBE_BIRR', 'MPESA', 'AWASH', 'CASH') NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `supportsQr` BOOLEAN NOT NULL DEFAULT false,
    `supportsUssdPush` BOOLEAN NOT NULL DEFAULT false,
    `supportsPayout` BOOLEAN NOT NULL DEFAULT false,
    `supportsRefund` BOOLEAN NOT NULL DEFAULT false,
    `defaultExpirySeconds` INTEGER NOT NULL DEFAULT 90,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PaymentProvider_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Permission` (
    `id` VARCHAR(32) NOT NULL,
    `code` VARCHAR(80) NOT NULL,
    `description` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `Permission_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RolePermission` (
    `role_code` ENUM('SUPER_ADMIN', 'OWNER', 'CASHIER') NOT NULL,
    `permissionId` VARCHAR(32) NOT NULL,

    PRIMARY KEY (`role_code`, `permissionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Merchant` (
    `id` VARCHAR(32) NOT NULL,
    `industryId` VARCHAR(32) NOT NULL,
    `businessName` VARCHAR(150) NOT NULL,
    `displayName` VARCHAR(150) NOT NULL,
    `tinNumber` VARCHAR(40) NULL,
    `tradeLicenseNo` VARCHAR(60) NULL,
    `primaryPhone` VARCHAR(20) NOT NULL,
    `primaryEmail` VARCHAR(150) NULL,
    `status` ENUM('PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'REJECTED') NOT NULL DEFAULT 'PENDING_REVIEW',
    `tippingEnabled` BOOLEAN NOT NULL DEFAULT false,
    `receiptFooter` VARCHAR(255) NULL,
    `approvedById` VARCHAR(32) NULL,
    `approvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Merchant_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `Merchant_industryId_idx`(`industryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Branch` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `code` VARCHAR(32) NOT NULL,
    `address` VARCHAR(255) NULL,
    `phone` VARCHAR(20) NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Branch_merchantId_status_idx`(`merchantId`, `status`),
    UNIQUE INDEX `Branch_merchantId_code_key`(`merchantId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `role` ENUM('SUPER_ADMIN', 'OWNER', 'CASHIER') NOT NULL,
    `fullName` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `email` VARCHAR(150) NULL,
    `pinHash` VARCHAR(255) NULL,
    `passwordHash` VARCHAR(255) NULL,
    `mfaSecretEnc` VARCHAR(255) NULL,
    `mfaEnabled` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('INVITED', 'ACTIVE', 'INACTIVE', 'LOCKED') NOT NULL DEFAULT 'INVITED',
    `failedAttempts` INTEGER NOT NULL DEFAULT 0,
    `lockedUntil` DATETIME(3) NULL,
    `preferredLanguage` VARCHAR(8) NOT NULL DEFAULT 'en',
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_phone_key`(`phone`),
    UNIQUE INDEX `User_email_key`(`email`),
    INDEX `User_merchantId_role_status_idx`(`merchantId`, `role`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserBranchAssignment` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `isPrimary` BOOLEAN NOT NULL DEFAULT true,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `revokedAt` DATETIME(3) NULL,

    INDEX `UserBranchAssignment_merchantId_branchId_isActive_idx`(`merchantId`, `branchId`, `isActive`),
    UNIQUE INDEX `UserBranchAssignment_userId_branchId_key`(`userId`, `branchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserSession` (
    `id` VARCHAR(32) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `refreshTokenHash` VARCHAR(128) NOT NULL,
    `tokenFamily` VARCHAR(64) NOT NULL,
    `deviceId` VARCHAR(128) NULL,
    `platform` VARCHAR(16) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `UserSession_refreshTokenHash_key`(`refreshTokenHash`),
    INDEX `UserSession_userId_revokedAt_idx`(`userId`, `revokedAt`),
    INDEX `UserSession_tokenFamily_idx`(`tokenFamily`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OtpChallenge` (
    `id` VARCHAR(32) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `purpose` VARCHAR(32) NOT NULL,
    `codeHash` VARCHAR(128) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NOT NULL,
    `consumedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `OtpChallenge_userId_purpose_expiresAt_idx`(`userId`, `purpose`, `expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerReference` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NULL,
    `refType` VARCHAR(40) NOT NULL,
    `externalRef` VARCHAR(80) NOT NULL,
    `label` VARCHAR(120) NULL,
    `phoneLast4` CHAR(4) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CustomerReference_merchantId_branchId_idx`(`merchantId`, `branchId`),
    UNIQUE INDEX `CustomerReference_merchantId_refType_externalRef_key`(`merchantId`, `refType`, `externalRef`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CatalogCategory` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CatalogCategory_merchantId_status_sortOrder_idx`(`merchantId`, `status`, `sortOrder`),
    UNIQUE INDEX `CatalogCategory_merchantId_name_key`(`merchantId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CatalogItem` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `categoryId` VARCHAR(32) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `sku` VARCHAR(64) NULL,
    `unitLabel` VARCHAR(32) NULL,
    `priceSantim` BIGINT NOT NULL,
    `isAvailable` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `metadataSchema` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CatalogItem_merchantId_categoryId_status_idx`(`merchantId`, `categoryId`, `status`),
    INDEX `CatalogItem_merchantId_sku_idx`(`merchantId`, `sku`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BranchCatalogItem` (
    `id` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `catalogItemId` VARCHAR(32) NOT NULL,
    `priceOverrideSantim` BIGINT NULL,
    `isAvailable` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `BranchCatalogItem_branchId_catalogItemId_key`(`branchId`, `catalogItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CommissionRule` (
    `id` VARCHAR(32) NOT NULL,
    `scope` ENUM('BRANCH_OVERRIDE', 'MERCHANT', 'INDUSTRY', 'GLOBAL') NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `branchId` VARCHAR(32) NULL,
    `industryId` VARCHAR(32) NULL,
    `providerId` VARCHAR(32) NULL,
    `feeType` ENUM('PERCENTAGE', 'FIXED', 'HYBRID') NOT NULL,
    `platformPercentageBps` INTEGER NOT NULL DEFAULT 0,
    `platformFixedSantim` BIGINT NOT NULL DEFAULT 0,
    `providerPercentageBps` INTEGER NOT NULL DEFAULT 0,
    `providerFixedSantim` BIGINT NOT NULL DEFAULT 0,
    `minTotalFeeSantim` BIGINT NOT NULL DEFAULT 0,
    `maxTotalFeeSantim` BIGINT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `effectiveFrom` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `effectiveTo` DATETIME(3) NULL,
    `createdById` VARCHAR(32) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CommissionRule_scope_isActive_effectiveFrom_idx`(`scope`, `isActive`, `effectiveFrom`),
    INDEX `CommissionRule_merchantId_branchId_providerId_isActive_idx`(`merchantId`, `branchId`, `providerId`, `isActive`),
    INDEX `CommissionRule_industryId_providerId_isActive_idx`(`industryId`, `providerId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CommissionSnapshot` (
    `id` VARCHAR(32) NOT NULL,
    `orderId` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `commissionRuleId` VARCHAR(32) NULL,
    `appliedScope` ENUM('BRANCH_OVERRIDE', 'MERCHANT', 'INDUSTRY', 'GLOBAL') NOT NULL,
    `feeType` ENUM('PERCENTAGE', 'FIXED', 'HYBRID') NOT NULL,
    `baseAmountSantim` BIGINT NOT NULL,
    `platformFeeSantim` BIGINT NOT NULL,
    `providerFeeSantim` BIGINT NOT NULL,
    `totalFeeSantim` BIGINT NOT NULL,
    `chargedTo` VARCHAR(16) NOT NULL DEFAULT 'CUSTOMER',
    `ruleSummaryJson` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CommissionSnapshot_orderId_key`(`orderId`),
    INDEX `CommissionSnapshot_merchantId_createdAt_idx`(`merchantId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Order` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `cashierUserId` VARCHAR(32) NOT NULL,
    `customerReferenceId` VARCHAR(32) NULL,
    `orderNumber` INTEGER NOT NULL,
    `referenceCode` VARCHAR(24) NOT NULL,
    `discountSantim` BIGINT NOT NULL DEFAULT 0,
    `taxSantim` BIGINT NOT NULL DEFAULT 0,
    `baseAmountSantim` BIGINT NOT NULL,
    `feeAmountSantim` BIGINT NOT NULL DEFAULT 0,
    `tipAmountSantim` BIGINT NOT NULL DEFAULT 0,
    `totalPayableSantim` BIGINT NOT NULL,
    `status` ENUM('PENDING', 'PAID', 'CANCELLED', 'FAILED', 'EXPIRED', 'PARTIALLY_REFUNDED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `settledProviderCode` ENUM('TELEBIRR', 'CBE_BIRR', 'MPESA', 'AWASH', 'CASH') NULL,
    `isOneTimeSale` BOOLEAN NOT NULL DEFAULT false,
    `industryMetadata` JSON NULL,
    `expiresAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Order_referenceCode_key`(`referenceCode`),
    INDEX `Order_merchantId_branchId_createdAt_idx`(`merchantId`, `branchId`, `createdAt`),
    INDEX `Order_merchantId_cashierUserId_createdAt_idx`(`merchantId`, `cashierUserId`, `createdAt`),
    INDEX `Order_merchantId_status_createdAt_idx`(`merchantId`, `status`, `createdAt`),
    UNIQUE INDEX `Order_merchantId_orderNumber_key`(`merchantId`, `orderNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderItem` (
    `id` VARCHAR(32) NOT NULL,
    `orderId` VARCHAR(32) NOT NULL,
    `catalogItemId` VARCHAR(32) NULL,
    `itemName` VARCHAR(150) NOT NULL,
    `unitPriceSantim` BIGINT NOT NULL,
    `quantity` INTEGER NOT NULL,
    `lineTotalSantim` BIGINT NOT NULL,

    INDEX `OrderItem_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaymentAttempt` (
    `id` VARCHAR(32) NOT NULL,
    `orderId` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `providerId` VARCHAR(32) NOT NULL,
    `channel` ENUM('QR', 'USSD_PUSH', 'CASH') NOT NULL,
    `idempotencyKey` VARCHAR(64) NOT NULL,
    `customerPhoneMasked` VARCHAR(20) NULL,
    `customerPhoneHash` VARCHAR(64) NULL,
    `amountRequestedSantim` BIGINT NOT NULL,
    `status` ENUM('PENDING', 'AWAITING_CUSTOMER_AUTHORIZATION', 'PROCESSING', 'SUCCESSFUL', 'FAILED', 'EXPIRED', 'CANCELLED', 'UNKNOWN_RECONCILIATION_REQUIRED') NOT NULL DEFAULT 'PENDING',
    `providerIntentRef` VARCHAR(128) NULL,
    `providerTxRef` VARCHAR(128) NULL,
    `qrPayload` TEXT NULL,
    `failureCode` VARCHAR(64) NULL,
    `failureReason` VARCHAR(255) NULL,
    `expiresAt` DATETIME(3) NULL,
    `confirmedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PaymentAttempt_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `PaymentAttempt_providerTxRef_key`(`providerTxRef`),
    INDEX `PaymentAttempt_orderId_status_idx`(`orderId`, `status`),
    INDEX `PaymentAttempt_merchantId_status_createdAt_idx`(`merchantId`, `status`, `createdAt`),
    INDEX `PaymentAttempt_status_expiresAt_idx`(`status`, `expiresAt`),
    INDEX `PaymentAttempt_providerIntentRef_idx`(`providerIntentRef`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WebhookEvent` (
    `id` VARCHAR(32) NOT NULL,
    `provider` VARCHAR(32) NOT NULL,
    `providerEventId` VARCHAR(128) NOT NULL,
    `paymentAttemptId` VARCHAR(32) NULL,
    `withdrawalId` VARCHAR(32) NULL,
    `signatureValid` BOOLEAN NOT NULL,
    `payloadSanitized` JSON NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `WebhookEvent_providerEventId_key`(`providerEventId`),
    INDEX `WebhookEvent_provider_createdAt_idx`(`provider`, `createdAt`),
    INDEX `WebhookEvent_paymentAttemptId_idx`(`paymentAttemptId`),
    INDEX `WebhookEvent_withdrawalId_idx`(`withdrawalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Tip` (
    `id` VARCHAR(32) NOT NULL,
    `orderId` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `cashierUserId` VARCHAR(32) NOT NULL,
    `amountSantim` BIGINT NOT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `confirmedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Tip_orderId_key`(`orderId`),
    INDEX `Tip_merchantId_cashierUserId_status_createdAt_idx`(`merchantId`, `cashierUserId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LedgerAccount` (
    `id` VARCHAR(32) NOT NULL,
    `scopeKey` VARCHAR(128) NOT NULL,
    `accountType` ENUM('PROVIDER_CLEARING', 'MERCHANT_PROCEEDS', 'CASHIER_TIPS', 'PLATFORM_FEE_REVENUE', 'PROVIDER_FEE_PAYABLE', 'PAYOUT_HOLD_CLEARING', 'DISBURSEMENT_CLEARING', 'REFUND_CLEARING', 'SETTLEMENT_BANK_CLEARING') NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `userId` VARCHAR(32) NULL,
    `paymentProviderId` VARCHAR(32) NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'ETB',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `LedgerAccount_scopeKey_key`(`scopeKey`),
    INDEX `LedgerAccount_merchantId_accountType_idx`(`merchantId`, `accountType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Wallet` (
    `id` VARCHAR(32) NOT NULL,
    `scopeKey` VARCHAR(128) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `ownerUserId` VARCHAR(32) NULL,
    `walletType` ENUM('MERCHANT_BUSINESS', 'CASHIER_TIP') NOT NULL,
    `ledgerAccountId` VARCHAR(32) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'ETB',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Wallet_scopeKey_key`(`scopeKey`),
    UNIQUE INDEX `Wallet_ledgerAccountId_key`(`ledgerAccountId`),
    INDEX `Wallet_merchantId_walletType_idx`(`merchantId`, `walletType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LedgerJournal` (
    `id` VARCHAR(32) NOT NULL,
    `journalRef` VARCHAR(40) NOT NULL,
    `journalType` ENUM('PAYMENT_CONFIRMED', 'WITHDRAWAL_HOLD', 'WITHDRAWAL_COMPLETED', 'WITHDRAWAL_REVERSED', 'REFUND_POSTED', 'SETTLEMENT_BATCH', 'MANUAL_ADJUSTMENT') NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `orderId` VARCHAR(32) NULL,
    `paymentAttemptId` VARCHAR(32) NULL,
    `withdrawalId` VARCHAR(32) NULL,
    `refundId` VARCHAR(32) NULL,
    `settlementId` VARCHAR(32) NULL,
    `idempotencyKey` VARCHAR(80) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'ETB',
    `description` VARCHAR(255) NOT NULL,
    `postedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `LedgerJournal_journalRef_key`(`journalRef`),
    UNIQUE INDEX `LedgerJournal_idempotencyKey_key`(`idempotencyKey`),
    INDEX `LedgerJournal_merchantId_postedAt_idx`(`merchantId`, `postedAt`),
    INDEX `LedgerJournal_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LedgerEntry` (
    `id` VARCHAR(32) NOT NULL,
    `journalId` VARCHAR(32) NOT NULL,
    `ledgerAccountId` VARCHAR(32) NOT NULL,
    `direction` ENUM('DEBIT', 'CREDIT') NOT NULL,
    `amountSantim` BIGINT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `LedgerEntry_ledgerAccountId_createdAt_idx`(`ledgerAccountId`, `createdAt`),
    INDEX `LedgerEntry_journalId_idx`(`journalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Withdrawal` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `walletId` VARCHAR(32) NOT NULL,
    `requestedByUserId` VARCHAR(32) NOT NULL,
    `destinationType` ENUM('TELEBIRR', 'CBE_BIRR', 'CBE_BANK') NOT NULL,
    `destinationAccount` VARCHAR(40) NOT NULL,
    `amountSantim` BIGINT NOT NULL,
    `status` ENUM('PROCESSING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PROCESSING',
    `idempotencyKey` VARCHAR(64) NOT NULL,
    `providerPayoutRef` VARCHAR(128) NULL,
    `failureReason` VARCHAR(255) NULL,
    `requestedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completedAt` DATETIME(3) NULL,

    UNIQUE INDEX `Withdrawal_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `Withdrawal_providerPayoutRef_key`(`providerPayoutRef`),
    INDEX `Withdrawal_merchantId_status_requestedAt_idx`(`merchantId`, `status`, `requestedAt`),
    INDEX `Withdrawal_walletId_requestedAt_idx`(`walletId`, `requestedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Refund` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NOT NULL,
    `branchId` VARCHAR(32) NOT NULL,
    `orderId` VARCHAR(32) NOT NULL,
    `paymentAttemptId` VARCHAR(32) NOT NULL,
    `requestedByUserId` VARCHAR(32) NOT NULL,
    `baseRefundSantim` BIGINT NOT NULL,
    `feeRefundSantim` BIGINT NOT NULL DEFAULT 0,
    `tipRefundSantim` BIGINT NOT NULL DEFAULT 0,
    `totalRefundSantim` BIGINT NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `idempotencyKey` VARCHAR(64) NOT NULL,
    `providerRefundRef` VARCHAR(128) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Refund_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `Refund_providerRefundRef_key`(`providerRefundRef`),
    INDEX `Refund_merchantId_status_createdAt_idx`(`merchantId`, `status`, `createdAt`),
    INDEX `Refund_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Settlement` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `providerId` VARCHAR(32) NOT NULL,
    `batchRef` VARCHAR(64) NOT NULL,
    `periodStart` DATETIME(3) NOT NULL,
    `periodEnd` DATETIME(3) NOT NULL,
    `grossSantim` BIGINT NOT NULL,
    `providerFeeSantim` BIGINT NOT NULL,
    `netSettledSantim` BIGINT NOT NULL,
    `status` ENUM('OPEN', 'PROCESSING', 'RECONCILED', 'DISCREPANCY') NOT NULL DEFAULT 'OPEN',
    `settledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Settlement_batchRef_key`(`batchRef`),
    INDEX `Settlement_providerId_periodStart_periodEnd_idx`(`providerId`, `periodStart`, `periodEnd`),
    INDEX `Settlement_merchantId_status_idx`(`merchantId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SettlementReconciliation` (
    `id` VARCHAR(32) NOT NULL,
    `settlementId` VARCHAR(32) NOT NULL,
    `paymentAttemptId` VARCHAR(32) NULL,
    `providerTxRef` VARCHAR(128) NOT NULL,
    `expectedAmountSantim` BIGINT NOT NULL,
    `reportedAmountSantim` BIGINT NOT NULL,
    `status` ENUM('MATCHED', 'MISSING_IN_PROVIDER', 'MISSING_IN_LEDGER', 'AMOUNT_MISMATCH', 'RESOLVED') NOT NULL,
    `notes` VARCHAR(255) NULL,
    `resolvedByUserId` VARCHAR(32) NULL,
    `resolvedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SettlementReconciliation_status_idx`(`status`),
    UNIQUE INDEX `SettlementReconciliation_settlementId_providerTxRef_key`(`settlementId`, `providerTxRef`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `actorUserId` VARCHAR(32) NULL,
    `actorRole` ENUM('SUPER_ADMIN', 'OWNER', 'CASHIER') NULL,
    `action` VARCHAR(80) NOT NULL,
    `entityType` VARCHAR(60) NOT NULL,
    `entityId` VARCHAR(64) NOT NULL,
    `metadata` JSON NULL,
    `ipAddress` VARCHAR(45) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_merchantId_createdAt_idx`(`merchantId`, `createdAt`),
    INDEX `AuditLog_actorUserId_createdAt_idx`(`actorUserId`, `createdAt`),
    INDEX `AuditLog_entityType_entityId_idx`(`entityType`, `entityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Notification` (
    `id` VARCHAR(32) NOT NULL,
    `merchantId` VARCHAR(32) NULL,
    `recipientPhone` VARCHAR(20) NOT NULL,
    `channel` ENUM('SMS') NOT NULL DEFAULT 'SMS',
    `templateKey` VARCHAR(64) NOT NULL,
    `payloadSanitized` JSON NULL,
    `status` ENUM('QUEUED', 'SENT', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `providerMessageId` VARCHAR(128) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `sentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Notification_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `Notification_merchantId_createdAt_idx`(`merchantId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RolePermission` ADD CONSTRAINT `RolePermission_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `Permission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Merchant` ADD CONSTRAINT `Merchant_industryId_fkey` FOREIGN KEY (`industryId`) REFERENCES `MerchantIndustry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Branch` ADD CONSTRAINT `Branch_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserBranchAssignment` ADD CONSTRAINT `UserBranchAssignment_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserBranchAssignment` ADD CONSTRAINT `UserBranchAssignment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserBranchAssignment` ADD CONSTRAINT `UserBranchAssignment_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserSession` ADD CONSTRAINT `UserSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OtpChallenge` ADD CONSTRAINT `OtpChallenge_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerReference` ADD CONSTRAINT `CustomerReference_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerReference` ADD CONSTRAINT `CustomerReference_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CatalogCategory` ADD CONSTRAINT `CatalogCategory_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CatalogItem` ADD CONSTRAINT `CatalogItem_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CatalogItem` ADD CONSTRAINT `CatalogItem_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `CatalogCategory`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BranchCatalogItem` ADD CONSTRAINT `BranchCatalogItem_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BranchCatalogItem` ADD CONSTRAINT `BranchCatalogItem_catalogItemId_fkey` FOREIGN KEY (`catalogItemId`) REFERENCES `CatalogItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionRule` ADD CONSTRAINT `CommissionRule_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionRule` ADD CONSTRAINT `CommissionRule_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionRule` ADD CONSTRAINT `CommissionRule_industryId_fkey` FOREIGN KEY (`industryId`) REFERENCES `MerchantIndustry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionRule` ADD CONSTRAINT `CommissionRule_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `PaymentProvider`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionSnapshot` ADD CONSTRAINT `CommissionSnapshot_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionSnapshot` ADD CONSTRAINT `CommissionSnapshot_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionSnapshot` ADD CONSTRAINT `CommissionSnapshot_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommissionSnapshot` ADD CONSTRAINT `CommissionSnapshot_commissionRuleId_fkey` FOREIGN KEY (`commissionRuleId`) REFERENCES `CommissionRule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_cashierUserId_fkey` FOREIGN KEY (`cashierUserId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_customerReferenceId_fkey` FOREIGN KEY (`customerReferenceId`) REFERENCES `CustomerReference`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_catalogItemId_fkey` FOREIGN KEY (`catalogItemId`) REFERENCES `CatalogItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAttempt` ADD CONSTRAINT `PaymentAttempt_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAttempt` ADD CONSTRAINT `PaymentAttempt_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAttempt` ADD CONSTRAINT `PaymentAttempt_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaymentAttempt` ADD CONSTRAINT `PaymentAttempt_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `PaymentProvider`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WebhookEvent` ADD CONSTRAINT `WebhookEvent_paymentAttemptId_fkey` FOREIGN KEY (`paymentAttemptId`) REFERENCES `PaymentAttempt`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WebhookEvent` ADD CONSTRAINT `WebhookEvent_withdrawalId_fkey` FOREIGN KEY (`withdrawalId`) REFERENCES `Withdrawal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Tip` ADD CONSTRAINT `Tip_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Tip` ADD CONSTRAINT `Tip_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Tip` ADD CONSTRAINT `Tip_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Tip` ADD CONSTRAINT `Tip_cashierUserId_fkey` FOREIGN KEY (`cashierUserId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerAccount` ADD CONSTRAINT `LedgerAccount_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerAccount` ADD CONSTRAINT `LedgerAccount_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerAccount` ADD CONSTRAINT `LedgerAccount_paymentProviderId_fkey` FOREIGN KEY (`paymentProviderId`) REFERENCES `PaymentProvider`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Wallet` ADD CONSTRAINT `Wallet_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Wallet` ADD CONSTRAINT `Wallet_ownerUserId_fkey` FOREIGN KEY (`ownerUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Wallet` ADD CONSTRAINT `Wallet_ledgerAccountId_fkey` FOREIGN KEY (`ledgerAccountId`) REFERENCES `LedgerAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerJournal` ADD CONSTRAINT `LedgerJournal_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerJournal` ADD CONSTRAINT `LedgerJournal_paymentAttemptId_fkey` FOREIGN KEY (`paymentAttemptId`) REFERENCES `PaymentAttempt`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerJournal` ADD CONSTRAINT `LedgerJournal_withdrawalId_fkey` FOREIGN KEY (`withdrawalId`) REFERENCES `Withdrawal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerJournal` ADD CONSTRAINT `LedgerJournal_refundId_fkey` FOREIGN KEY (`refundId`) REFERENCES `Refund`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerJournal` ADD CONSTRAINT `LedgerJournal_settlementId_fkey` FOREIGN KEY (`settlementId`) REFERENCES `Settlement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerEntry` ADD CONSTRAINT `LedgerEntry_journalId_fkey` FOREIGN KEY (`journalId`) REFERENCES `LedgerJournal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerEntry` ADD CONSTRAINT `LedgerEntry_ledgerAccountId_fkey` FOREIGN KEY (`ledgerAccountId`) REFERENCES `LedgerAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Withdrawal` ADD CONSTRAINT `Withdrawal_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Withdrawal` ADD CONSTRAINT `Withdrawal_walletId_fkey` FOREIGN KEY (`walletId`) REFERENCES `Wallet`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Withdrawal` ADD CONSTRAINT `Withdrawal_requestedByUserId_fkey` FOREIGN KEY (`requestedByUserId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `Branch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_paymentAttemptId_fkey` FOREIGN KEY (`paymentAttemptId`) REFERENCES `PaymentAttempt`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Refund` ADD CONSTRAINT `Refund_requestedByUserId_fkey` FOREIGN KEY (`requestedByUserId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Settlement` ADD CONSTRAINT `Settlement_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Settlement` ADD CONSTRAINT `Settlement_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `PaymentProvider`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SettlementReconciliation` ADD CONSTRAINT `SettlementReconciliation_settlementId_fkey` FOREIGN KEY (`settlementId`) REFERENCES `Settlement`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SettlementReconciliation` ADD CONSTRAINT `SettlementReconciliation_paymentAttemptId_fkey` FOREIGN KEY (`paymentAttemptId`) REFERENCES `PaymentAttempt`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
