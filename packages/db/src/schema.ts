import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  varchar,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------
export const planTier = pgEnum("plan_tier", ["free", "pro", "premium", "enterprise"]);
export const subStatus = pgEnum("sub_status", [
  "trialing",
  "active",
  "past_due",
  "grace",
  "cancelled",
  "expired",
]);
export const qrType = pgEnum("qr_type", ["static", "dynamic"]);
export const qrStatus = pgEnum("qr_status", ["draft", "active", "paused", "expired", "archived", "taken_down"]);
export const memberRole = pgEnum("member_role", [
  "owner",
  "admin",
  "editor",
  "analyst",
  "billing",
]);
export const userStatus = pgEnum("user_status", ["active", "suspended", "deleted"]);
export const oauthProvider = pgEnum("oauth_provider", ["google", "oidc", "saml"]);
export const gatewayName = pgEnum("gateway_name", ["vnpay", "momo", "zalopay", "sepay", "paddle"]);
export const currencyCode = pgEnum("currency_code", ["VND", "USD"]);
export const paySessionStatus = pgEnum("pay_session_status", ["pending", "paid", "expired"]);
export const payStatus = pgEnum("pay_status", ["pending", "success", "failed", "refunded"]);
export const couponDiscountType = pgEnum("coupon_discount_type", ["fixed", "percent"]);
export const campaignStatus = pgEnum("campaign_status", ["draft", "active", "ended"]);

// ---------- Identity ----------
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  name: text("name"),
  avatarUrl: text("avatar_url"),
  phone: text("phone"),
  company: text("company"),
  country: text("country"),
  timezone: text("timezone"),
  locale: text("locale"),
  status: userStatus("status").notNull().default("active"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  proTrialStartedAt: timestamp("pro_trial_started_at", { withTimezone: true }),
  proTrialEndsAt: timestamp("pro_trial_ends_at", { withTimezone: true }),
  proTrialConvertedAt: timestamp("pro_trial_converted_at", { withTimezone: true }),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const proTrialEvents = pgTable("pro_trial_events", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
}, (t) => [uniqueIndex("pro_trial_event_uq").on(t.userId, t.kind)]);

// ---------- Auth (8A) ----------
export const userSessions = pgTable(
  "user_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // sha256 hash của session token — KHÔNG lưu token thô
    tokenHash: text("token_hash").notNull().unique(),
    scope: text("scope").notNull().default("app"),
    secondFactorVerifiedAt: timestamp("second_factor_verified_at", { withTimezone: true }),
    // sliding 30d — renew khi dùng
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: oauthProvider("provider").notNull(),
    providerUserId: text("provider_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("oauth_provider_uq").on(t.provider, t.providerUserId)],
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(), // sha256, 1 lần dùng
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_verify_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pw_reset_user_idx").on(t.userId)],
);

export const magicLinkTokens = pgTable(
  "magic_link_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("magic_link_user_idx").on(t.userId)],
);

export const twoFactorSecrets = pgTable("two_factor_secrets", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  secret: text("secret").notNull(), // TOTP secret
  // backup codes hashed (sha256), mỗi code 1 lần dùng
  backupCodes: jsonb("backup_codes").$type<string[]>().notNull().default([]),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginHistory = pgTable(
  "login_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    success: boolean("success").notNull(),
    method: text("method").notNull(), // 'password' | 'magic_link' | 'oauth_google'
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_history_user_idx").on(t.userId, t.createdAt)],
);

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
  // Phase 3: Custom Domain + White-label
  customDomain: text("custom_domain").unique(),
  domainVerifiedAt: timestamp("domain_verified_at", { withTimezone: true }),
  domainVerificationToken: text("domain_verification_token"),
  brandColor: text("brand_color").default("#2563eb"),
  brandColors: jsonb("brand_colors").$type<string[]>().notNull().default([]),
  whiteLabelEnabled: boolean("white_label_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull().default("editor"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ws_member_uq").on(t.workspaceId, t.userId)],
);

// Lời mời thành viên — token hash sha256, one-time, TTL. email có thể chưa có account.
export const workspaceInvites = pgTable(
  "workspace_invites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: memberRole("role").notNull().default("editor"),
    tokenHash: text("token_hash").notNull().unique(),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ws_invite_ws_idx").on(t.workspaceId)],
);

// Audit log — ghi mutation role/membership/billing/qr. metadata KHÔNG chứa secret.
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .references(() => workspaces.id, { onDelete: "set null" }),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => users.id),
    action: text("action").notNull(), // vd 'member:invite', 'member:role', 'workspace:rename'
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_ws_time_idx").on(t.workspaceId, t.createdAt)],
);

// ---------- Billing ----------
export const plans = pgTable("plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  tier: planTier("tier").notNull().unique(),
  // tiền: integer minor unit (đồng VND), KHÔNG float
  priceMonthly: integer("price_monthly").notNull().default(0),
  priceYearly: integer("price_yearly").notNull().default(0),
  dynamicQrLimit: integer("dynamic_qr_limit").notNull(),
  scanQuotaMonthly: bigint("scan_quota_monthly", { mode: "number" }).notNull(),
  teamSeats: integer("team_seats").notNull().default(1),
  features: jsonb("features").$type<Record<string, boolean>>().notNull().default({}),
});

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  planTier: planTier("plan_tier").notNull().default("free"),
  billingCycle: text("billing_cycle").notNull().default("monthly"),
  currency: currencyCode("currency").notNull().default("VND"),
  paymentProvider: gatewayName("payment_provider"),
  providerCustomerId: text("provider_customer_id"),
  providerSubscriptionId: text("provider_subscription_id"),
  providerPriceId: text("provider_price_id"),
  providerUpdatedAt: timestamp("provider_updated_at", { withTimezone: true }),
  status: subStatus("status").notNull().default("active"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  graceEndsAt: timestamp("grace_ends_at", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  pendingTier: planTier("pending_tier"),
  pendingCycle: text("pending_cycle"),
  credit: integer("credit").notNull().default(0), // proration credit pending
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("subscriptions_provider_subscription_uq").on(t.providerSubscriptionId).where(sql`${t.providerSubscriptionId} IS NOT NULL`),
]);

// Idempotency for the daily SePay renewal reminder job.
export const billingReminderLogs = pgTable(
  "billing_reminder_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    kind: text("kind").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("billing_reminder_idem_uq").on(t.subscriptionId, t.periodEnd, t.kind)],
);

export const paymentSessions = pgTable("payment_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  gateway: gatewayName("gateway").notNull(),
  planTier: planTier("plan_tier").notNull(),
  billingCycle: text("billing_cycle").notNull(), // 'monthly' | 'yearly'
  currency: currencyCode("currency").notNull().default("VND"),
  amount: integer("amount").notNull(), // integer minor unit
  status: paySessionStatus("status").notNull().default("pending"),
  payContent: text("pay_content").notNull(), // nội dung CK
  qrPayload: text("qr_payload"), // payload mã QR thanh toán
  couponId: uuid("coupon_id"),
  discountAmount: integer("discount_amount").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), // now + 10'
  subscriptionId: uuid("subscription_id").references(() => subscriptions.id),
  gatewayOrderId: text("gateway_order_id"),
  billingCountry: text("billing_country"),
  residencyConfirmedAt: timestamp("residency_confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("payment_sessions_pending_workspace_uq")
    .on(t.workspaceId)
    .where(sql`${t.status} = 'pending'`),
]);

export const coupons = pgTable("coupons", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  discountType: couponDiscountType("discount_type").notNull(),
  discountValue: integer("discount_value").notNull(), // VND for "fixed"; 0-100 for "percent"
  maxUses: integer("max_uses"), // null = unlimited
  usedCount: integer("used_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const couponUses = pgTable(
  "coupon_uses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    discountAmount: integer("discount_amount").notNull(),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("coupon_uses_payment_uq").on(t.paymentId),
    index("coupon_uses_coupon_idx").on(t.couponId),
  ],
);

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id").references(() => paymentSessions.id),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id),
  gateway: gatewayName("gateway").notNull(),
  currency: currencyCode("currency").notNull().default("VND"),
  amount: integer("amount").notNull(),
  planTier: planTier("plan_tier"),
  billingCycle: text("billing_cycle"),
  status: payStatus("status").notNull().default("pending"),
  gatewayTxnId: text("gateway_txn_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // A session can only grant one successful payment, even if a provider
  // retries with a different event id.
  uniqueIndex("payments_session_success_uq").on(t.sessionId).where(sql`${t.sessionId} IS NOT NULL AND ${t.status} = 'success'`),
  uniqueIndex("payments_gateway_txn_uq").on(t.gateway, t.gatewayTxnId).where(sql`${t.gatewayTxnId} IS NOT NULL AND ${t.gatewayTxnId} <> ''`),
]);

// idempotency: unique (gateway, event_id) — insert-first
export const webhookLogs = pgTable(
  "webhook_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gateway: gatewayName("gateway").notNull(),
    eventId: text("event_id").notNull(),
    payload: jsonb("payload").notNull(),
    eventType: text("event_type"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("webhook_idem_uq").on(t.gateway, t.eventId)],
);

export const usageCounters = pgTable(
  "usage_counters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    period: text("period").notNull(), // 'YYYY-MM'
    dynamicQrCount: integer("dynamic_qr_count").notNull().default(0),
    scanCount: bigint("scan_count", { mode: "number" }).notNull().default(0),
  },
  (t) => [uniqueIndex("usage_ws_period_uq").on(t.workspaceId, t.period)],
);

export interface InvoiceTaxInfo {
  companyName?: string;
  taxCode?: string; // MST
  address?: string;
  email?: string;
}

export const invoices = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  paymentId: uuid("payment_id")
    .notNull()
    .references(() => payments.id),
  number: text("number").notNull().unique(),
  amount: integer("amount").notNull(), // integer minor unit
  currency: currencyCode("currency").notNull().default("VND"),
  taxInfo: jsonb("tax_info").$type<InvoiceTaxInfo>().notNull().default({}),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Campaigns (8H) ----------
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: campaignStatus("status").notNull().default("draft"),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    objective: text("objective"),
    channels: text("channels").array(),
    kpiMetric: text("kpi_metric"),
    kpiTarget: integer("kpi_target"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("campaign_ws_idx").on(t.workspaceId)],
);

export const campaignOwners = pgTable(
  "campaign_owners",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isLead: boolean("is_lead").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("campaign_owner_uq").on(t.campaignId, t.userId),
    index("campaign_owner_campaign_idx").on(t.campaignId),
  ],
);

// ---------- Folders (Phase 2) ----------
export const folders = pgTable(
  "folders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    parentId: uuid("parent_id"), // FK handled in migration SQL (self-ref)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("folder_ws_idx").on(t.workspaceId)],
);

// ---------- QR core ----------
export const qrCodes = pgTable(
  "qr_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    type: qrType("type").notNull(),
    status: qrStatus("status").notNull().default("draft"),
    name: text("name").notNull(),
    description: text("description"),
    // contentType: url/text/phone/sms/email/wifi/vcard (MVP)
    contentType: text("content_type"),
    content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}),
    slug: text("slug").unique(), // short link cho dynamic QR
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    design: jsonb("design").$type<Record<string, unknown>>().notNull().default({}),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    scanLimit: integer("scan_limit"),
    passwordHash: text("password_hash"), // PBKDF2-SHA-256 v1; legacy hashes upgrade after successful verification
    passwordSalt: text("password_salt"),
    fallbackUrl: text("fallback_url"),
    campaignId: uuid("campaign_id").references(() => campaigns.id),
    folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("qr_ws_idx").on(t.workspaceId),
    index("qr_folder_idx").on(t.folderId),
  ],
);

// ---------- Barcodes ----------
// Mã tĩnh: không slug, không lượt quét, không tính vào hạn mức QR.
export const barcodes = pgTable(
  "barcodes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    format: text("format").notNull(),
    value: text("value").notNull(),
    addon: text("addon"), // mã phụ EAN 2/5 số hoặc mã giá ISBN
    design: jsonb("design").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("barcode_ws_created_idx").on(t.workspaceId, t.createdAt)],
);

// dynamic QR đổi destination — bản ghi current + history
export const qrDestinations = pgTable(
  "qr_destinations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    qrId: uuid("qr_id")
      .notNull()
      .references(() => qrCodes.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    isCurrent: boolean("is_current").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Mọi read đều là (qr_id, is_current=true) — redirect warm, cache put, search.
    // Unique vì đúng 1 destination current / QR (updateDestination hạ cờ cũ rồi mới insert).
    uniqueIndex("qr_dest_current_idx").on(t.qrId).where(sql`is_current`),
    // Row history (is_current=false) nằm ngoài index trên → cascade delete cần index này.
    index("qr_dest_qr_idx").on(t.qrId),
  ],
);

export const qrScanEvents = pgTable(
  "qr_scan_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: text("message_id"),
    qrId: uuid("qr_id")
      .notNull()
      .references(() => qrCodes.id, { onDelete: "cascade" }),
    visitorHash: text("visitor_hash"), // hash(IP+UA+salt theo ngày), KHÔNG IP thô
    isBot: boolean("is_bot").notNull().default(false),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    language: text("language"),
    device: text("device"),
    os: text("os"),
    browser: text("browser"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    utmTerm: text("utm_term"),
    utmContent: text("utm_content"),
    scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("scan_message_uq").on(t.messageId),
    index("scan_qr_time_idx").on(t.qrId, t.scannedAt),
    // Analytics/dashboard/redirect luôn lọc is_bot = false; index đầy đủ ở trên phải
    // vào heap để check cờ đó. Partial index bỏ luôn row bot khỏi index.
    index("scan_qr_time_human_idx").on(t.qrId, t.scannedAt).where(sql`is_bot = false`),
  ],
);

// ---------- Files (Phase 2, 8L) ----------
export const files = pgTable(
  "files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    qrId: uuid("qr_id").references(() => qrCodes.id, { onDelete: "set null" }),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull(),
    viewCount: integer("view_count").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    passwordHash: text("password_hash"),
    passwordSalt: text("password_salt"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("file_ws_idx").on(t.workspaceId)],
);

// ---------- Bulk Jobs (Phase 2) ----------
export const bulkJobs = pgTable(
  "bulk_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    status: text("status").notNull().default("pending"),
    total: integer("total").notNull().default(0),
    processed: integer("processed").notNull().default(0),
    failed: integer("failed").notNull().default(0),
    error: text("error"),
    params: jsonb("params").$type<{ qrIds: string[]; tags?: string[] }>().default({ qrIds: [] }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("bulk_job_ws_idx").on(t.workspaceId)],
);

// ---------- API Keys (Phase 3) ----------
export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("apikey_ws_idx").on(t.workspaceId)],
);

// ---------- Redirect Rules (Phase 3, Geo/Device targeting) ----------
export interface RuleCondition {
  countries?: string[];
  devices?: ("mobile" | "desktop")[];
  os?: string[];
  browsers?: string[];
  languages?: string[];
  time?: { start: string; end: string; timeZone: string };
}

export const qrRedirectRules = pgTable(
  "qr_redirect_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    qrId: uuid("qr_id")
      .notNull()
      .references(() => qrCodes.id, { onDelete: "cascade" }),
    priority: integer("priority").notNull().default(0),
    conditions: jsonb("conditions").$type<RuleCondition>().notNull().default({}),
    destination: text("destination").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("redirect_rule_qr_idx").on(t.qrId)],
);

// ---------- Webhooks (Phase 3, outgoing) ----------
export const webhookStatus = pgEnum("webhook_status", ["active", "paused"]);

export const webhookEndpoints = pgTable(
  "webhook_endpoints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url").notNull(),
    secret: text("secret").notNull(), // HMAC signing secret
    events: text("events").array().notNull().default([]), // e.g. {"scan.created","qr.created"}
    status: webhookStatus("status").notNull().default("active"),
    lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("webhook_endpoint_ws_idx").on(t.workspaceId)],
);

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    endpointId: uuid("endpoint_id")
      .notNull()
      .references(() => webhookEndpoints.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    status: text("status").notNull().default("pending"), // pending, success, failed
    requestBody: jsonb("request_body").notNull(),
    responseStatus: integer("response_status"),
    responseBody: text("response_body"),
    retryCount: integer("retry_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("webhook_delivery_endpoint_idx").on(t.endpointId)],
);

// ---------- SSO Providers (Phase 4, Enterprise) ----------
export const ssoProviders = pgTable(
  "sso_providers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    providerType: text("provider_type").notNull(), // "oidc" | "saml"
    label: text("label").notNull(),
    issuer: text("issuer").notNull(),
    clientId: text("client_id").notNull(),
    clientSecret: text("client_secret").notNull(),
    scopes: text("scopes").notNull().default("openid email profile"),
    domains: text("domains").array(),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sso_provider_ws_idx").on(t.workspaceId)],
);

// ---------- Service Incidents (Phase 4, SLA) ----------
export const serviceIncidents = pgTable("service_incidents", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: text("type").notNull(), // "outage" | "degradation" | "maintenance"
  severity: text("severity").notNull(), // "critical" | "major" | "minor"
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("investigating"), // investigating | identified | monitoring | resolved
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- QR Moderation (Phase 4, Enterprise) ----------
export const qrFlags = pgTable(
  "qr_flags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    qrId: uuid("qr_id")
      .notNull()
      .references(() => qrCodes.id, { onDelete: "cascade" }),
    flaggedBy: uuid("flagged_by")
      .notNull()
      .references(() => users.id),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("pending"), // pending | reviewed | dismissed | taken_down
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("qr_flag_qr_idx").on(t.qrId), index("qr_flag_status_idx").on(t.status)],
);

// ---------- Integration Connections (Phase 4, Enterprise) ----------
export const integrationConnections = pgTable(
  "integration_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(), // "gsheets" | "slack" | "discord" | "zapier"
    label: text("label").notNull(),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("active"),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("integration_ws_idx").on(t.workspaceId)],
);

// ---------- A/B Testing (Phase 3) ----------
export const abTests = pgTable(
  "ab_tests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status").notNull().default("draft"), // draft | active | ended
    winningMetric: text("winning_metric"), // clicks | scans
    winnerVariantId: uuid("winner_variant_id"),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ab_test_campaign_idx").on(t.campaignId)],
);

export const abTestVariants = pgTable(
  "ab_test_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    abTestId: uuid("ab_test_id")
      .notNull()
      .references(() => abTests.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    destination: text("destination").notNull(),
    weight: integer("weight").notNull().default(50), // 0-100, split %
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ab_test_variant_test_idx").on(t.abTestId)],
);

// QR artwork. Keep URLs and source/result images out of the usage ledger.
export const qrArtSettings = pgTable("qr_art_settings", {
  id: integer("id").primaryKey().default(1),
  defaultProvider: text("default_provider"),
  enterpriseLimit: integer("enterprise_limit").notNull().default(50),
});

export const qrArtProviders = pgTable("qr_art_providers", {
  id: text("id").primaryKey(),
  credential: text("credential").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  dailyLimit: integer("daily_limit").notNull().default(100),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
});

export const qrArtJobs = pgTable("qr_art_jobs", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  period: text("period").notNull(),
  status: text("status").$type<"pending" | "success" | "failed">().notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (t) => [
  index("qr_art_user_period_idx").on(t.userId, t.period),
  index("qr_art_provider_time_idx").on(t.provider, t.createdAt),
]);
