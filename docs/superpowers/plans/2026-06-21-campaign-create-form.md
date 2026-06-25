# Campaign Create Form — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the "Tạo chiến dịch" (Create Campaign) page matching the QRStudio HTML design — a multi-section form with sticky summary sidebar, covering objectives, schedule, channels, KPI, QR attachment, and owners.

**Architecture:** New `/campaigns/new` route renders a server shell + client form component. Form POSTs to existing API (extended). DB gains 4 new columns + 1 new join table for campaign owners. Two-column layout: scrollable form left, sticky summary panel right.

**Tech Stack:** Next.js 15 App Router, React 19, Drizzle ORM (PostgreSQL), Tailwind CSS v4, Lucide icons, existing shadcn Button/Input/Badge/Card components.

## Global Constraints

- All UI copy is Vietnamese (tiếng Việt).
- Use `bun` for all package commands (no npm/yarn).
- Drizzle migrations use `bun run --cwd packages/db drizzle-kit generate` then apply with `drizzle-kit migrate`.
- Runtime: `"nodejs"` on all API routes.
- Auth guard: call `getCurrentUser()` + redirect if null.
- No new npm packages — use existing deps (Lucide already in project, Radix primitives available via shadcn).
- Follow existing pattern: server page → client component with `"use client"`.
- Tailwind v4 (no `tailwind.config.*` — CSS-based).

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `packages/db/src/schema.ts` | Modify | Add 4 cols to campaigns, add campaignOwners table |
| `packages/db/drizzle/0008_campaign_create_fields.sql` | Create | SQL migration |
| `packages/qr-core/src/campaign.ts` | Modify | Extend CreateCampaignInput + createCampaign |
| `apps/web/app/api/workspaces/[id]/campaigns/route.ts` | Modify | Accept new POST fields |
| `apps/web/app/(app)/workspaces/[id]/campaigns/new/page.tsx` | Create | Server shell, auth |
| `apps/web/app/(app)/workspaces/[id]/campaigns/new/create-campaign-form.tsx` | Create | Full form UI + summary sidebar |
| `apps/web/components/ui/switch.tsx` | Create | Toggle switch component |
| `apps/web/app/(app)/workspaces/[id]/campaigns/campaigns-client.tsx` | Modify | "Tạo chiến dịch" button → link to `/new` |

---

## Design Reference (from HTML prototype)

### Layout
```
┌─────────────────────────────────┬──────────────────┐
│  ← Chiến dịch / Tạo mới         │                  │
│                                  │   TÓM TẮT        │
│  [Section 1] Thông tin cơ bản   │  ─────────────── │
│  [Section 2] Mục tiêu           │  Tên chiến dịch  │
│  [Section 3] Thời gian chạy     │  Objective icon  │
│  [Section 4] Kênh phân phối     │  Thời gian       │
│  [Section 5] Chỉ tiêu (KPI)     │  Kênh            │
│  [Section 6] Gắn mã QR          │  Chỉ tiêu        │
│  [Section 7] Người phụ trách    │  Mã QR           │
│                                  │  Phụ trách       │
│  [Lưu nháp] [Tạo chiến dịch]   │                  │
└─────────────────────────────────┴──────────────────┘
```

### Section 2 — Objective Tiles (2×2 grid)
```
┌──────────────────────┐  ┌──────────────────────┐
│ 📣 Nhận diện         │  │ 👤 Thu thập lead      │
│ Tăng lượt quét &    │  │ Form, đăng ký thành  │
│ tiếp cận            │  │ viên                  │
│                   ✓ │  │                       │
└──────────────────────┘  └──────────────────────┘
┌──────────────────────┐  ┌──────────────────────┐
│ 💬 Phản hồi          │  │ 🛍 Bán hàng           │
│ Đánh giá, khảo sát  │  │ Khuyến mãi, đặt hàng │
│                       │  │                       │
└──────────────────────┘  └──────────────────────┘
```

### Section 4 — Channel Chips
```
[🖨 In ấn ✓]  [🏪 Tại quầy]  [📲 Mạng XH ✓]  [✉ Email]  [📦 Bao bì]  [📅 Sự kiện]
```

### Section 5 — KPI
```
Đo lường theo:  [📡 Lượt quét ✓]  [👤 Đăng ký]  [💬 Phản hồi]  [🛒 Đơn hàng]
Mục tiêu: [____1000____]  Đơn vị: [Lượt quét]
```

### Section 6 — Attached QRs
```
[link] Menu mùa hè  QR-1042  [×]
[%]    Voucher 20%  QR-1051  [×]
[+ Thêm QR vào chiến dịch ▾]  ← opens popover picker
```

### Section 7 — Owners
```
[An] An Nguyễn (chính)  [My] My Trần  [×]  [+ Thêm người ▾]
```

### Summary Sidebar
```
Campaign name (placeholder if empty)
[objective icon]  Objective name

Thời gian   DD/MM/YYYY → DD/MM/YYYY
            N ngày
Kênh        [chip][chip]
Chỉ tiêu    1000 Lượt quét
Mã QR       2 QR
Phụ trách   [Av][Av]
```

---

## Task 1: DB Schema — Add Campaign Fields

**Files:**
- Modify: `packages/db/src/schema.ts`
- Create: `packages/db/drizzle/0008_campaign_create_fields.sql`

**Interfaces:**
- Produces: `schema.campaigns` gains `objective`, `channels`, `kpiMetric`, `kpiTarget` columns; new `schema.campaignOwners` table

- [ ] **Step 1: Add new enum + columns to campaigns table in schema.ts**

  In `packages/db/src/schema.ts`, find the `campaigns` table definition and add after `endDate`:

  ```typescript
  objective: text("objective"),
  channels: text("channels").array(),
  kpiMetric: text("kpi_metric"),
  kpiTarget: integer("kpi_target"),
  ```

  Also add the `campaignOwners` table after the `campaigns` table definition:

  ```typescript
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
  ```

  Add `integer` to the import from `drizzle-orm/pg-core` (check existing imports first).

- [ ] **Step 2: Write SQL migration file**

  Create `packages/db/drizzle/0008_campaign_create_fields.sql`:

  ```sql
  ALTER TABLE "campaigns" ADD COLUMN "objective" text;--> statement-breakpoint
  ALTER TABLE "campaigns" ADD COLUMN "channels" text[];--> statement-breakpoint
  ALTER TABLE "campaigns" ADD COLUMN "kpi_metric" text;--> statement-breakpoint
  ALTER TABLE "campaigns" ADD COLUMN "kpi_target" integer;--> statement-breakpoint
  CREATE TABLE "campaign_owners" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "campaign_id" uuid NOT NULL,
    "user_id" uuid NOT NULL,
    "is_lead" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "campaign_owners_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE cascade ON UPDATE no action,
    CONSTRAINT "campaign_owners_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
  );--> statement-breakpoint
  CREATE UNIQUE INDEX "campaign_owner_uq" ON "campaign_owners" USING btree ("campaign_id","user_id");--> statement-breakpoint
  CREATE INDEX "campaign_owner_campaign_idx" ON "campaign_owners" USING btree ("campaign_id");
  ```

- [ ] **Step 3: Apply migration**

  ```bash
  cd /path/to/repo && bun run --cwd packages/db drizzle-kit migrate
  ```

  Expected: migration 0008 applied, no errors.

- [ ] **Step 4: Commit**

  ```bash
  git add packages/db/src/schema.ts packages/db/drizzle/0008_campaign_create_fields.sql
  git commit -m "feat(db): add objective, channels, kpi, owners to campaigns"
  ```

---

## Task 2: Update qr-core — Extend createCampaign

**Files:**
- Modify: `packages/qr-core/src/campaign.ts`

**Interfaces:**
- Consumes: `schema.campaignOwners` from Task 1
- Produces: `CreateCampaignInput` gains `objective`, `channels`, `kpiMetric`, `kpiTarget`, `ownerIds`; `createCampaign` inserts owners

- [ ] **Step 1: Extend CreateCampaignInput interface**

  In `packages/qr-core/src/campaign.ts`, update the interface:

  ```typescript
  export interface CreateCampaignInput {
    workspaceId: string;
    name: string;
    description?: string;
    startDate?: Date;
    endDate?: Date;
    objective?: string;
    channels?: string[];
    kpiMetric?: string;
    kpiTarget?: number;
    ownerIds?: Array<{ userId: string; isLead: boolean }>;
  }
  ```

- [ ] **Step 2: Update createCampaign to insert owner records**

  Replace the existing `createCampaign` function body:

  ```typescript
  export async function createCampaign(
    db: Db,
    input: CreateCampaignInput,
  ): Promise<typeof schema.campaigns.$inferSelect> {
    validateDates(input.startDate, input.endDate);
    const [created] = await db
      .insert(schema.campaigns)
      .values({
        workspaceId: input.workspaceId,
        name: input.name,
        description: input.description ?? null,
        status: "draft",
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        objective: input.objective ?? null,
        channels: input.channels ?? null,
        kpiMetric: input.kpiMetric ?? null,
        kpiTarget: input.kpiTarget ?? null,
      })
      .returning();

    if (input.ownerIds?.length) {
      await db.insert(schema.campaignOwners).values(
        input.ownerIds.map((o) => ({
          campaignId: created!.id,
          userId: o.userId,
          isLead: o.isLead,
        })),
      );
    }

    return created!;
  }
  ```

- [ ] **Step 3: Verify TypeScript compiles**

  ```bash
  bun run --cwd packages/qr-core tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 4: Commit**

  ```bash
  git add packages/qr-core/src/campaign.ts
  git commit -m "feat(qr-core): extend createCampaign with objective, channels, kpi, owners"
  ```

---

## Task 3: Update API Route — Accept New Fields

**Files:**
- Modify: `apps/web/app/api/workspaces/[id]/campaigns/route.ts`

**Interfaces:**
- Consumes: extended `CreateCampaignInput` from Task 2
- Produces: POST body accepts `objective`, `channels`, `kpiMetric`, `kpiTarget`, `ownerIds`; after creation optionally attaches QRs

- [ ] **Step 1: Extend CreateBody interface and POST handler**

  In `apps/web/app/api/workspaces/[id]/campaigns/route.ts`, update the `CreateBody` interface:

  ```typescript
  interface CreateBody {
    name: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    objective?: string;
    channels?: string[];
    kpiMetric?: string;
    kpiTarget?: number;
    ownerIds?: Array<{ userId: string; isLead: boolean }>;
    attachQrIds?: string[];
  }
  ```

  In the POST handler, extend the destructure and the `createCampaign` call:

  ```typescript
  const {
    name, description, startDate, endDate,
    objective, channels, kpiMetric, kpiTarget, ownerIds, attachQrIds,
  } = body;

  // ...existing validation...

  const campaign = await createCampaign(db, {
    workspaceId: id,
    name: name.trim(),
    description: description?.trim() || undefined,
    startDate: startDate ? new Date(startDate) : undefined,
    endDate: endDate ? new Date(endDate) : undefined,
    objective: objective || undefined,
    channels: channels?.length ? channels : undefined,
    kpiMetric: kpiMetric || undefined,
    kpiTarget: kpiTarget ? Number(kpiTarget) : undefined,
    ownerIds: ownerIds?.length ? ownerIds : undefined,
  });

  // Attach QR codes if provided
  if (attachQrIds?.length) {
    await attachQrToCampaign(db, campaign.id, id, attachQrIds);
  }

  return NextResponse.json({ campaign }, { status: 201 });
  ```

  Also add the import for `attachQrToCampaign`:
  ```typescript
  import { createCampaign, listCampaigns, attachQrToCampaign } from "@qr/qr-core";
  ```

- [ ] **Step 2: Verify TypeScript**

  ```bash
  bun run --cwd apps/web tsc --noEmit 2>&1 | head -20
  ```

  Expected: no errors related to this file.

- [ ] **Step 3: Commit**

  ```bash
  git add apps/web/app/api/workspaces/\[id\]/campaigns/route.ts
  git commit -m "feat(api): extend POST /campaigns to accept objective, channels, kpi, owners, qrs"
  ```

---

## Task 4: Switch Component

**Files:**
- Create: `apps/web/components/ui/switch.tsx`

**Interfaces:**
- Produces: `<Switch checked value onChange label description />` — used in schedule section

- [ ] **Step 1: Create switch component**

  ```typescript
  // apps/web/components/ui/switch.tsx
  "use client";

  interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label?: string;
    description?: string;
    id?: string;
  }

  export function Switch({ checked, onChange, label, description, id }: SwitchProps) {
    return (
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          id={id}
          onClick={() => onChange(!checked)}
          className={[
            "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            checked ? "bg-primary" : "bg-input",
          ].join(" ")}
        >
          <span
            className={[
              "pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform",
              checked ? "translate-x-4" : "translate-x-0",
            ].join(" ")}
          />
        </button>
        {(label || description) && (
          <div className="flex flex-col gap-0.5">
            {label && (
              <label htmlFor={id} className="text-sm font-medium cursor-pointer">
                {label}
              </label>
            )}
            {description && (
              <span className="text-xs text-muted-foreground">{description}</span>
            )}
          </div>
        )}
      </div>
    );
  }
  ```

- [ ] **Step 2: Commit**

  ```bash
  git add apps/web/components/ui/switch.tsx
  git commit -m "feat(ui): add Switch toggle component"
  ```

---

## Task 5: Create Campaign Page (Server Shell)

**Files:**
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/new/page.tsx`

**Interfaces:**
- Consumes: `getCurrentUser()`, workspace id from params
- Produces: renders `<CreateCampaignForm>` with workspaceId

- [ ] **Step 1: Create the page**

  ```typescript
  // apps/web/app/(app)/workspaces/[id]/campaigns/new/page.tsx
  import { getCurrentUser } from "@/lib/auth-guard.ts";
  import { redirect } from "next/navigation";
  import { CreateCampaignForm } from "./create-campaign-form";

  export const runtime = "nodejs";

  export default async function NewCampaignPage({
    params,
  }: {
    params: Promise<{ id: string }>;
  }) {
    const { id } = await params;
    const user = await getCurrentUser();
    if (!user) redirect("/login");

    return <CreateCampaignForm workspaceId={id} />;
  }
  ```

- [ ] **Step 2: Commit**

  ```bash
  git add "apps/web/app/(app)/workspaces/[id]/campaigns/new/page.tsx"
  git commit -m "feat(campaigns): add /campaigns/new server page"
  ```

---

## Task 6: Create Campaign Form Component

**Files:**
- Create: `apps/web/app/(app)/workspaces/[id]/campaigns/new/create-campaign-form.tsx`

**Interfaces:**
- Consumes: `workspaceId: string`; calls `GET /api/workspaces/{id}/qr` for QR picker, `GET /api/workspaces/{id}/members` for owner picker; POSTs to `/api/workspaces/{id}/campaigns`
- Produces: on success redirects to `/workspaces/{id}/campaigns`

**Full component — build section by section:**

- [ ] **Step 1: Write constants and types at the top of the file**

  ```typescript
  "use client";

  import { useState, useEffect } from "react";
  import { useRouter } from "next/navigation";
  import Link from "next/link";
  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";
  import { Badge } from "@/components/ui/badge";
  import { Switch } from "@/components/ui/switch";
  import {
    Megaphone, UserPlus, MessageSquareHeart, ShoppingBag,
    Check, Printer, Store, Share2, Mail, Package, CalendarDays,
    ScanLine, MessageSquare, ShoppingCart, X, Plus, ChevronLeft,
    QrCode, Link2, Wifi, Percent, Star, Instagram,
  } from "lucide-react";

  const OBJECTIVES = [
    {
      id: "awareness", icon: Megaphone,
      label: "Nhận diện",
      desc: "Tăng lượt quét & tiếp cận",
      defaultMetric: "scans",
    },
    {
      id: "leads", icon: UserPlus,
      label: "Thu thập lead",
      desc: "Form, đăng ký thành viên",
      defaultMetric: "signups",
    },
    {
      id: "feedback", icon: MessageSquareHeart,
      label: "Phản hồi",
      desc: "Đánh giá, khảo sát",
      defaultMetric: "responses",
    },
    {
      id: "sales", icon: ShoppingBag,
      label: "Bán hàng",
      desc: "Khuyến mãi, đặt hàng",
      defaultMetric: "orders",
    },
  ] as const;

  const CHANNELS = [
    { id: "print", icon: Printer, label: "In ấn" },
    { id: "pos", icon: Store, label: "Tại quầy" },
    { id: "social", icon: Share2, label: "Mạng XH" },
    { id: "email", icon: Mail, label: "Email" },
    { id: "pack", icon: Package, label: "Bao bì" },
    { id: "event", icon: CalendarDays, label: "Sự kiện" },
  ] as const;

  const METRICS = [
    { id: "scans", icon: ScanLine, label: "Lượt quét" },
    { id: "signups", icon: UserPlus, label: "Đăng ký" },
    { id: "responses", icon: MessageSquare, label: "Phản hồi" },
    { id: "orders", icon: ShoppingCart, label: "Đơn hàng" },
  ] as const;

  type ObjectiveId = typeof OBJECTIVES[number]["id"];
  type ChannelId = typeof CHANNELS[number]["id"];
  type MetricId = typeof METRICS[number]["id"];

  interface QrItem { id: string; name: string; type: string; }
  interface MemberItem { id: string; userId: string; name: string; }
  interface OwnerEntry { userId: string; name: string; isLead: boolean; }
  ```

- [ ] **Step 2: Write state initialisation and data loading**

  ```typescript
  export function CreateCampaignForm({ workspaceId }: { workspaceId: string }) {
    const router = useRouter();

    // Form state
    const [name, setName] = useState("");
    const [desc, setDesc] = useState("");
    const [objective, setObjective] = useState<ObjectiveId>("awareness");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [noLimit, setNoLimit] = useState(false);
    const [channels, setChannels] = useState<ChannelId[]>(["print", "social"]);
    const [metric, setMetric] = useState<MetricId>("scans");
    const [kpiTarget, setKpiTarget] = useState("1000");
    const [attachedQrIds, setAttachedQrIds] = useState<string[]>([]);
    const [owners, setOwners] = useState<OwnerEntry[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Picker data
    const [availableQrs, setAvailableQrs] = useState<QrItem[]>([]);
    const [availableMembers, setAvailableMembers] = useState<MemberItem[]>([]);
    const [qrPickerOpen, setQrPickerOpen] = useState(false);
    const [ownerPickerOpen, setOwnerPickerOpen] = useState(false);

    useEffect(() => {
      fetch(`/api/workspaces/${workspaceId}/qr?limit=100`)
        .then((r) => r.json())
        .then((d) => setAvailableQrs(d.items ?? []));
      fetch(`/api/workspaces/${workspaceId}/members`)
        .then((r) => r.json())
        .then((d) =>
          setAvailableMembers(
            (d.members ?? []).map((m: { id: string; userId: string; user?: { name?: string } }) => ({
              id: m.id,
              userId: m.userId,
              name: m.user?.name ?? m.userId,
            }))
          )
        );
    }, [workspaceId]);
  ```

- [ ] **Step 3: Write helper functions (toggleChannel, toggleObjective, submit)**

  ```typescript
    function toggleChannel(id: ChannelId) {
      setChannels((prev) =>
        prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
      );
    }

    function setObjectiveAndMetric(id: ObjectiveId) {
      setObjective(id);
      const obj = OBJECTIVES.find((o) => o.id === id);
      if (obj) setMetric(obj.defaultMetric as MetricId);
    }

    function addQr(qr: QrItem) {
      setAttachedQrIds((prev) => [...prev, qr.id]);
      setQrPickerOpen(false);
    }

    function removeQr(qrId: string) {
      setAttachedQrIds((prev) => prev.filter((id) => id !== qrId));
    }

    function addOwner(member: MemberItem) {
      setOwners((prev) => [
        ...prev,
        { userId: member.userId, name: member.name, isLead: prev.length === 0 },
      ]);
      setOwnerPickerOpen(false);
    }

    function removeOwner(userId: string) {
      setOwners((prev) => {
        const next = prev.filter((o) => o.userId !== userId);
        if (next.length > 0 && !next.find((o) => o.isLead)) next[0].isLead = true;
        return next;
      });
    }

    async function handleSubmit(asDraft: boolean) {
      if (!name.trim()) { setError("Vui lòng nhập tên chiến dịch."); return; }
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch(`/api/workspaces/${workspaceId}/campaigns`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            description: desc.trim() || undefined,
            startDate: startDate || undefined,
            endDate: noLimit ? undefined : (endDate || undefined),
            objective,
            channels: channels.length ? channels : undefined,
            kpiMetric: metric,
            kpiTarget: kpiTarget ? Number(kpiTarget) : undefined,
            ownerIds: owners.map((o) => ({ userId: o.userId, isLead: o.isLead })),
            attachQrIds: attachedQrIds.length ? attachedQrIds : undefined,
          }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d.error ?? "Tạo chiến dịch thất bại.");
        }
        router.push(`/workspaces/${workspaceId}/campaigns`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Lỗi không xác định.");
        setSubmitting(false);
      }
    }
  ```

- [ ] **Step 4: Write the JSX — layout shell + breadcrumb**

  The outer return starts with a 2-column layout:

  ```tsx
    return (
      <div className="flex flex-col gap-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <Link
            href={`/workspaces/${workspaceId}/campaigns`}
            className="hover:text-foreground transition-colors flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Chiến dịch
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium">Tạo mới</span>
        </div>

        <h1 className="text-[23px] font-semibold tracking-tight -mt-2">
          Tạo chiến dịch
        </h1>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex gap-6 items-start">
          {/* Main form — left column */}
          <div className="flex-1 min-w-0 flex flex-col gap-5">
            {/* ... sections below ... */}
          </div>

          {/* Summary sidebar — right column */}
          <div className="w-[280px] shrink-0 sticky top-6">
            {/* ... summary below ... */}
          </div>
        </div>
      </div>
    );
  ```

- [ ] **Step 5: Write Section 1 — Thông tin cơ bản**

  Inside the left column `flex flex-col gap-5` div, add:

  ```tsx
  {/* Section 1 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
      Thông tin cơ bản
    </h2>
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium">Tên chiến dịch</label>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="VD: Khuyến mãi Tết 2026"
        className="h-9"
      />
    </div>
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium">
        Mô tả <span className="text-muted-foreground font-normal">(tuỳ chọn)</span>
      </label>
      <textarea
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        placeholder="Mục đích, ghi chú nội bộ về chiến dịch…"
        rows={3}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  </div>
  ```

- [ ] **Step 6: Write Section 2 — Mục tiêu (objective tiles)**

  ```tsx
  {/* Section 2 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
      Mục tiêu chiến dịch
    </h2>
    <div className="grid grid-cols-2 gap-2.5">
      {OBJECTIVES.map((obj) => {
        const Icon = obj.icon;
        const selected = objective === obj.id;
        return (
          <button
            key={obj.id}
            type="button"
            onClick={() => setObjectiveAndMetric(obj.id)}
            className={[
              "relative flex items-start gap-3 rounded-lg border p-3.5 text-left transition-all",
              selected
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border hover:border-primary/40 hover:bg-accent",
            ].join(" ")}
          >
            <span className={[
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
              selected ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
            ].join(" ")}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">{obj.label}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{obj.desc}</div>
            </div>
            {selected && (
              <span className="absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="h-2.5 w-2.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  </div>
  ```

- [ ] **Step 7: Write Section 3 — Thời gian chạy (schedule)**

  ```tsx
  {/* Section 3 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
      Thời gian chạy
    </h2>
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Bắt đầu</label>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9"
        />
      </div>
      <div className={["flex flex-col gap-1.5 transition-opacity", noLimit ? "opacity-40" : ""].join(" ")}>
        <label className="text-sm font-medium">Kết thúc</label>
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          disabled={noLimit}
          className="h-9"
        />
      </div>
    </div>
    <Switch
      id="noLimit"
      checked={noLimit}
      onChange={setNoLimit}
      label="Không giới hạn thời gian"
      description="Chiến dịch chạy liên tục cho đến khi tắt thủ công"
    />
  </div>
  ```

- [ ] **Step 8: Write Section 4 — Kênh phân phối (channels)**

  ```tsx
  {/* Section 4 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <div className="flex items-baseline gap-2">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
        Kênh phân phối
      </h2>
      <span className="text-[11px] text-muted-foreground">(Chọn nhiều)</span>
    </div>
    <div className="flex flex-wrap gap-2">
      {CHANNELS.map((ch) => {
        const Icon = ch.icon;
        const on = channels.includes(ch.id);
        return (
          <button
            key={ch.id}
            type="button"
            onClick={() => toggleChannel(ch.id)}
            className={[
              "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-all",
              on
                ? "border-primary bg-primary/10 text-primary font-medium"
                : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            <Icon className="h-3.5 w-3.5" />
            {ch.label}
            {on && <Check className="h-3 w-3 ml-0.5" />}
          </button>
        );
      })}
    </div>
  </div>
  ```

- [ ] **Step 9: Write Section 5 — Chỉ tiêu KPI**

  ```tsx
  {/* Section 5 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
      Chỉ tiêu (KPI)
    </h2>
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium">Đo lường theo</label>
      <div className="flex flex-wrap gap-2">
        {METRICS.map((m) => {
          const Icon = m.icon;
          const on = metric === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetric(m.id)}
              className={[
                "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-all",
                on
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border hover:border-primary/40 text-muted-foreground",
              ].join(" ")}
            >
              <Icon className="h-3.5 w-3.5" />
              {m.label}
            </button>
          );
        })}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Mục tiêu</label>
        <Input
          type="number"
          value={kpiTarget}
          onChange={(e) => setKpiTarget(e.target.value)}
          min="0"
          className="h-9"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Đơn vị</label>
        <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
          {METRICS.find((m) => m.id === metric)?.label ?? metric}
        </div>
      </div>
    </div>
  </div>
  ```

- [ ] **Step 10: Write Section 6 — Gắn mã QR**

  ```tsx
  {/* Section 6 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <div className="flex items-center justify-between">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
        Gắn mã QR
      </h2>
      <span className="text-sm text-muted-foreground">{attachedQrIds.length} QR</span>
    </div>

    {attachedQrIds.length > 0 && (
      <div className="flex flex-col gap-2">
        {attachedQrIds.map((qrId) => {
          const qr = availableQrs.find((q) => q.id === qrId);
          if (!qr) return null;
          return (
            <div key={qrId} className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <QrCode className="h-3.5 w-3.5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{qr.name}</div>
                <div className="text-[11px] text-muted-foreground">{qrId.slice(0, 8)}…</div>
              </div>
              <button
                type="button"
                onClick={() => removeQr(qrId)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    )}

    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setQrPickerOpen((v) => !v)}
        className="gap-1.5"
      >
        <Plus className="h-3.5 w-3.5" />
        Thêm QR vào chiến dịch
      </Button>

      {qrPickerOpen && (
        <div className="absolute left-0 top-full mt-1 z-10 w-72 rounded-xl border bg-popover shadow-md p-2">
          <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            Chọn mã QR
          </div>
          {availableQrs.filter((q) => !attachedQrIds.includes(q.id)).length === 0 ? (
            <div className="px-3 py-4 text-center text-sm text-muted-foreground">Đã thêm hết</div>
          ) : (
            availableQrs
              .filter((q) => !attachedQrIds.includes(q.id))
              .map((qr) => (
                <button
                  key={qr.id}
                  type="button"
                  onClick={() => addQr(qr)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-accent transition-colors"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
                    <QrCode className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{qr.name}</div>
                    <div className="text-[11px] text-muted-foreground">{qr.type}</div>
                  </div>
                  <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              ))
          )}
        </div>
      )}
    </div>
  </div>
  ```

- [ ] **Step 11: Write Section 7 — Người phụ trách (owners)**

  ```tsx
  {/* Section 7 */}
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
      Người phụ trách
    </h2>

    {owners.length > 0 && (
      <div className="flex flex-wrap gap-2">
        {owners.map((owner) => (
          <span
            key={owner.userId}
            className={[
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm",
              owner.isLead ? "border-primary/40 bg-primary/5" : "border-border bg-muted/30",
            ].join(" ")}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
              {owner.name.charAt(0).toUpperCase()}
            </span>
            {owner.name}
            {owner.isLead && (
              <span className="text-[11px] font-semibold text-primary">(chính)</span>
            )}
            <button
              type="button"
              onClick={() => removeOwner(owner.userId)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
    )}

    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOwnerPickerOpen((v) => !v)}
        className="gap-1.5"
      >
        <UserPlus className="h-3.5 w-3.5" />
        Thêm người
      </Button>

      {ownerPickerOpen && (
        <div className="absolute left-0 top-full mt-1 z-10 w-64 rounded-xl border bg-popover shadow-md p-2">
          <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            Chọn thành viên
          </div>
          {availableMembers.filter((m) => !owners.find((o) => o.userId === m.userId)).length === 0 ? (
            <div className="px-3 py-4 text-center text-sm text-muted-foreground">Đã thêm hết</div>
          ) : (
            availableMembers
              .filter((m) => !owners.find((o) => o.userId === m.userId))
              .map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => addOwner(member)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-accent"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
                    {member.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{member.name}</div>
                    <div className="text-[11px] text-muted-foreground">Thành viên</div>
                  </div>
                  <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              ))
          )}
        </div>
      )}
    </div>
  </div>

  {/* Action buttons */}
  <div className="flex gap-3 pb-8">
    <Button
      type="button"
      variant="outline"
      onClick={() => handleSubmit(true)}
      disabled={submitting}
    >
      Lưu nháp
    </Button>
    <Button
      type="button"
      onClick={() => handleSubmit(false)}
      disabled={submitting}
      className="gap-1.5"
    >
      {submitting ? "Đang tạo…" : "Tạo chiến dịch"}
    </Button>
  </div>
  ```

- [ ] **Step 12: Write the Summary Sidebar**

  In the right column div:

  ```tsx
  <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
    <h3 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
      Tóm tắt
    </h3>

    {/* Campaign name + objective icon */}
    <div className="flex items-center gap-3">
      {(() => {
        const obj = OBJECTIVES.find((o) => o.id === objective);
        const Icon = obj?.icon ?? QrCode;
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4.5 w-4.5" />
          </span>
        );
      })()}
      <div>
        <div className={["text-sm font-medium", !name ? "text-muted-foreground" : ""].join(" ")}>
          {name || "Chiến dịch chưa đặt tên"}
        </div>
        <div className="text-[11px] text-muted-foreground">
          {OBJECTIVES.find((o) => o.id === objective)?.label ?? "Chưa chọn mục tiêu"}
        </div>
      </div>
    </div>

    <div className="h-px bg-border" />

    {/* Summary rows */}
    <div className="flex flex-col gap-2.5 text-[13px]">
      {/* Period */}
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground shrink-0">Thời gian</span>
        <span className="text-right">
          {startDate
            ? `${startDate.split("-").reverse().join("/")} ${noLimit ? "· Không giới hạn" : endDate ? `→ ${endDate.split("-").reverse().join("/")}` : ""}`
            : <span className="text-muted-foreground">Chưa chọn</span>}
        </span>
      </div>

      {/* Channels */}
      <div className="flex justify-between gap-2 items-start">
        <span className="text-muted-foreground shrink-0">Kênh</span>
        {channels.length > 0 ? (
          <div className="flex flex-wrap justify-end gap-1">
            {channels.map((ch) => (
              <span key={ch} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                {CHANNELS.find((c) => c.id === ch)?.label}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">Chưa chọn</span>
        )}
      </div>

      {/* KPI */}
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground shrink-0">Chỉ tiêu</span>
        <span>
          {kpiTarget || "—"} {METRICS.find((m) => m.id === metric)?.label}
        </span>
      </div>

      {/* QR */}
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground shrink-0">Mã QR</span>
        <span>{attachedQrIds.length} QR</span>
      </div>

      {/* Owners */}
      <div className="flex justify-between gap-2 items-center">
        <span className="text-muted-foreground shrink-0">Phụ trách</span>
        {owners.length > 0 ? (
          <div className="flex -space-x-1">
            {owners.map((o) => (
              <span
                key={o.userId}
                className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-primary/20 text-[10px] font-bold text-primary"
              >
                {o.name.charAt(0).toUpperCase()}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">Chưa chọn</span>
        )}
      </div>
    </div>
  </div>
  ```

- [ ] **Step 13: Close all JSX tags properly, verify file structure**

  The component must export `CreateCampaignForm`. Close all open braces after the summary sidebar:
  - Close the right column `</div>` (summary card)
  - Close the outer flex row `</div>`
  - Close the outer container `</div>`
  - Return `)` then close `}` of the function

- [ ] **Step 14: TypeScript check**

  ```bash
  bun run --cwd apps/web tsc --noEmit 2>&1 | head -30
  ```

  Expected: no errors.

- [ ] **Step 15: Commit**

  ```bash
  git add "apps/web/app/(app)/workspaces/[id]/campaigns/new/"
  git commit -m "feat(campaigns): add Create Campaign form with objective, schedule, channels, KPI, QR, owners"
  ```

---

## Task 7: Update Campaigns List — Link to New Form

**Files:**
- Modify: `apps/web/app/(app)/workspaces/[id]/campaigns/campaigns-client.tsx`

**Interfaces:**
- Produces: "Tạo chiến dịch" button links to `/workspaces/{id}/campaigns/new` instead of inline form

- [ ] **Step 1: Replace inline create form with a link button**

  In `campaigns-client.tsx`, find the button/form that submits campaign creation and replace with a navigation link:

  ```tsx
  import Link from "next/link";
  // ...
  <Link href={`/workspaces/${workspaceId}/campaigns/new`}>
    <Button>Tạo chiến dịch</Button>
  </Link>
  ```

  Remove the inline `submit` function and its state vars (`name`, `desc`, `start`, `end`, `submitting`) if they are only used by the create form — keep the list fetch logic.

- [ ] **Step 2: TypeScript check + lint**

  ```bash
  bun run --cwd apps/web tsc --noEmit 2>&1 | head -20
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add apps/web/app/\(app\)/workspaces/\[id\]/campaigns/campaigns-client.tsx
  git commit -m "feat(campaigns): link 'Tạo chiến dịch' button to /new page"
  ```

---

## Self-Review

**Spec coverage:**
- ✅ Thông tin cơ bản (name, description)
- ✅ Mục tiêu (4 objective tiles with icon + description + checkmark)
- ✅ Thời gian chạy (start/end dates + no-limit toggle)
- ✅ Kênh phân phối (multi-select channel chips)
- ✅ Chỉ tiêu KPI (metric selector + target number + unit display)
- ✅ Gắn mã QR (attach/remove with popover picker from real API data)
- ✅ Người phụ trách (owner chips with lead indicator + picker)
- ✅ Sticky summary sidebar (live preview of all fields)
- ✅ Save draft / Create campaign buttons
- ✅ DB migration for new fields
- ✅ API extended to accept new fields + attach QRs in single POST
- ✅ Campaigns list button links to new form

**Gaps / Notes:**
- `campaignOwners` table stores userId — requires workspaceMembers to have userId populated (confirmed in schema)
- Members API response shape (`d.members[].userId`, `d.members[].user.name`) assumed from schema; adjust if actual response differs
- QR picker shows all workspace QRs regardless of existing campaign assignment — this is intentional (same as prototype behavior)
- "Save draft" and "Create campaign" both POST to the same endpoint (status defaults to `draft` in DB); could add a `status` body field later to activate immediately
- Picker popover closes on item select; backdrop-click close not wired — can add `useEffect` with `document.addEventListener` if needed
