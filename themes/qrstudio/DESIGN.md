# QRStudio — Style Reference
> Lime-green productivity studio, zinc-grounded precision

**Theme:** light (dark mode supported)

QRStudio reads as a focused SaaS dashboard — crisp white canvas anchored by zinc-gray neutrals and punctuated by a vivid lime-green primary. The brand leans heavily on the Geist typeface family: sans for UI text and a tabular monospace variant for all numeric data, which gives metrics dashboards a Bloomberg-terminal precision. The lime primary (`oklch(0.768 0.211 130.85)`) fires at full chroma as the sole accent — it crowns every CTA, progress bar, active nav icon, and workspace avatar gradient — creating directional energy without competing colors. Surface layering is shallow: three steps from page background through card to sidebar, with no deep modals or elaborate elevation hierarchy. Components are compact and unadorned — 8px radii, 7px height buttons, icon+label pairs with 2.5 gap — built for density-first workflows where users spend hours at a time. The signature rhythm break is the workspace avatar: a diagonal `from-primary to-lime-400` gradient square that anchors identity in every sidebar session.

---

## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Canvas | `oklch(1 0 0)` ≈ `#ffffff` | `--background` | Primary page background |
| Foreground | `oklch(0.141 0.005 285.823)` ≈ `#0f0f14` | `--foreground` | Primary text, strong headings |
| Card | `oklch(1 0 0)` ≈ `#ffffff` | `--card` | Card background (same as canvas) |
| Card Foreground | `oklch(0.141 0.005 285.823)` | `--card-foreground` | Text within cards |
| Popover | `oklch(1 0 0)` | `--popover` | Dropdown / popover surface |
| Lime Primary | `oklch(0.768 0.211 130.85)` ≈ `#84cc16` | `--primary` | CTA buttons, active nav icons, progress bars, logo bg |
| Primary Foreground | `oklch(0.274 0.072 132.109)` ≈ `#2d4a0e` | `--primary-foreground` | Text on lime primary surface |
| Secondary | `oklch(0.967 0.001 286.375)` ≈ `#f4f4f5` | `--secondary` | Muted chip backgrounds, icon wrappers, quota bars |
| Secondary Foreground | `oklch(0.21 0.006 285.885)` ≈ `#141417` | `--secondary-foreground` | Text on secondary surface |
| Muted | `oklch(0.967 0.001 286.375)` ≈ `#f4f4f5` | `--muted` | Disabled/empty state backgrounds |
| Muted Foreground | `oklch(0.552 0.016 285.938)` ≈ `#71717a` | `--muted-foreground` | Labels, secondary text, captions |
| Accent | `oklch(0.967 0.001 286.375)` ≈ `#f4f4f5` | `--accent` | Sidebar nav hover/active state |
| Accent Foreground | `oklch(0.21 0.006 285.885)` | `--accent-foreground` | Text on accent surface |
| Destructive | `oklch(0.577 0.245 27.325)` ≈ `#ef4444` | `--destructive` | Error states, delete actions, paused/expired status |
| Success | `oklch(0.6 0.17 142)` ≈ `#22c55e` | `--success` | Active status badges, positive trends |
| Warning | `oklch(0.7 0.16 70)` ≈ `#f59e0b` | `--warning` | Warning alerts, attention indicators |
| Border | `oklch(0.92 0.004 286.32)` ≈ `#e4e4e7` | `--border` | All element borders, table dividers |
| Input | `oklch(0.92 0.004 286.32)` | `--input` | Input field borders |
| Ring | `oklch(0.768 0.211 130.85)` | `--ring` | Focus rings (matches primary) |
| Sidebar | `oklch(0.985 0 0)` ≈ `#fafafa` | `--sidebar` | Sidebar panel background |
| Sidebar Border | `oklch(0.92 0.004 286.32)` | `--sidebar-border` | Sidebar right border |

### Semantic Status Colors

| Status | Badge Classes | Meaning |
|--------|--------------|---------|
| active | `border-success/40 bg-success/10 text-success` | Live, running |
| paused | `border-destructive/40 bg-destructive/8 text-destructive` | Manually paused |
| expired | `border-destructive/40 bg-destructive/8 text-destructive` | Past expiry date |
| draft | `border-border bg-secondary text-secondary-foreground` | Not yet published |
| archived | `border-border bg-secondary text-muted-foreground` | Soft-deleted |

### Chart Palette

| Token | Value | Role |
|-------|-------|------|
| `--chart-1` | `oklch(0.768 0.211 130.85)` | Primary metric (lime) |
| `--chart-2` | `oklch(0.7 0.16 110)` | Secondary metric (yellow-green) |
| `--chart-3` | `oklch(0.6 0.17 142)` | Tertiary metric (mid-green) |
| `--chart-4` | `oklch(0.828 0.189 84.429)` | Quaternary metric (amber-green) |
| `--chart-5` | `oklch(0.645 0.246 16.439)` | Quinary metric (red-orange) |

---

## Tokens — Dark Mode Override

| Token | Light | Dark |
|-------|-------|------|
| `--background` | `#ffffff` | `oklch(0.141 0.005 285.823)` ≈ `#0f0f14` |
| `--card` | `#ffffff` | `oklch(0.18 0.006 285.885)` |
| `--secondary` | `oklch(0.967...)` | `oklch(0.252 0.006 285.885)` |
| `--border` | `oklch(0.92...)` | `oklch(1 0 0 / 9%)` |
| `--muted-foreground` | `#71717a` | `oklch(0.705 0.015 286.067)` |
| `--sidebar` | `oklch(0.985 0 0)` | `oklch(0.16 0.006 285.885)` |
| `--primary` | **unchanged** `oklch(0.768 0.211 130.85)` | same |

---

## Tokens — Typography

### Geist Sans — Clean geometric sans, UI-first · `--font-geist-sans`
- **Substitute:** Inter, DM Sans
- **Weights:** 400, 500, 600, 700
- **Sizes used:** 11px, 11.5px, 12px, 12.5px, 13px, 13.5px, 14px, 15px, 17px, 23px
- **Line height:** 1.0 (headings), 1.3–1.4 (body), tight for compact labels
- **Letter spacing:** `-0.025em` on headings (`tracking-tight`), near-zero on body
- **Role:** All UI text — page headings, nav labels, form labels, card content

### Geist Mono — Tabular monospace for data · `--font-geist-mono`
- **Substitute:** JetBrains Mono, Fira Code
- **Weights:** 400, 600
- **Sizes used:** 11px, 12px, 12.5px, 16px, 26px, 28px
- **Line height:** 1.0 (stat values), 1.4 (code)
- **Letter spacing:** 0 (uses `font-feature-settings: "tnum"` for tabular numerals)
- **Role:** All metric values, QR IDs, short links, timestamps, quota numbers. Applied via `.mono` class.

### Type Scale

| Role | Size | Weight | Class |
|------|------|--------|-------|
| Page heading | 23px | 600 | `text-[23px] font-semibold tracking-tight` |
| Section label | 17px | 600 | `text-[17px] font-semibold tracking-tight` |
| Card title | 14px/sm | 500 | `text-sm CardTitle` |
| Body | 13.5px | 400–500 | `text-[13.5px]` |
| Label / nav | 13px | 500 | `text-[13px] font-medium` |
| Small label | 12.5px | 400–500 | `text-[12.5px]` |
| Caption | 11.5px | 500 | `text-[11.5px] font-medium` |
| Micro | 11px | 500 | `text-[11px]` (section dividers) |
| Stat value | 28px | 600 | `mono text-[28px] font-semibold leading-none` |
| Stat value sm | 26px | 600 | `font-mono text-[26px] font-semibold leading-none` |
| Inline metric | 16px | 600 | `font-mono text-[16px] font-semibold` |

---

## Tokens — Spacing & Shapes

**Density:** compact (base 4px grid, dashboard-focused)

### Border Radius

| Name | Value | Token | Usage |
|------|-------|-------|-------|
| sm | 0.25rem (4px) | `--radius-sm` | Inline chips, tags, tiny badges |
| md | 0.45rem (7px) | `--radius-md` | Buttons (sm/xs sizes) |
| lg | 0.65rem (10px) | `--radius-lg` (= `--radius`) | Cards, inputs, icon wrappers |
| xl | 1rem (14px) | `--radius-xl` | Large panels, floating elements |

**Element-specific radius:**
| Element | Value |
|---------|-------|
| Cards | `rounded-lg` (10px) |
| Buttons default | `rounded-lg` (10px) |
| Buttons sm | `rounded-[min(var(--radius-md),12px)]` ≈ 10px |
| Inputs | `rounded-lg` (10px) |
| Icon wrappers (stat) | `rounded-lg` (10px) |
| Logo/avatar | `rounded-lg` (10px) |
| QR canvas | `rounded-[12px]` |
| Tag chips | `rounded-[5px]` |
| Tab active indicator | bottom-border only |
| Progress bars | `rounded-full` |
| Workspace avatar | `rounded-md` (8px) |

### Spacing Scale (observed)

| Name | Value | Usage |
|------|-------|-------|
| xs | 2px | Gap between icon + count |
| sm | 4px | `gap-1`, tight badge padding |
| base | 6px | `gap-1.5`, small padding |
| md | 8px | `gap-2`, chip px-2 |
| lg | 10px | `gap-2.5`, nav px-2.5 |
| xl | 14px | `gap-3.5`, card gap |
| 2xl | 16px | `p-4`, card inner padding sm |
| 3xl | 18px | `p-[18px]`, standard card padding |
| 4xl | 22px | `p-[22px]`, QR canvas card |
| page | 24px | `p-6`, page-level padding |
| section | 20px | `gap-5`, between sections |
| content | 16px | `gap-4`, between cards |

### Layout

- **Section gap:** `gap-5` (20px)
- **Card padding:** `p-[18px]` (18px) standard, `p-6` (24px) wide pages
- **Card gap:** `gap-4` (16px)
- **Page max-width:** `max-w-[1400px]` (dashboard), `max-w-[1100px]` (QR detail), `max-w-275` (QR list)
- **Sidebar width:** fixed `p-3` (12px padding), ~240px natural
- **Sidebar top fixed:** `sticky top-0 h-screen`

### Shadows

| Name | Value | Usage |
|------|-------|-------|
| QR logo badge | `shadow-md` | Logo icon on QR canvas |
| Focus ring | `ring-3 ring-ring/50` | Focus-visible on all interactive |
| Destination dirty | `shadow-[0_0_0_3px_color-mix(in_oklch,var(--color-ring)_20%,transparent)]` | Input ring when dirty |

---

## Components

### Primary Button
**Role:** Main CTA — create QR, save changes, upgrade plan

- background: `var(--primary)` (lime oklch(0.768 0.211 130.85))
- color: `var(--primary-foreground)` (dark green)
- border-radius: `rounded-lg` (10px)
- height: `h-8` (32px default), `h-7` (28px sm)
- padding: `px-2.5` (10px)
- font: `text-sm font-medium` (14px/500)
- gap: `gap-1.5` (6px) with icon
- hover: `bg-primary/80` (lime at 80% opacity)
- active: `translate-y-px`
- focus: `border-ring ring-3 ring-ring/50`
- disabled: `pointer-events-none opacity-50`

### Outline Button
**Role:** Secondary action — download report, filter, date picker, cancel

- background: `var(--background)` transparent
- border: `1px solid var(--border)`
- border-radius: `rounded-lg`
- height: `h-8`/`h-7` (sm)
- font: `text-sm font-medium`
- hover: `bg-muted text-foreground`
- dark: `border-input bg-input/30 hover:bg-input/50`

### Destructive Button
**Role:** Delete / irreversible action

- background: `bg-destructive/10`
- color: `text-destructive`
- border-radius: `rounded-lg`
- hover: `bg-destructive/20`
- focus: `border-destructive/40 ring-destructive/20`

### Ghost Button
**Role:** Inline tertiary action, cancel in forms

- background: transparent
- hover: `bg-muted text-foreground`
- used for: "Hủy" cancel actions in edit flows

### Stat Card
**Role:** KPI metric display — total QR, scan count, today's scans

```tsx
<Card>
  <CardContent className="flex flex-col gap-2 p-[18px]">
    <div className="flex items-center justify-between">
      <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
      <span className="grid size-8 place-items-center rounded-lg bg-secondary text-muted-foreground">
        <Icon className="size-4" />
      </span>
    </div>
    <div className="mono text-[28px] font-semibold leading-none tracking-tight">{value}</div>
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{children}</div>
  </CardContent>
</Card>
```

- Icon wrapper: `size-8 rounded-lg bg-secondary` (32×32px, 10px radius)
- Value: Geist Mono 28px/600
- Sub: 12px muted-foreground, flex row with trend badge

### Trend Badge
**Role:** Inline ±% change indicator inside stat cards

- Up: `bg-success/15 text-success` with `TrendingUp` icon
- Down: `bg-destructive/12 text-destructive` with `TrendingDown` icon
- radius: `rounded-md` (8px)
- padding: `px-1.5 py-px`
- font: `text-xs font-semibold`

### Status Badge
**Role:** QR code status pill in tables and page headers

```tsx
<Badge variant="outline" className={cn("font-medium", STATUS_CLS[status])}>
  {STATUS_LABEL[status]}
</Badge>
```

Five states: active (green), paused/expired (red), draft/archived (neutral gray)

### Nav Sidebar Link
**Role:** Primary navigation in left sidebar

- inactive: `text-muted-foreground hover:bg-accent hover:text-accent-foreground`
- active: `bg-accent font-semibold text-accent-foreground` + icon in `text-primary` (lime)
- radius: `rounded-md` (8px)
- padding: `px-2.5 py-1.5`
- font: `text-[13.5px] font-medium`
- icon size: `size-4` (16px)
- gap: `gap-2.5` (10px)

### Section Divider Label (Sidebar)
**Role:** Category headers within sidebar nav sections

- font: `text-[11px] font-medium tracking-wide text-muted-foreground`
- padding: `px-2.5 pb-1 pt-3`
- UPPERCASE not used — uses wide tracking instead

### Workspace Switcher
**Role:** Active workspace selector at top of sidebar

- Container: `rounded-lg border bg-card px-2.5 py-2`
- Avatar: `size-[26px] rounded-md bg-linear-to-br from-primary to-lime-400` (gradient!)
- Name: `text-[13px] font-medium`
- Sub: `text-[11px] text-muted-foreground`
- Chevron: `size-3.5 text-muted-foreground`

### Card / Panel
**Role:** Content container throughout the app

- background: `var(--card)` (#ffffff)
- border: `1px solid var(--border)`
- border-radius: `rounded-lg` (10px, from shadcn default)
- padding: `p-[18px]` standard, `p-[22px]` QR canvas, `p-4` compact
- shadow: none by default

### Input Field
**Role:** Text inputs, URL fields, search

- height: `h-9` (36px from shadcn base-ui)
- border: `1px solid var(--input)` = border color
- border-radius: `rounded-lg`
- background: `var(--background)`
- font: `text-sm` (14px)
- focus: `ring-3 ring-ring/50` (lime ring)
- dirty state (custom): `border-ring shadow-[0_0_0_3px_color-mix(in_oklch,var(--color-ring)_20%,transparent)]`

### Tab Bar
**Role:** Content section switcher (Phân tích / Chi tiết / Redirect rules / Scan log)

- Container: `border-b border-border px-[18px]`
- Tab item: `text-[13.5px] font-medium text-muted-foreground`
- Active tab: `border-b-2 border-primary font-semibold text-foreground` (bottom border indicator)
- Inactive: `border-b-2 border-transparent`
- Padding: `px-4 py-[9px]`
- Uses `-mb-px` trick to overlap card border

### Progress Bar (Quota)
**Role:** Shows usage as percentage of limit

- Track: `h-1.5 overflow-hidden rounded-full bg-secondary`
- Fill: `h-full rounded-full bg-primary` with inline `width: ${pct}%`
- Label pair: `text-[12.5px]` label + `mono text-muted-foreground` value

### Breadcrumb / Page Header
**Role:** Page title + context line

```tsx
<div className="mb-1 text-[12px] text-muted-foreground">
  <Link href="...">Mã QR</Link> / <span className="font-mono text-[11px]">#{id.toUpperCase()}</span>
</div>
<h1 className="text-[23px] font-semibold tracking-tight">{name}</h1>
```

- Context line: 12px muted-foreground, with mono ID
- Title: 23px/600/tracking-tight

### Download Button Row
**Role:** Download QR as PNG/SVG/PDF

- Grid: `grid grid-cols-3 gap-2`
- Each: `h-8 rounded-[var(--radius)] border border-border bg-card text-[12px] font-medium text-muted-foreground`
- Hover: `border-ring text-foreground`
- Disabled (PDF): `opacity-50 cursor-not-allowed`

### Copy / Short Link Button
**Role:** Copyable URL with feedback state

- Container: `h-9 rounded-[var(--radius)] border border-border bg-secondary px-3 font-mono text-[12.5px]`
- Hover: `border-ring`
- Copied state: shows `<Check />` in `text-success`

### Alert / Attention Item
**Role:** System alerts in "Cần chú ý" panel

- Icon wrapper: `size-[30px] rounded-lg`
  - danger: `bg-destructive/12 text-destructive`
  - warn: `bg-warning/15 text-warning`
  - primary: `bg-primary/18 text-primary`
- Title: `text-[13px] leading-snug`
- Sub: `text-[11.5px] text-muted-foreground`
- Separator: `border-b last:border-b-0`

### Table
**Role:** QR list, scan log, admin tables

- Header row: `text-muted-foreground text-sm font-medium`
- Body row: hover state from shadcn default
- Cell: `py-3` default height
- Numeric cells: `font-mono` class
- ID cells: `font-mono text-[11px] text-muted-foreground`
- Status in table: Badge component

### Plan Upgrade Card (Sidebar)
**Role:** Upsell block anchored at sidebar bottom

- Container: `rounded-lg border bg-card p-3.5`
- Header: `text-[11px] font-medium text-muted-foreground` + Sparkles icon
- Plan name: `text-[17px] font-semibold tracking-tight`
- Progress bar: inline quota bar
- CTA: full-width primary button `w-full`

---

## Surfaces

| Level | Name | Token | Value (light) | Purpose |
|-------|------|-------|---------------|---------|
| 0 | Canvas | `--background` | `#ffffff` | Page background |
| 0.5 | Sidebar | `--sidebar` | `oklch(0.985 0 0)` ≈ `#fafafa` | Sidebar panel (slightly off-white) |
| 1 | Card | `--card` | `#ffffff` | Cards (same as canvas) |
| 1.5 | Secondary | `--secondary` | `oklch(0.967...)` ≈ `#f4f4f5` | Icon backgrounds, chip fills, progress tracks |
| 2 | Auth bg | `bg-muted/30` | `#f4f4f5` at 30% | Auth page centered card background |

Depth is achieved through **borders** not shadows. Every surface-above-canvas element uses `border border-border` as its elevation signal.

---

## Do's and Don'ts

### Do
- Use `--primary` (lime) exclusively for the **single CTA** per screen — "Tạo QR", "Lưu thay đổi", "Nâng cấp". Never use lime as a decorative tint.
- Apply `.mono` class (`font-family: var(--font-geist-mono); font-feature-settings: "tnum"`) to **all numeric metrics** — scan counts, quota numbers, IDs, timestamps.
- Use `text-[23px] font-semibold tracking-tight` for every page `<h1>` to maintain consistent hierarchy across dashboard sections.
- Use `border border-border` as the sole elevation signal for cards — avoid `box-shadow` on cards; depth comes from borders, not shadows.
- Apply `size-8 rounded-lg bg-secondary` for all **icon wrappers** in stat card headers — consistent 32×32px neutral container for lucide icons.
- Use the 5-state status color system (`active/paused/expired/draft/archived`) consistently — never invent new status colors.
- Apply `gap-5` (20px) between page-level sections and `gap-4` (16px) between sibling cards — maintain the two-tier spacing hierarchy.
- Keep chart colors strictly within the `--chart-1` through `--chart-5` palette (lime-based green family) for visual coherence.

### Don't
- Don't use `text-primary` (lime) for **body text** or inline labels — lime has a high chroma that strains at paragraph density. Reserve for icons, badges, and borders.
- Don't mix `text-[13px]` and `text-sm` (14px) arbitrarily — `text-[13px]` is for nav/compact contexts; `text-sm` is for forms and readable content.
- Don't render numeric values in `font-sans` — always Geist Mono. A scan count in the wrong font breaks the tabular alignment visual rhythm.
- Don't create new surface levels beyond the defined 5 — no deep modals with multiple inner cards, no "card within a card" elevation.
- Don't use `shadow-lg` or hard `box-shadow` on cards — the zinc border-based elevation system is intentional; arbitrary shadows break the visual language.
- Don't use `rounded-full` on rectangular buttons — QRStudio uses `rounded-lg` (10px) for buttons, never pill shape.
- Don't create new semantic status colors — if a new QR state is needed, map it to the existing `active/paused/expired/draft/archived` palette.
- Don't put multi-line text inside Badge components — badges carry single-word or short-phrase status labels only.

---

## Imagery & Icons

QRStudio uses Lucide React exclusively for iconography — thin-stroke, 16px (`size-4`) default, 15px (`size-[15px]`) in compact contexts, 4px (`size-3.5`) for inline text-level chevrons. No illustrations or photography. The QR code canvas itself is the only "image" element — rendered via the `qrcode` library onto a `<canvas>` at 220×220px with a centered icon badge (46×46px, `rounded-[9px]`, `shadow-md`) and a small "SCAN ME" label. Charts are custom SVG with `stroke="var(--color-primary)"` and a gradient fill — no third-party chart libraries for the main metric charts (Recharts used only in admin TierBarChart).

---

## Layout

Pages use a **sidebar + content** shell: `sticky top-0 h-screen` left sidebar (~240px wide) with `border-r`, and a main content area with `p-6` padding. Content is left-aligned with explicit `max-w` constraints per page type (`max-w-[1400px]` for dashboard/admin, `max-w-[1100px]` for QR detail). Detail pages use a two-column grid: `300px` fixed left panel (QR canvas + metadata) with the right column fluid. Stats sections use 4-column grids that collapse to 2-column at 1080px breakpoint. Auth pages center a single card (`max-w-sm`) on a `bg-muted/30` full-screen background. No horizontal scroll — all grids are responsive.

---

## Agent Prompt Guide

**To create a new stat card:**
> "Create a stat card with label 'Total Workspaces', value '1.2K', icon LayoutGrid. Use Card + CardContent with `p-[18px]`. Icon wrapper: `size-8 rounded-lg bg-secondary text-muted-foreground`. Value: `mono text-[28px] font-semibold leading-none tracking-tight`. Sub text: `text-xs text-muted-foreground`. Background: `var(--card)`, border: `var(--border)`."

**To create a new page section header:**
> "Page header with context line `text-[13px] text-muted-foreground` and h1 `text-[23px] font-semibold tracking-tight`. Header row: `flex items-end gap-3.5`. Actions: outline buttons with Calendar and Download icons on the right via `ml-auto flex gap-2.5`."

**To create a status badge:**
> "Badge with `variant='outline'` and `font-medium`. For active status: `border-success/40 bg-success/10 text-success`. For paused/expired: `border-destructive/40 bg-destructive/8 text-destructive`. For draft/archived: `bg-secondary text-secondary-foreground border-transparent`."

---

## Similar Brands

- **Linear** — same density-first SaaS dashboard aesthetic, zinc neutrals + single accent
- **Vercel** — clean white canvas, monospace data emphasis, border-based elevation
- **Shadcn UI (default)** — direct base: this design extends shadcn/zinc with lime swap
- **Retool** — compact table-heavy dashboards with KPI cards
- **Bitly** — direct product competitor, similar short-link + analytics dashboard structure

---

## Quick Start

### CSS Custom Properties (globals.css excerpt)

```css
:root {
  --radius: 0.65rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.141 0.005 285.823);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.141 0.005 285.823);
  --primary: oklch(0.768 0.211 130.85);          /* lime-green */
  --primary-foreground: oklch(0.274 0.072 132.109);
  --secondary: oklch(0.967 0.001 286.375);        /* zinc-100 */
  --secondary-foreground: oklch(0.21 0.006 285.885);
  --muted: oklch(0.967 0.001 286.375);
  --muted-foreground: oklch(0.552 0.016 285.938); /* zinc-500 */
  --accent: oklch(0.967 0.001 286.375);
  --accent-foreground: oklch(0.21 0.006 285.885);
  --destructive: oklch(0.577 0.245 27.325);       /* red-500 */
  --success: oklch(0.6 0.17 142);                 /* green-500 */
  --warning: oklch(0.7 0.16 70);                  /* amber-500 */
  --border: oklch(0.92 0.004 286.32);             /* zinc-200 */
  --input: oklch(0.92 0.004 286.32);
  --ring: oklch(0.768 0.211 130.85);              /* matches primary */
  --sidebar: oklch(0.985 0 0);                    /* zinc-50 */
  --sidebar-border: oklch(0.92 0.004 286.32);
}
```

### Tailwind v4 @theme (in globals.css)

```css
@theme inline {
  --radius-sm: calc(var(--radius) - 4px);   /* 6.5px */
  --radius-md: calc(var(--radius) - 2px);   /* 8.5px */
  --radius-lg: var(--radius);               /* 10.4px */
  --radius-xl: calc(var(--radius) + 4px);   /* 14.4px */
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-muted-foreground: var(--muted-foreground);
  --color-destructive: var(--destructive);
  --color-success: var(--success);
  --color-warning: var(--warning);
  --color-border: var(--border);
  --color-ring: var(--ring);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}
```

### Mono Utility

```css
/* in globals.css @layer base */
.mono {
  font-family: var(--font-geist-mono), monospace;
  font-feature-settings: "tnum";
}
```
Apply `.mono` to **all** numeric metrics. Never use `font-mono` directly — always `.mono` to get tabular numeral feature.
