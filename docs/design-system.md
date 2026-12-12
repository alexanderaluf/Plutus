# Plutus Design System

Plutus uses Clerk's design language, ported from the Robert app. Light and dark
share one structure: a recessed **tray** (`--shell`) holding a raised ceramic
**panel** (`--surface`) with a 1px ring, tight Geist headings and Geist Mono
labels.

Read `docs/android-mount-crash-safety.md` before changing any `View` whose look
depends on state, and `docs/performance-architecture.md` before touching lists.

## Where things live

| Need | Use |
| --- | --- |
| Colours in classes | `bg-background`, `bg-surface`, `bg-shell`, `border-border`, `text-foreground`, `text-foreground-secondary`, `text-muted`, `text-brand` |
| Colours in inline styles | `useAppThemeColors()` (`src/shared/theme/app-theme.tsx`) |
| Shadows | `elevation(level, isDark)` (`src/shared/theme/elevation.ts`) |
| Text | `<Text variant tone>` (`src/shared/ui/app-text.tsx`) |
| Buttons | `ActionButton`, or `Button` for HeroUI's API (`clerk/button.tsx`) |
| Cards | `ClerkCard`, `ClerkShellCard`, `TrayCard`, `TrayFamily`, `InsetTile` (`clerk/surfaces.tsx`) |
| Rows, chips, badges, bars, empty states | `ListRow`, `Chip`, `StatusBadge`, `MetricBar`, `ClerkEmptyState`, `IconKey` (`clerk/controls.tsx`) |
| Bottom sheets | `SheetHeader`, `SheetGroup` (`clerk/sheet.tsx`) |
| Trays in virtualized lists | `TrayHeaderCell`, `TrayRowCell` (`clerk/tray-list.tsx`) |
| Editors | `EditorHero`, `IconTileButton`, `choicePillStyle` (`clerk/editor.tsx`), fields in `form-ui.tsx` |
| Segmented control | `GlassSegmentedControl` (opaque; the name is historical) |
| Navigation motion | `motion-tokens.ts`, `stack-transitions.ts`, `navigateFromView` (see `docs/motion-transitions.md`) |

## Colour rules

- `--accent` is the **primary action**: charcoal in light, the person's accent
  in dark. Text on it is always white.
- `--brand` is the person's accent, legible as text. Use `text-brand` for links
  and eyebrows, `theme.accentSolid` for dots, progress and selection.
- `success`, `warning` and `danger` are safe for text. The `…Solid` twins are
  for dots and bars only; they are too pale for figures on white.
- A record's own colour (account, category, budget) appears only in its icon
  tile and progress bar, never as a card fill.

## Shape and type

- Radii: tray 18, panel 13, card 16, control 10, chip full, sheet 22.
- Control heights: 36, 44 and 50.
- Text variants: `display`, `title`, `heading`, `cardTitle`, `body`,
  `bodyMedium`, `caption`, `chip`, `stat`, `overline`, `code`, `mono`.
- Hebrew uses Rubik, with no negative tracking and no uppercase;
  `textVariantStyle` handles it. Geist has no Hebrew.
- Text nested in text passes `className="font-inherit"` to keep its parent's
  weight; otherwise the default `font-sans` replaces it.
- `FilledIcon` draws interface icons (Lucide). `RecordIcon` draws icons stored
  in the person's data (Material and brands). Never swap them.

## Rules

1. At most one `ClerkShellCard` with `TopGlow` per screen: its main figure.
2. Shadows go on cards and controls, never on every row of a long list.
3. Buttons do not vibrate on press. Haptics follow a resolved write
   (`src/shared/lib/haptics.ts`).
4. Anything whose border, fill or shadow depends on state needs
   `collapsable={false}`; run `node scripts/audit-view-flattening.cjs`.
5. Point chevrons with `chevron-down`/`chevron-up`, not by rotating
   `chevron-right`, which mirrors in Hebrew.
6. Screens outside the theme (storage recovery) use literal colours.
