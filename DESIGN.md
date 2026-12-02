# DESIGN.md — Swiss Clinical White Design System

> **Source of Truth:** Every UI component, page layout, Tailwind v4 token, and Playwright visual audit in this repository MUST strictly adhere to this specification.
> **Aesthetic Direction:** Swiss Clinical White — calm European dermatological authority inspired by Zurich private clinical institutes and editorial medical typography.
> **Surface Modes:** Public showcase pages (`Persuade`), Patient Guides & Specialty details (`Read`), Booking & Pre-Visit Intake (`Operate`).
> **Business Kind:** `service` (`site-kind: other`) — photography-, typography-, and clinical-clarity-led; zero tech/SaaS visual effects.

---

## 1. Visual Theme & Atmosphere

The site must feel like stepping into a spotless, sunlit private medical clinic in Zurich or Vienna: **uncluttered white space, razor-sharp typography, quiet confidence, and immediate clinical clarity**.

- **Emotional Register:** Authoritative, calm, trustworthy, discreet, unhurried.
- **Visual Strategy:** Pure white primary canvas (`#FFFFFF`) alternating cleanly with whispered cool off-white bands (`#F7F9FA`), crisp hairline rules (`#E2E8F0`), deep charcoal typography (`#111827`), and a single disciplined clinical petrol-navy accent (`#0F3D5E`) reserved strictly for primary actions, active states, and focus rings.
- **Anti-Slop Commitment:** Zero generic "medical clinic template" stock clichés (no floating stethoscopes, no glowing cyan DNA helices, no gradient pill badges, no dark-mode SaaS cards, no decorative animations). Every visual element earns its place by answering a patient question or reducing anxiety before a visit.

---

## 2. Color Palette & Roles (Three-Layer Token Architecture)

Raw hex values are **never** scattered across components. All styling flows through **Primitive → Semantic → Component** CSS custom properties wired into Tailwind v4 `@theme` (`src/app/globals.css`).

### 2.1 Primitive Palette

| Token                      | Hex                   | Visual Role                                                          |
| :------------------------- | :-------------------- | :------------------------------------------------------------------- |
| `--raw-white`              | `#FFFFFF`             | Pure clinical paper                                                  |
| `--raw-slate-25`           | `#F7F9FA`             | Cool off-white utility ground (legacy; no longer a section band)     |
| `--raw-stone-100`          | `#F3F1EC`             | Warm editorial stone — alternating section bands, reassurance panels |
| `--raw-stone-200`          | `#EAE6DF`             | Architectural portrait/photo backdrop                                |
| `--raw-slate-50`           | `#F1F5F9`             | Subtle tag/chip fill, disabled surface                               |
| `--raw-slate-200`          | `#E2E8F0`             | Structural hairline dividers & card borders                          |
| `--raw-slate-300`          | `#CBD5E1`             | Interactive input resting border                                     |
| `--raw-slate-500`          | `#5B6574`             | Accessible metadata & secondary labels                               |
| `--raw-slate-600`          | `#4B5563`             | Secondary body prose                                                 |
| `--raw-slate-900`          | `#111827`             | Primary ink (headings & clinical text)                               |
| `--raw-petrol-50`          | `#EDF3F7`             | Soft clinical accent tint (selected state, badges)                   |
| `--raw-petrol-100`         | `#D7E5EE`             | Subtle accent border                                                 |
| `--raw-petrol-700`         | `#0F3D5E`             | Primary clinical petrol-navy brand accent                            |
| `--raw-petrol-800`         | `#0B2E47`             | Primary hover accent                                                 |
| `--raw-petrol-900`         | `#082236`             | Primary active/pressed accent                                        |
| `--raw-emerald-50` / `800` | `#ECFDF5` / `#14532D` | Verified / confirmation semantic pair                                |
| `--raw-amber-50` / `900`   | `#FFFBEB` / `#78350F` | Preparation / legal disclaimer subtle pair                           |
| `--raw-red-50` / `800`     | `#FEF2F2` / `#991B1B` | Validation error / required alert pair                               |

### 2.2 Semantic Tokens & WCAG AA Contrast Verification

| Semantic Token                                                     | Value                                 | Usage                                                                     | Contrast vs Background               |
| :----------------------------------------------------------------- | :------------------------------------ | :------------------------------------------------------------------------ | :----------------------------------- |
| `--color-canvas`                                                   | `var(--raw-white)`                    | Default page background & primary cards                                   | —                                    |
| `--color-surface-subtle`                                           | `var(--raw-stone-100)`                | Alternating warm-stone section band & reassurance panels                  | —                                    |
| `--color-surface-backdrop`                                         | `var(--raw-stone-200)`                | Portrait / cover-photo backdrop                                           | —                                    |
| `--color-anchor` / `--color-on-anchor` / `--color-on-anchor-muted` | `petrol-700` / `white` / `petrol-100` | Deep petrol anchor bands (Home metrics strip, final CTA) — 11.5:1 / 8.9:1 | AAA                                  |
| `--color-surface-muted`                                            | `var(--raw-slate-50)`                 | Disabled controls, subtle pills                                           | —                                    |
| `--color-ink`                                                      | `var(--raw-slate-900)`                | Headlines, primary body text, key facts                                   | **17.7:1** on `#FFFFFF` (AAA)        |
| `--color-ink-secondary`                                            | `var(--raw-slate-600)`                | Supporting paragraphs, descriptions                                       | **7.56:1** on `#FFFFFF` (AAA)        |
| `--color-ink-muted`                                                | `var(--raw-slate-500)`                | Timestamps, clinical metadata, placeholders                               | **5.9:1** on `#FFFFFF` (AA+)         |
| `--color-primary`                                                  | `var(--raw-petrol-700)`               | Primary CTA buttons, active links, focus ring                             | **11.5:1** with `#FFFFFF` text (AAA) |
| `--color-primary-hover`                                            | `var(--raw-petrol-800)`               | Primary button hover fill                                                 | **14.3:1** with `#FFFFFF` text (AAA) |
| `--color-primary-active`                                           | `var(--raw-petrol-900)`               | Primary button pressed fill                                               | **16.1:1** with `#FFFFFF` text (AAA) |
| `--color-primary-subtle`                                           | `var(--raw-petrol-50)`                | Active filter pill, selected option tint                                  | **10.2:1** with `#0F3D5E` ink (AAA)  |
| `--color-on-primary`                                               | `var(--raw-white)`                    | Text/icon on primary fill                                                 | **11.5:1** (AAA)                     |
| `--color-hairline`                                                 | `var(--raw-slate-200)`                | Section dividers, table borders, card strokes                             | Subtle structural edge               |
| `--color-border-strong`                                            | `var(--raw-slate-300)`                | Form inputs, secondary button borders                                     | Clear control outline                |
| `--color-semantic-success`                                         | `var(--raw-emerald-800)`              | Booking confirmed, verified badge text                                    | **9.4:1** on `#ECFDF5`               |
| `--color-semantic-warning`                                         | `var(--raw-amber-900)`                | Medical disclaimer accent / clinical notice                               | **8.7:1** on `#FFFBEB`               |
| `--color-semantic-danger`                                          | `var(--raw-red-800)`                  | Form validation error text & border                                       | **7.6:1** on `#FEF2F2`               |

### 2.3 Component Token Layer (Sample Mapping)

```css
:root {
  --btn-primary-bg: var(--color-primary);
  --btn-primary-bg-hover: var(--color-primary-hover);
  --btn-primary-bg-active: var(--color-primary-active);
  --btn-primary-fg: var(--color-on-primary);

  --card-bg: var(--color-canvas);
  --card-border: var(--color-hairline);
  --card-border-hover: var(--raw-petrol-100);
  --card-radius: var(--radius-md);

  --input-bg: var(--color-canvas);
  --input-border: var(--color-border-strong);
  --input-focus-ring: var(--color-primary);

  --sticky-bar-bg: rgba(255, 255, 255, 0.96);
  --sticky-bar-border: var(--color-hairline);
}
```

---

## 3. Typography Rules (Verified Azerbaijani `Ə/ə` & Cyrillic Coverage)

All fonts are loaded via `next/font/google` with explicit subsets `['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']` so **Azerbaijani Schwa (`Ə` U+018F / `ə` U+0259), dotted/dotless `İ/ı`, `Ç/ç`, `Ğ/ğ`, `Ö/ö`, `Ş/ş`, `Ü/ü`, and Russian Cyrillic** render with uniform stroke weight and zero system-font fallback glitches.

### 3.1 Font Pairing

| Role                             | Font Family                                 | CSS Variable   | Rationale                                                                                                               |
| :------------------------------- | :------------------------------------------ | :------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **Display / Editorial Headings** | **Source Serif 4** (Variable, Optical Size) | `--font-serif` | European medical journal prestige (_The Lancet_ / Swiss institute authority); verified native `Ə/ə` and Cyrillic glyphs |
| **UI & Clinical Body**           | **IBM Plex Sans** (`400`, `500`, `600`)     | `--font-sans`  | Crisp Swiss neo-grotesque legibility across Latin-Ext & Cyrillic; unambiguous numerals and form labels                  |
| **Clinical Metadata / Codes**    | **IBM Plex Mono** (`400`, `500`)            | `--font-mono`  | Monospace clarity for appointment reference codes (`PRV-482910`), clinic hours (`09:00–16:00`), and phone numbers       |

### 3.2 Type Scale & Reading Discipline

| Token       | Element                   | Desktop Size                                               | Mobile Size          | Line Height | Tracking   | Font / Weight                        |
| :---------- | :------------------------ | :--------------------------------------------------------- | :------------------- | :---------- | :--------- | :----------------------------------- |
| `display`   | Hero/page `h1`            | `clamp(2rem, 3vw, 2.75rem)` (hero up to `3rem` at ≥1440px) | `32px` (`2rem`)      | `1.12`      | `-0.02em`  | Source Serif 4, `500`                |
| `h2`        | Section heading           | `clamp(1.5rem, 2.2vw, 2rem)`                               | `24px` (`1.5rem`)    | `1.20`      | `-0.015em` | Source Serif 4, `500`                |
| `h3`        | Card / subsection heading | `20px` (`1.25rem`)                                         | `18px` (`1.125rem`)  | `1.32`      | `-0.01em`  | IBM Plex Sans, `600`                 |
| `lead`      | Hero / section intro      | `18px` (`1.125rem`)                                        | `16px` (`1rem`)      | `1.60`      | `0`        | IBM Plex Sans, `400`                 |
| `body`      | Running clinical prose    | `16px` (`1rem`)                                            | `16px` (`1rem`)      | `1.65`      | `0`        | IBM Plex Sans, `400`                 |
| `body-sm`   | Card summary, form help   | `14px` (`0.875rem`)                                        | `14px` (`0.875rem`)  | `1.55`      | `0`        | IBM Plex Sans, `400`                 |
| `eyebrow`   | Section category label    | `12px` (`0.75rem`)                                         | `12px` (`0.75rem`)   | `1.30`      | `+0.08em`  | IBM Plex Sans, `600`, UPPERCASE      |
| `mono-meta` | Ref codes, hours, phones  | `13px` (`0.8125rem`)                                       | `13px` (`0.8125rem`) | `1.40`      | `+0.02em`  | IBM Plex Mono, `500`, `tabular-nums` |

- **Max line length:** `62–68ch` (`max-w-prose`) for clinical articles, disclaimers, and biography copy.
- **Tabular numerals:** Always apply `tabular-nums` on hours, dates, ratings (`4.9 / 5.0`), phone numbers, and step counters (`01`–`04`).
- **Heading order:** Strictly one `<h1>` per page; never skip heading levels (`h1 → h2 → h3`).

---

## 4. Component Stylings & Interactive States

Every interactive control defines explicit **`default`**, **`hover`**, **`active`**, **`focus-visible`** (`outline: 2px solid var(--color-primary); outline-offset: 2px`), and **`disabled`** states.

### 4.1 Buttons (Strict Two-Variant System + Subtle Text Link)

| Variant                   | Default                                                                                   | Hover                             | Active / Pressed               | Focus-Visible                      | Disabled                                             |
| :------------------------ | :---------------------------------------------------------------------------------------- | :-------------------------------- | :----------------------------- | :--------------------------------- | :--------------------------------------------------- |
| **Primary (`solid`)**     | `bg: #0F3D5E`, `text: #FFFFFF`, `radius: 6px`, `min-h: 44px`, `px-5`                      | `bg: #0B2E47`, `translateY(-1px)` | `bg: #082236`, `translateY(0)` | `2px solid #0F3D5E`, `offset: 2px` | `bg: #F1F5F9`, `text: #5B6574`, `cursor-not-allowed` |
| **Secondary (`outline`)** | `bg: #FFFFFF`, `text: #0F3D5E`, `border: 1px solid #CBD5E1`, `radius: 6px`, `min-h: 44px` | `bg: #EDF3F7`, `border: #0F3D5E`  | `bg: #D7E5EE`                  | `2px solid #0F3D5E`, `offset: 2px` | `bg: #F7F9FA`, `text: #5B6574`, `border: #E2E8F0`    |
| **Tertiary (`link`)**     | `text: #0F3D5E`, `font-medium`, underline draws on hover                                  | `text: #0B2E47`, `1px` underline  | `text: #082236`                | `2px solid #0F3D5E`, `offset: 2px` | `text: #5B6574`, no underline                        |

- **Button copy rule:** Always verb + object (e.g., `Qəbula yazıl`, `Ətraflı oxu`, `Ön anketi doldur`). At most **two** actions in the Hero (`Primary: Qəbula yazıl`, `Secondary: Təcrübə və ixtisaslar` or phone call).

### 4.2 Cards (Single Unified Card Family)

- **Geometry:** `bg: #FFFFFF` (on `#F7F9FA` bands) or `bg: #F7F9FA` (on `#FFFFFF` bands when elevated cards aren't needed; default white card with `1px solid #E2E8F0`), `border-radius: 8px`, padding `24px` (`p-6`).
- **Linked Card Micro-Interaction:** On hover, border shifts to `#0F3D5E/35`, card lifts `translateY(-2px)` (`180ms ease-out`), any enclosed image zooms subtly `scale(1.02)` inside `overflow-hidden`. Zero tilt, zero colored box-shadow glow.
- **Nesting Limit:** Never nest cards more than two levels deep.

### 4.3 Form Controls (Booking & Multi-Step Intake)

- **Height:** `min-h-[44px]` (`48px` on primary booking inputs for effortless thumb tapping).
- **Border:** `1px solid #CBD5E1`, `radius: 6px`, `bg: #FFFFFF`.
- **Hover:** `border-color: #94A3B8`.
- **Focus-Visible:** `border-color: #0F3D5E`, `ring: 2px solid rgba(15, 61, 94, 0.18)`.
- **Error State:** `border-color: #991B1B`, error message rendered directly beneath its own field with `role="alert"` and `aria-describedby`.
- **Labels:** Always visible above the field (never placeholder-only labels). Required fields clearly marked; optional intake explicitly reassures the patient that every step can be skipped or exited.

### 4.4 Ethical Before/After Card (Mandatory Reveal Gate)

- **Default State (Unrevealed):** Both before and after clinical photos render with `filter: blur(18px) scale(1.06)` inside `overflow-hidden`, overlaid by a crisp opaque white pill card (`bg: #FFFFFF`, `border: 1px solid #E2E8F0`) displaying a calm clinical sensitivity notice and a `44px` secondary button (`Şəkli göstər` / `Показать фото` / `Show clinical image`).
- **Revealed State:** Smooth `240ms ease` transition removes blur; a quiet top-right toggle (`Gizlət` / `Hide`) allows re-blurring at any time.
- **Caption Rule:** No caption/apology lines beneath the photograph itself; specialty tag and treatment protocol summary sit cleanly in the card header/footer metadata block.

### 4.5 Portrait & Clinical Media Framing

- **Doctor Portraits:** Always `object-cover object-top` with an explicit aspect ratio (`aspect-[4/5]` in Hero, `aspect-[3/4]` on About) so the physician's head and eyes are never awkwardly cropped across desktop, tablet, or mobile.
- **No Empty Grounds:** Every image frame renders a crisp local/licensed visual asset with descriptive localized `alt` text (`sizes` attribute tuned per breakpoint).

### 4.6 Medical Disclaimer Callout

- **Appearance:** Calm horizontal left-accented rule box (`bg: #F7F9FA`, `border: 1px solid #E2E8F0`, `border-left: 3px solid #0F3D5E`, `p-4 md:p-5`, `radius: 6px`), placed consistently at the bottom of every Specialty Detail page, Patient Guide article, and Before/After section.
- **Tone:** Plain clinical prose stating informational purpose only—does not replace an in-person physician consultation or diagnosis.

### 4.7 Mobile Sticky Action Bar

- **Visibility:** Shown on `< md` (`< 768px`) fixed to viewport bottom (`fixed inset-x-0 bottom-0 z-40`), honoring `env(safe-area-inset-bottom)`.
- **Design:** Thin, restrained `56px` white bar (`bg: rgba(255,255,255,0.96)`, `border-top: 1px solid #E2E8F0`, subtle upward hairline shadow), equal 3-column grid with `≥ 44px` tap targets:
  1. `Zəng et` (tel link — secondary neutral/petrol icon + label)
  2. `WhatsApp` (prefilled polite appointment message — crisp monochrome/clinical icon + label, no garish neon green button overpowering the bar)
  3. `Qəbula Yazıl` (Primary `#0F3D5E` solid pill/button — the single high-emphasis CTA)
- **Body Clearance:** Root layout applies `pb-20 md:pb-0` so the bar **never** covers footer links, Turnstile widgets, or form submit buttons.

---

## 5. Layout Principles & Spacing Scale

### 5.1 Spacing Scale (4px / 8px Base Grid)

| Token                  | Value  | Application                                                         |
| :--------------------- | :----- | :------------------------------------------------------------------ |
| `--space-1`            | `4px`  | Icon-to-label micro gap                                             |
| `--space-2`            | `8px`  | Tight vertical spacing, form field label-to-input                   |
| `--space-3`            | `12px` | Inline button groups, compact badges                                |
| `--space-4`            | `16px` | Standard element gaps, mobile horizontal container padding (`px-4`) |
| `--space-6`            | `24px` | Card internal padding (`p-6`), grid gutters (`gap-6`)               |
| `--space-8`            | `32px` | Tablet container padding (`px-8`), subsection separation            |
| `--space-12`           | `48px` | Heading-to-grid breathing room                                      |
| `--space-16`           | `64px` | Mobile vertical section rhythm (`py-16`)                            |
| `--space-16` (desktop) | `64px` | Desktop vertical section rhythm (`lg:py-16`; `py-14` below `lg`)    |

### 5.2 Grid & Equal-Edge Alignment

- **Container:** `max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8` — every section, navbar, hero, and footer locks onto the exact same left and right container edges.
- **Three-Tone Rhythm:** pure `#FFFFFF` → warm stone `#F3F1EC` alternating bands, plus exactly **two** deep petrol anchor bands on Home: the Clinical Authority Metrics Strip (directly under the Hero) and the Final Appointment CTA band (above the footer). Anchor bands sit outside the white/stone alternation.
- **Hero Screen Discipline:** On desktop (`1440×900`), the hero fills the opening viewport cleanly (split 7-col typography + key clinical facts + max 2 actions on the left; 5-col `aspect-[4/5]` `object-top` physician portrait on the right) with no next-section heading crowding the fold.
- **Plug-and-Play Band Alternation:** `<SurfaceBand index={i}>` alternates `#FFFFFF` and `#F7F9FA` across _active_ sections only (see [ADR-0007](./docs/ADR/0007-plug-and-play-sections-and-ethical-before-after-gate.md)).

### 5.3 Home Page Section Composition Order (Pilot)

1. **Header (`sticky top-0 h-16`):** Clean wordmark (`Dr. Pərviz Dadaşov`), 5 top-level links (`Haqqımda`, `İxtisaslar`, `Məqalələr`, `Əlaqə`, + conditional `Nəticələr` when `enableBeforeAfter`), subtle `AZ | RU | EN` switcher, and one primary `Qəbula Yazıl` button.
2. **Hero:** Physician authority headline, plain statement of dermatology/trichology/laser care at Məlhəm Beynəlxalq Hospital (Baku), key schedule/experience facts, primary CTA (`Qəbula yazıl`) + secondary link (`İlk müayinə necə keçir?`), crisp `object-top` physician portrait.
3. **Medical Specialties (6-Card Structured Grid):** Clean 3×2 grid with subtle hairline borders: Dermatologiya, Trixologiya, Venerologiya, Dermatocərrahiyyə, Lazer dermatologiyası, Kosmetologiya — each linking to its dedicated page (`Ətraflı`).
4. **First Visit Journey ("İlk Müayinə Necə Keçir?"):** 4 numbered horizontal steps (`01` Qəbul və ilkin söhbət → `02` Dermatoskopiya və müayinə → `03` Fərdi müalicə planı → `04` Müalicədən sonrakı izləmə).
5. **Multi-Location & Regional Visit Summary _(Plug-and-Play: `enableRegionalSchedule`)_**: Clean structured schedule showing Baku weekday clinic (`09:00–16:00`), Saturday regional visits (`Lənkəran / Şəki`), Sunday regional visits (`Gəncə / Salyan`), with next scheduled regional dates and direct booking link.
6. **Clinical Devices & Technology _(Plug-and-Play: `enableDevices`)_**: Clean 2- or 3-column showcase of diagnostic/laser platforms with clinical purpose and safety focus.
7. **Ethical Before/After Showcase _(Plug-and-Play: `enableBeforeAfter` — default `false` in prod)_**: Blur + Reveal Gate cards with patient consent statement.
8. **Verified Patient Reviews & Google Rating Summary _(Plug-and-Play: `enableReviews`)_**: Aggregate Google rating summary (`tabular-nums`) alongside 3 calm verified testimonial cards.
9. **Featured Patient Guides (Articles):** 3 clean editorial reading cards + link to `/guides` (including TV/YouTube interviews).
10. **Pre-Visit Preparation & FAQ:** Accessible Radix Accordion (`İlk müayinəyə necə hazırlaşmalı?`) + calm bottom appointment CTA band + concise Medical Disclaimer.
11. **Footer:** Structured 3-column layout (Practice Identity & Disclaimer, Navigation, Baku Clinic Address & Hours + Tel/Email).

---

## 6. Depth & Elevation

Swiss Clinical White favors **crisp hairlines over heavy drop shadows**:

| Level                            | Shadow / Border                                                 | Usage                                                       |
| :------------------------------- | :-------------------------------------------------------------- | :---------------------------------------------------------- |
| **Level 0 (Flat)**               | `none`, `1px solid #E2E8F0`                                     | Section dividers, tables, accordion rows, default cards     |
| **Level 1 (Subtle Lift)**        | `0 4px 14px -4px rgba(17, 24, 39, 0.06)`, `1px solid #CBD5E1`   | Hovered linked cards, sticky header after scroll            |
| **Level 2 (Overlay / Lightbox)** | `0 16px 40px -12px rgba(17, 24, 39, 0.14)`, `1px solid #E2E8F0` | Certificate lightbox dialog, mobile drawer, select popovers |

---

## 7. Do's and Don'ts (Non-Negotiable Guardrails)

### DO

- Keep **> 80% of every viewport** clean white (`#FFFFFF`) or subtle off-white (`#F7F9FA`).
- Use `#0F3D5E` sparingly so the eye lands immediately on `Qəbula Yazıl` and key navigation cues.
- Apply `object-cover object-top` on every portrait image of Dr. Pərviz Dadaşov.
- Keep motion quiet: one clean hero entrance on load (`prefers-reduced-motion` honored), subtle `2px` card hover lift, `1.02` image scale, crisp `150ms` button press.
- Correct every legacy spelling error across seed data and UI catalogs:
  - `ƏTARFLI` → **`Ətraflı`**
  - `Lazer dermatalogiyası` → **`Lazer dermatologiyası`**
  - `Kosmetalogiya` → **`Kosmetologiya`**
  - Remove all duplicated/copy-pasted paragraphs from the legacy site.

### DON'T (Zero Tolerance — Automated Audit Failures)

- **NO** violet, purple, indigo, or lavender anywhere (accents, tints, badges, borders, gradients).
- **NO** neon glow effects, colored shadows, or dark-mode SaaS/AI hero sections.
- **NO** multi-stop decorative gradients or glassmorphism floating bubbles (`backdrop-blur` blobs).
- **NO** hexagonal, molecular, geometric mesh, or dotted matrix background patterns.
- **NO** raw pink, magenta, or coral buttons.
- **NO** scroll-triggered fade-ins on every card/section, parallax text, 3D hover tilt, or auto-playing carousels.
- **NO** explanatory captions or placeholder apology notes rendered underneath photographs.
- **NO** invented reviews or fake metrics presented as verified clinical claims (clearly label dev-only demo seed records in seed comments, and keep `enableBeforeAfter: false` by default).

---

## 8. Responsive Behavior & Breakpoints

| Breakpoint          | Width            | Layout Rules                                                                                                                                                |
| :------------------ | :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Small Mobile**    | `320px–389px`    | Single-column stack; zero horizontal overflow (`overflow-x: clip`); buttons full-width; Sticky Action Bar active (`44px+` targets with `≥ 8px` gap)         |
| **Standard Mobile** | `390px–767px`    | Single-column stack; hero text first then portrait (`aspect-[4/5]`); hamburger full-height navigation sheet; `pb-20` bottom clearance for Sticky Action Bar |
| **Tablet**          | `768px–1023px`   | 2-column specialty/guide/review grids; Sticky Action Bar hidden (header CTA visible); split contact/schedule layout                                         |
| **Compact Desktop** | `1024px–1279px`  | 3-column specialty grid; 2-column hero split (`58% / 42%`); full top navigation bar                                                                         |
| **Desktop**         | `1280px–1440px+` | `max-w-[1280px]` centered container; laptop-calibrated `py-14 lg:py-16` section rhythm (compact header `h-14 lg:h-16`, 42–44px inputs); crisp aligned edges |

---

## 9. Agent Prompt Guide (Tailwind v4 Token Block)

Every agent implementing UI components MUST import tokens from `src/app/globals.css` rather than writing raw hex values. Copy this exact foundation into `src/app/globals.css`:

```css
@import 'tailwindcss';

:root {
  /* Layer 1: Primitives */
  --raw-white: #ffffff;
  --raw-slate-25: #f7f9fa;
  --raw-slate-50: #f1f5f9;
  --raw-slate-200: #e2e8f0;
  --raw-slate-300: #cbd5e1;
  --raw-slate-500: #5b6574;
  --raw-slate-600: #4b5563;
  --raw-slate-900: #111827;
  --raw-stone-100: #f3f1ec;
  --raw-stone-200: #eae6df;
  --raw-petrol-50: #edf3f7;
  --raw-petrol-100: #d7e5ee;
  --raw-petrol-700: #0f3d5e;
  --raw-petrol-800: #0b2e47;
  --raw-petrol-900: #082236;
  --raw-emerald-50: #ecfdf5;
  --raw-emerald-800: #14532d;
  --raw-amber-50: #fffbeb;
  --raw-amber-900: #78350f;
  --raw-red-50: #fef2f2;
  --raw-red-800: #991b1b;

  /* Layer 2: Semantics */
  --color-canvas: var(--raw-white);
  --color-surface-subtle: var(--raw-stone-100);
  --color-surface-muted: var(--raw-slate-50);
  --color-surface-backdrop: var(--raw-stone-200);
  --color-anchor: var(--raw-petrol-700);
  --color-on-anchor: var(--raw-white);
  --color-on-anchor-muted: var(--raw-petrol-100);
  --color-ink: var(--raw-slate-900);
  --color-ink-secondary: var(--raw-slate-600);
  --color-ink-muted: var(--raw-slate-500);
  --color-primary: var(--raw-petrol-700);
  --color-primary-hover: var(--raw-petrol-800);
  --color-primary-active: var(--raw-petrol-900);
  --color-primary-subtle: var(--raw-petrol-50);
  --color-primary-border: var(--raw-petrol-100);
  --color-on-primary: var(--raw-white);
  --color-hairline: var(--raw-slate-200);
  --color-border-strong: var(--raw-slate-300);
  --color-success-bg: var(--raw-emerald-50);
  --color-success-fg: var(--raw-emerald-800);
  --color-warning-bg: var(--raw-amber-50);
  --color-warning-fg: var(--raw-amber-900);
  --color-danger-bg: var(--raw-red-50);
  --color-danger-fg: var(--raw-red-800);

  /* Radii & Motion */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --ease-clinical: cubic-bezier(0.22, 1, 0.36, 1);
}

@theme inline {
  --color-canvas: var(--color-canvas);
  --color-surface-subtle: var(--color-surface-subtle);
  --color-surface-muted: var(--color-surface-muted);
  --color-ink: var(--color-ink);
  --color-ink-secondary: var(--color-ink-secondary);
  --color-ink-muted: var(--color-ink-muted);
  --color-primary: var(--color-primary);
  --color-primary-hover: var(--color-primary-hover);
  --color-primary-active: var(--color-primary-active);
  --color-primary-subtle: var(--color-primary-subtle);
  --color-primary-border: var(--color-primary-border);
  --color-on-primary: var(--color-on-primary);
  --color-hairline: var(--color-hairline);
  --color-border-strong: var(--color-border-strong);
  --color-success-bg: var(--color-success-bg);
  --color-success-fg: var(--color-success-fg);
  --color-warning-bg: var(--color-warning-bg);
  --color-warning-fg: var(--color-warning-fg);
  --color-danger-bg: var(--color-danger-bg);
  --color-danger-fg: var(--color-danger-fg);

  --font-serif: var(--font-source-serif-4), Georgia, serif;
  --font-sans: var(--font-ibm-plex-sans), system-ui, sans-serif;
  --font-mono: var(--font-ibm-plex-mono), ui-monospace, monospace;
}
```

### Quick Agent Checklist Before Marking Any UI Ticket Done

- [ ] Zero raw hex colors in `src/components/` or `src/app/` (tokens only).
- [ ] Azerbaijani `Ə/ə` and Cyrillic strings render cleanly in `Source Serif 4` and `IBM Plex Sans` at 1440, 1024, 768, 390, and 320px.
- [ ] Every doctor portrait uses `object-cover object-top`.
- [ ] Zero purple/neon/glow/glassmorphism/hexagon/pink artifacts anywhere.
- [ ] Disabled or empty Plug-and-Play sections produce zero empty gaps and maintain alternating `#FFFFFF` / `#F7F9FA` band rhythm.
- [ ] Mobile Sticky Action Bar does not obscure any button or footer link at `390×844` and `320×568`.
