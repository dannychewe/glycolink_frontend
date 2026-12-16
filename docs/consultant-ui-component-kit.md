# Consultant UI Component Kit

This is the shared visual and component contract for consultant pages. Pages should compose these pieces instead of inventing a new header, table, card, or empty state for each route.

## Visual rules

- The consultant workspace canvas is `workspace` (`#e9eef4`) across the full content area.
- The sidebar and top bar are white. The top bar stays quiet and contains the date, quick links, and profile.
- White surfaces group related work. Use them for metric widgets or a focused worklist, not as wrappers around every row or control.
- No shadows. Use spacing, white surfaces, background color, typography, and restrained borders to show hierarchy.
- Keep one page-level `h1`. Section titles are `h2` headings, not extra page headers.
- Use the Naje blue as the main action and active-navigation color. Use teal for routine secondary indicators, amber for attention, and red for clinical danger.
- Do not add a border only to separate two areas when spacing or background already makes the relationship clear.

## Shell and navigation

| Component | Responsibility | Source |
| --- | --- | --- |
| `ConsultantShell` | Full consultant workspace canvas, responsive sidebar placement, and mobile drawer behavior | `components/layout/ConsultantShell.tsx` |
| `ConsultantSidebar` | Grouped consultant routes, consistent Lucide icons, route-aware selected state | `components/layout/ConsultantSidebar.tsx` |
| `ConsultantHeader` | Loads profile and unread counts, then passes data to the header view | `components/layout/ConsultantHeader.tsx` |
| `ConsultantTopBar` | Presentational white top bar with date, messages, notifications, profile, and mobile menu | `components/layout/ConsultantTopBar.tsx` |
| `IconLink` | Accessible icon action link with optional count badge | `components/ui/icon-link.tsx` |

## Page building blocks

| Component | Use |
| --- | --- |
| `PageHeader` | One page title, optional breadcrumbs/description, and page actions |
| `SectionHeading` | Title and short context for one page section, with optional icon/action |
| `SurfaceSection` | Borderless white surface grouping one meaningful work area |
| `MetricStrip` + `MetricCard` | Compact summary metrics; use links only when the metric has a useful destination |
| `PageToolbar` | Align list search, filters, and actions consistently |
| `DataTable` | Semantic table with scroll handling, quiet column headings, and readable row spacing |
| `PaginationControls` | Shared previous/next behavior and page position |
| `Badge` | Compact status and count labels using semantic tones |
| `EmptyState` | Clear empty, unavailable, or no-results message with optional action |
| `InlineNotice` | Inline error, warning, success, or information message with an optional action |
| `FormField` | Consistent label, required mark, hint, and inline error association |

## Page composition patterns

### Overview

`PageHeader` → `MetricStrip` → a responsive grid of `SurfaceSection` worklists. Keep rows inside the section and use `DataTable` when the information is column-shaped.

### List page

`PageHeader` → `PageToolbar` → one `SurfaceSection` containing the result count, `DataTable` or a structured list, and `PaginationControls`. Use `EmptyState` inside the same surface when there are no rows.

### Detail page

`PageHeader` with breadcrumbs → related `SurfaceSection` groups. Keep actions beside the page title or beside the section they affect.

### Forms

Use `FormField` with the existing input/select/textarea primitives. Put a focused workflow in a modal or a dedicated page; avoid embedding a long form in a list surface.

## Component change policy

When a repeated layout appears on a second page, extract the shared behavior and style into the component kit, then update both pages to use it. Keep clinical workflows and data fetching in feature components; keep reusable components presentational and typed.
