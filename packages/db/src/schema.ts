import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------
export const planTier = pgEnum("plan_tier", ["free", "pro", "business", "enterprise"]);
export const subStatus = pgEnum("sub_status", [
  "trialing",
  "active",
  "past_due",
  "grace",
  "cancelled",
  "expired",
]);
export const qrType = pgEnum("qr_type", ["static", "dynamic"]);
export const qrStatus = pgEnum("qr_status", ["draft", "active", "paused", "expired", "archived"]);
export const memberRole = pgEnum("member_role", [
  "owner",
  "admin",
  "editor",
  "analyst",
  "billing",
]);
export const gatewayName = pgEnum("gateway_name", ["vnpay", "momo", "zalopay"]);
export const paySessionStatus = pgEnum("pay_session_status", ["pending", "paid", "expired"]);
export const payStatus = pgEnum("pay_status", ["pending", "success", "failed", "refunded"]);

// ---------- Identity ----------
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  name: text("name"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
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
  status: subStatus("status").notNull().default("active"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  graceEndsAt: timestamp("grace_ends_at", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentSessions = pgTable("payment_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  gateway: gatewayName("gateway").notNull(),
  planTier: planTier("plan_tier").notNull(),
  billingCycle: text("billing_cycle").notNull(), // 'monthly' | 'yearly'
  amount: integer("amount").notNull(), // integer minor unit
  status: paySessionStatus("status").notNull().default("pending"),
  payContent: text("pay_content").notNull(), // nội dung CK
  qrPayload: text("qr_payload"), // payload mã QR thanh toán
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), // now + 10'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id").references(() => paymentSessions.id),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id),
  gateway: gatewayName("gateway").notNull(),
  amount: integer("amount").notNull(),
  status: payStatus("status").notNull().default("pending"),
  gatewayTxnId: text("gateway_txn_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// idempotency: unique (gateway, event_id) — insert-first
export const webhookLogs = pgTable(
  "webhook_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gateway: gatewayName("gateway").notNull(),
    eventId: text("event_id").notNull(),
    payload: jsonb("payload").notNull(),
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
  taxInfo: jsonb("tax_info").$type<InvoiceTaxInfo>().notNull().default({}),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
});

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
    slug: text("slug").unique(), // short link cho dynamic QR
    design: jsonb("design").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("qr_ws_idx").on(t.workspaceId)],
);

// dynamic QR đổi destination — bản ghi current + history
export const qrDestinations = pgTable("qr_destinations", {
  id: uuid("id").defaultRandom().primaryKey(),
  qrId: uuid("qr_id")
    .notNull()
    .references(() => qrCodes.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const qrScanEvents = pgTable(
  "qr_scan_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    qrId: uuid("qr_id")
      .notNull()
      .references(() => qrCodes.id, { onDelete: "cascade" }),
    visitorHash: text("visitor_hash"), // hash(IP+UA+salt theo ngày), KHÔNG IP thô
    isBot: boolean("is_bot").notNull().default(false),
    country: text("country"),
    device: text("device"),
    os: text("os"),
    browser: text("browser"),
    scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("scan_qr_time_idx").on(t.qrId, t.scannedAt)],
);
