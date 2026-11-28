# Design System

## Design Tokens (MVP Baseline — Finalized 28 Nov 2026)

### Typography Hierarchy
- **Font family stack:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Mono font stack:** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
- **Scale:**
  - `text-2xl` (24px / 1.5rem, weight 700, leading 1.25) — Page title
  - `text-lg` (18px / 1.125rem, weight 600, leading 1.35) — Section heading
  - `text-base` (16px / 1rem, weight 400, leading 1.5) — Primary body
  - `text-sm` (14px / 0.875rem, weight 400–500, leading 1.45) — Secondary body, inputs, list items
  - `text-xs` (12px / 0.75rem, weight 500, leading 1.35) — Badges, timestamps, metadata

### Spacing Scale
- **Base unit:** `4px` (`0.25rem`)
- **Scale:** `4px (1)`, `8px (2)`, `12px (3)`, `16px (4)`, `24px (6)`, `32px (8)`, `48px (12)`
- **Container max width:** `1280px` (`max-w-7xl`) inside desktop shell; `375px` baseline minimum width on mobile.

### Color Tokens (WCAG AA Contrast)
- **Surfaces:** Canvas `#f8fafc` (`slate-50`), Card `#ffffff`, Muted `#f1f5f9` (`slate-100`), Border `#e2e8f0` (`slate-200`)
- **Text:** Primary `#0f172a` (`slate-900`), Secondary `#475569` (`slate-600`), Muted `#64748b` (`slate-500`)
- **Primary Action:** Indigo `#4f46e5` (`indigo-600`), Hover `#4338ca` (`indigo-700`), Soft `#eef2ff` (`indigo-50`)
- **Semantic:**
  - Success: `#15803d` (`green-700`) / `#f0fdf4` (`green-50`)
  - Warning / Approval: `#b45309` (`amber-700`) / `#fffbeb` (`amber-50`)
  - Danger / Destructive: `#b91c1c` (`red-700`) / `#fef2f2` (`red-50`)
  - Info: `#0369a1` (`sky-700`) / `#f0f9ff` (`sky-50`)

### Elevation & Radii
- **Radii:** `6px` (`rounded-md`) inputs/buttons, `12px` (`rounded-xl`) cards/dialogs, `9999px` (`rounded-full`) badges/pills.
- **Shadows:** `shadow-xs` subtle card elevation, `shadow-lg` modals/drawers.
- **Z-index layers:** Base `0`, Sticky header/nav `20`, Drawer/overlay `40`, Modal/dialog `50`, Toast `60`.

## Layout & Responsive Principles
- **Desktop (`>= 1024px`):** Persistent collapsible sidebar (`240px` expanded / `72px` compact rail) + top header + fluid multi-column content grid.
- **Tablet (`768px–1023px`):** Collapsible navigation drawer + 2-column content grid.
- **Mobile (`375px` baseline):** Compact header + stacked single-column cards + persistent bottom navigation bar (`min-h-[44px]` touch targets) + slide-over drawer for secondary modules.

## Component & State Requirements
- **Buttons:** Primary, secondary, ghost, destructive; disabled and loading states; `min-h-[44px]` on mobile touch targets.
- **Inputs & Forms:** Labeled inputs, inline validation errors, dirty/saving indicators.
- **Feedback & States:** Every screen implements `loading`, `empty`, `error` (with retry), `success`, `confirmation/approval` (two-step for destructive actions), and `privacy-sensitive` indicators.
- **AI Message Components:** Streaming status indicator, structured `message.parts` rendering, tool call status badges, hosted-provider egress disclosure banner, and inline Tier-2 approval confirmation cards.
- **Accessibility:** Semantic landmarks (`nav`, `main`, `header`), visible keyboard focus rings, `aria-label` on icon-only controls, `aria-live="polite"` for streaming updates, and WCAG AA contrast.
