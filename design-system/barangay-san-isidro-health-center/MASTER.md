# Design System: Barangay San Isidro Health Center

## Direction: Cabuyao Civic Atelier (v2 Refined)

Warm alabaster/linen surfaces + Cabuyao heritage civic palette + full-bleed anchored App-Shell sidebar + modern geometric-humanist sans-serif typography (`Figtree` + `Public Sans` + `JetBrains Mono`).

## Design Tokens (`src/app/globals.css`)

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Primary | `--color-primary` | `#701627` | Cabuyao civic crimson; primary focus rings, active accents, primary hover |
| Primary Container | `--color-primary-container` | `#8c1d32` | Primary CTAs, active nav highlights |
| Primary Fixed | `--color-primary-fixed` | `#f9eaed` | Soft rose surface tints, active subtle badges |
| On Primary | `--color-on-primary` | `#ffffff` | Text on primary/primary-container |
| On Primary Fixed | `--color-on-primary-fixed` | `#59101f` | High-contrast text on primary-fixed |
| Secondary | `--color-secondary` | `#9a4a06` | Burnished civic ochre; municipality eyebrow, warm badges |
| Secondary Fixed | `--color-secondary-fixed` | `#fdf0d5` | Warm parchment highlights, resident/clinician tags |
| On Secondary Fixed | `--color-on-secondary-fixed` | `#633004` | High-contrast text on secondary-fixed |
| Tertiary | `--color-tertiary` | `#0c5945` | Botanical clinical jade; First Aid, open status, positive actions |
| Tertiary Container | `--color-tertiary-container` | `#0f6e55` | Tertiary CTA hover/fills |
| Tertiary Fixed | `--color-tertiary-fixed` | `#ddf3eb` | Soft mint linen for first-aid callouts and available badges |
| On Tertiary | `--color-on-tertiary` | `#ffffff` | Text on tertiary fills |
| On Tertiary Fixed | `--color-on-tertiary-fixed` | `#073d2f` | High-contrast text on tertiary-fixed |
| Error | `--color-error` | `#b91c1c` | Clinical alerts, allergies, 911 emergency, destructive actions |
| Error Container | `--color-error-container` | `#fde8e8` | Allergy banners and error alerts |
| On Error | `--color-on-error` | `#ffffff` | Text on error fills |
| On Error Container | `--color-on-error-container` | `#7f1d1d` | High-contrast text on error-container |
| Surface | `--color-surface` | `#f7f9fb` | Bright clinical daylight page background |
| Surface Lowest | `--color-surface-container-lowest` | `#ffffff` | Pure white elevated sheets and anchored sidebar |
| Surface Low | `--color-surface-container-low` | `#eff3f7` | Clean clinical mist recessed strips and table headers |
| Surface High | `--color-surface-container-high` | `#e2e8f0` | Crisp cool neutral pills and subtle interactive surfaces |
| On Surface | `--color-on-surface` | `#0f172a` | Sharp high-contrast ink for primary copy |
| On Surface Variant | `--color-on-surface-variant` | `#475569` | Crisp slate for secondary labels and descriptions |
| Outline | `--color-outline` | `#64748b` | Input borders, muted icons |
| Outline Variant | `--color-outline-variant` | `#d8e1ea` | Crisp hairline dividers and subtle card borders |

## Typography

- **Display (`font-display`)**: `Figtree` (weights 500–800) — crisp modern geometric-humanist sans for headings, KPIs, and hero typography.
- **Body & UI (`font-sans`, `font-label`)**: `Public Sans` (weights 400–700) — USWDS civic sans engineered for modern public-service interfaces and long-term legibility.
- **Monospace (`font-mono`)**: `JetBrains Mono` (weights 400–600) — strictly for patient codes, prescription reference codes, queue numbers, and tabular metrics.

## Layout & Spatial Rhythm

1. **Full-bleed App-Shell**: Dashboard sidebar is anchored full-height on the left (`w-72 border-r bg-surface-container-lowest`) with zero floating outer card frame.
2. **Generous Breathing Room**: Workspace canvas uses `max-w-6xl px-5 py-7 sm:px-8 lg:px-12 lg:py-10` with `space-y-8` between sections and `p-7 sm:p-8` on primary sheets.
3. **Strict Guards**: Zero raw hex/Tailwind palette classes, zero code comments, `text-xs`+ floor, `min-h-11` primary touch targets, WCAG AA >= 4.5:1 on all semantic pairs.
