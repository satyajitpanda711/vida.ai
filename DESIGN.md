---
name: "Vida-AI Editorial Food Intelligence"
description: "Minimalist, high-contrast editorial design system pairing oversized lightweight geometric typography with crisp black, pure white, olive-green, and lime-accent surfaces."
---

## Overview

Vida-AI is a data-backed Food & Ingredient Intelligence platform designed to look and feel like a modern, minimalist consumer editorial brand rather than a clinical health tracker or generic SaaS dashboard. The aesthetic draws directly from high-contrast editorial print and luxury botanical packaging: expansive negative space, oversized lightweight headlines with selective muted-tone emphasis, sharp rectangular buttons and containers, and immersive, true-to-life food photography.

**Do's and Don'ts:**
- **Do** use sharp rectangular (`0px` radius) buttons, cards, and layout panels, reserving `9999px` (`rounded-full`) strictly for circular food bowl frames, scalloped/circular icon badges, and minimal stepper controls.
- **Do** use generous whitespace and strong tonal contrast between pure white (`#FFFFFF`), near black (`#111111`), and olive/botanical green (`#66752A`, `#283D16`) sections.
- **Do** keep typography lightweight (`300`â€“`400`) at display scales and pair it with crisp `1px` outline icons (`Material Symbols Outlined`).
- **Don't** use glassmorphism (`backdrop-blur`), purple or blue gradients, heavy drop shadows, excessive rounded cards, dense data tables on the home screen, cartoon illustrations, or generic AI assistant chat bubbles.

## Colors

The palette is anchored in pure white (`#FFFFFF`) and near black (`#111111`) for editorial clarity, paired with olive green (`#66752A`), deep botanical green (`#283D16`), lime accent (`#B7BD45`), and soft neutral gray (`#E8E8E5`) for natural food-intelligence warmth.

- **Pure White & Near Black:** Primary editorial canvas and high-contrast inversion panels.
- **Olive Green & Deep Botanical Green:** Full-bleed photographic hero backdrops and primary brand actions.
- **Lime Accent:** Subtle tonal highlights and botanical energy accents paired with dark `#111111` ink.
- **Soft Neutral Gray:** Subtle structural dividers, inactive stepper buttons, and low-emphasis surfaces.

```yaml
colors:
  pure-white: "#FFFFFF"
  near-black: "#111111"
  olive-green: "#66752A"
  deep-botanical: "#283D16"
  lime-accent: "#B7BD45"
  on-lime-accent: "#111111"
  soft-neutral: "#E8E8E5"
  primary: "#66752A"
  on-primary: "#FFFFFF"
  secondary: "#283D16"
  on-secondary: "#FFFFFF"
  tertiary: "#B7BD45"
  on-tertiary: "#111111"
  surface: "#FFFFFF"
  on-surface: "#111111"
  on-surface-muted: "#6E6E6B"
  surface-container-low: "#F5F5F3"
  surface-container: "#E8E8E5"
  surface-inverse: "#111111"
  on-surface-inverse: "#FFFFFF"
  outline: "#D4D4D0"
  outline-strong: "#111111"
  success: "#283D16"
  on-success: "#FFFFFF"
  warning: "#8C5A00"
  on-warning: "#FFFFFF"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
```

## Typography

Vida-AI uses **Plus Jakarta Sans** across display, headline, body, and label roles for its geometric precision and clean, lightweight `300`â€“`400` weights at oversized editorial scales. **Spline Sans Mono** is used sparingly for barcode IDs, serving weights, and tabular nutritional figures.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 56px
    fontWeight: 300
    lineHeight: 60px
    letterSpacing: -1.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 300
    lineHeight: 36px
    letterSpacing: -0.75px
  display-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 44px
    fontWeight: 300
    lineHeight: 48px
    letterSpacing: -1px
  display-md-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 300
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 42px
    letterSpacing: -0.75px
  headline-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 30px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop uses an editorial three-column composition (`1280px`+ frame) with generous internal padding (`32px`â€“`48px`) and crisp panel separation, while mobile (`390px`) stacks editorial panels vertically with full-width photographic bands and a fixed 5-destination bottom navigation bar. All spacing follows a strict `4px`/`8px` base grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is conveyed through **tonal contrast and clean 1px structural borders** rather than drop shadows or surface blur. White (`#FFFFFF`), soft neutral (`#E8E8E5`), olive green (`#66752A`), and near black (`#111111`) panels sit flat against one another with zero shadow elevation.

## Shapes

Sharp rectangular geometry (`0px`) defines all buttons, cards, input fields, and editorial panels. Circular geometry (`9999px`) is reserved exclusively for food bowl imagery, subtle badge emblems, and stepper controls.

```yaml
rounded:
  none: 0px
  DEFAULT: 0px
  sm: 2px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, mechanical, and restrainedâ€”never bouncy or decorative. Interactive states shift opacity or inverted foreground/background colors within `120ms`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Intelligent, calm, trustworthy, and direct. Never use hype, buzzwords, or unverified medical claims.
- **Capitalisation:** Title Case for major editorial headlines and primary CTAs (`Explore Now`, `Analyze Now`, `Get Started`); Sentence case for supporting descriptions, ingredient explanations, and confidence notes.
- **Terminology:** Use "Food Analysis", "Ingredient Intelligence", "Meal Journal", and "Nutrition Insights" consistently.
- **Evidence & Transparency:** Always pair nutritional estimates with serving assumptions and confidence indicators rather than presenting estimates as absolute clinical facts.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** â†’ `@components/button.html` â€” `button-primary`, `button-icon`, `button-with-icon`
- **Card** â†’ `@components/card.html` â€” `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Stepper** â†’ `@components/stepper.html` â€” `stepper-standard`, `stepper-invalid`
- **Tabs** â†’ `@components/tabs.html` â€” `tabs-horizontal`, `tabs-with-icon`
- **Typography** â†’ `@components/typography.html` â€” `typography-display`, `typography-body`, `typography-label`


---

## Retrieved Screens & Layout Proportions

| Screen | Device | Dimensions | Canvas Position | Source File |
| :--- | :--- | :--- | :--- | :--- |
| **Vida-AI — Design System** | — | `960 × 1440` | `x: -1060, y: 0` | `DESIGN.md` |
| **Home Dashboard (Desktop)** | Desktop | `1280 × 1024` | `x: 612, y: 0` | `screens/home-dashboard-desktop/HomeDashboardDesktop.html` |
| **Home Dashboard (Mobile)** | Mobile | `390 × 1564` | `x: 1992, y: 0` | `screens/home-dashboard-mobile/HomeDashboardMobile.html` |
| **Food Analysis (Desktop)** | Desktop | `1280 × 1024` | `x: 2482, y: 0` | `screens/food-analysis-desktop/FoodAnalysisDesktop.html` |
| **Food Analysis (Mobile)** | Mobile | `390 × 884` | `x: 0, y: 1764` | `screens/food-analysis-mobile/FoodAnalysisMobile.html` |
| **Food Analysis Results (Desktop)** | Desktop | `1280 × 1084` | `x: 490, y: 1764` | `screens/food-analysis-results-desktop/FoodAnalysisResultsDesktop.html` |
| **Food Analysis Results (Mobile)** | Mobile | `390 × 1002` | `x: 1870, y: 1764` | `screens/food-analysis-results-mobile/FoodAnalysisResultsMobile.html` |

### Desktop & Mobile Layout Architecture
- **Home Dashboard (Desktop `1280×1024`):** 12-column editorial grid (`lg:grid-cols-12`, `max-w-7xl`, `gap-gutter-lg` = `24px`, `p-gutter-xl` = `32px`) split into 3 equal `lg:col-span-4` panels:
  1. Left panel (`bg-pure-white`, `1px solid #D4D4D0`) + contrasting `#111111` bottom social-proof block (`+14K`) and full-width `Get Started` CTA.
  2. Center hero panel (`bg-olive-green` `#66752A`) with oversized editorial headline, `check` emblem, full-bleed `hero_indian_meal.jpg` (`h-80`), and `#283D16` footer with `Explore Now` CTA.
  3. Right panel (`bg-pure-white`) with `Food Analysis` category tabs (`All`, `Meals`, `Packaged Foods`, `Ingredients`), circular `w-48 h-48` featured bowl preview (`w-16 h-16` flanking bowls), serving stepper (`1–10`), and `Analyze Now` CTA.
- **Home Dashboard (Mobile `390×1564`):** Vertical stack (`max-w-md`, `pb-24`) with sticky top header, olive-green hero band (`hero_indian_meal.jpg` `h-64`), Food Analysis quick preview (`w-44 h-44` circular bowl), 2-column feature highlights, `#111111` community strip, and a fixed 5-destination bottom nav (`Home`, `Journal`, `Analyze`, `Insights`, `Profile`).
- **Food Analysis & Results (Desktop `1280px` / Mobile `390px`):** Tabbed input (`tabs-with-icon`) for Barcode Scan, Label Scan, and Meal Description + Sample Meals (`bowl_chicken_rice.jpg`, `bowl_indian_curry.jpg`, `bowl_berry_oats.jpg`), transitioning to Identified Food Items, nutrition summary, and `card-elevated` Ingredient Intelligence cards.

## Image Assets & Placement

| Asset | Dimensions / Role | Placement in Stitch Screens |
| :--- | :--- | :--- |
| `images/hero_indian_meal.jpg` | Full-bleed hero photography (`h-80` desktop / `h-64` mobile) | Center Olive-Green Hero panel (`HomeDashboardDesktop`, `HomeDashboardMobile`) |
| `images/bowl_chicken_rice.jpg` | Circular bowl (`w-48 h-48` desktop / `w-44 h-44` mobile / `w-12 h-12` avatar) | Featured Food Analysis preview, Results header, and community strip |
| `images/bowl_berry_oats.jpg` | Circular bowl (`w-16 h-16` flanking / `w-12 h-12` avatar) | Flanking bowl preview, sample meal card, and community strip |
| `images/bowl_indian_curry.jpg` | Circular bowl (`w-16 h-16` flanking / `w-12 h-12` avatar) | Flanking bowl preview, sample meal card, and community strip |
| `uploads/image-3a5cda.png` | `512 × 384` canvas reference | Visual inspiration upload on Stitch canvas (`x: 0, y: 0`) |
