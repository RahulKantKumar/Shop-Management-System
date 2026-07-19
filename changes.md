# Changelog

This file tracks the visual and architectural changes made to the Shop Management System.

## Visual Enhancements

### Input Components (`src/components/ui/input.tsx`, `src/index.css`)
- **Focus Glow Animation:** Replaced standard Tailwind focus rings with a custom, CSS-native three-layer glow animation (inner ring, outer bloom, and diffuse halo) that pulses gently (`input-glow-pulse`) while focused.
- **Error State Animation:** Implemented a matching red pulse animation (`input-error-pulse`) for validation error states (`aria-invalid="true"`).
- **Resting & Hover States:** Improved the resting state with a subtle inset depth shadow and added a warm border hint on hover to make the inputs feel more alive.
- **Background Tint:** Added a subtle warm golden tint to the background color when the field is active.
- **Dimensions & Typography:** Refined overall dimensions (rounded-lg, h-11, px-3.5) for a cleaner, modern look, and improved placeholder opacity for better readability. Removed conflicting static Tailwind ring classes.

### Global Aesthetics (`src/index.css`, `src/components/layout/AppShell.tsx`, `src/pages/Home.tsx`)
- **Premium Grain Texture:** Added a `.bg-grain` CSS utility that renders a faint, overlay-blended SVG noise texture across the entire app background (`AppShell.tsx`). This breaks up flat colours and gives the interface a tactile, high-end feel.
- **Glassmorphism Panels:** Created a new `.glass-panel` utility with `backdrop-filter: blur(16px)` and semi-transparent backgrounds. Upgraded the main dashboard cards (Analytics, Top Products, Recent Bills) in `Home.tsx` to use this class instead of flat, solid colors.
- **Animated Button Shimmer:** Implemented a new `.shine-effect` CSS animation that sweeps a glossy highlight across buttons. Applied this to the primary default `Button` variant, making primary actions feel highly interactive.
- **Micro-Interactions:** Added subtle hover states to dashboard cards, revealing a soft, blurred glow (yellow for Analytics, emerald for Top Products) behind the glass panels when hovered, adding depth and interactivity.
