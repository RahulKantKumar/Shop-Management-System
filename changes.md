# Changelog

This file tracks the visual and architectural changes made to the Shop Management System.

## Visual Enhancements

### Input Components (`src/components/ui/input.tsx`, `src/index.css`)
- **Focus Glow Animation:** Replaced standard Tailwind focus rings with a custom, CSS-native three-layer glow animation (inner ring, outer bloom, and diffuse halo) that pulses gently (`input-glow-pulse`) while focused.
- **Error State Animation:** Implemented a matching red pulse animation (`input-error-pulse`) for validation error states (`aria-invalid="true"`).
- **Resting & Hover States:** Improved the resting state with a subtle inset depth shadow and added a warm border hint on hover to make the inputs feel more alive.
- **Background Tint:** Added a subtle warm golden tint to the background color when the field is active.
- **Dimensions & Typography:** Refined overall dimensions (rounded-lg, h-11, px-3.5) for a cleaner, modern look, and improved placeholder opacity for better readability. Removed conflicting static Tailwind ring classes.
- **Focus Transition Fix:** Fixed black border flash during focus by setting base ring color to `ring-primary/0` and scoping transitions to `border-color,box-shadow`.

### Premium Visual Overhaul — All Components

#### Tailwind Config (`tailwind.config.ts`)
- Added 6 custom keyframe animations: `glow-pulse`, `float`, `shimmer`, `fade-in`, `slide-up`, `scale-in`
- Registered as first-class Tailwind animation utilities (`animate-glow-pulse`, `animate-float`, etc.)
- Added `success` color token for consistent success state styling

#### Sidebar (`src/components/layout/Sidebar.tsx`)
- **Rounded-2xl** nav items for softer feel
- **hover:translate-x-1** micro-shift on inactive items
- **Glowing active indicator** — wider yellow pill with `shadow-[0_0_12px_2px_hsl(var(--primary)/0.5)]`
- **Active icon glow** — `drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]`
- Increased spacing (`p-4 lg:p-5`) for more breathing room
- Bottom shop card with warm `border-t-primary/30` accent and hover state

#### TopBar (`src/components/layout/TopBar.tsx`)
- **Logo hover:scale-105** interactive feedback
- **Title text shadow** — `[text-shadow:0_0_20px_hsl(var(--primary)/0.3)]`
- **Bell hover:rotate-12** swing animation
- **Badge animate-bounce** for attention
- **Color-coded window controls** — green minimize, blue maximize, red close
- **Thicker bottom glow** — `h-[3px]` with shadow

#### Home Dashboard (`src/pages/Home.tsx`)
- **animate-fade-in** entrance on hero section and cards
- **animate-float** on decorative blobs
- **Staggered animate-slide-up** on stat cards with `animationDelay`
- **hover:scale-[1.02]** + warm glow shadow on stat cards
- **TrendingUp icon** fades in on stat card hover
- **tabular-nums font-[Space_Grotesk]** on all currency values
- **Analytics cards** — hover shadow glow + decorative blur orbs
- **Bar chart** — `hover:brightness-110` interactivity
- **Top products** — gradient rank badges, hover:translate-x-0.5 micro-shift
- **Bill rows** — gradient hover sweep, customer name turns primary on hover, amount scales up on hover

#### Inventory Page (`src/pages/Inventory.tsx`)
- **Stat cards** — `hover:-translate-y-1 hover:shadow-lg`, primary stat gets golden glow, warn stat gets `animate-pulse`
- **Form** — `hover:shadow-lg` container, `active:scale-95` on submit button
- **Table header** — `sticky top-0 z-10` for persistent header
- **Table rows** — gradient hover sweep, gradient highlight for editing row with `ring-1 ring-primary/20`
- **Quantity badges** — `hover:scale-110` micro-pop

#### Button Component (`src/components/ui/button.tsx`)
- **rounded-lg** everywhere (was rounded-md)
- **active:scale-[0.97]** press effect on all variants
- **hover:shadow-[0_0_20px]** warm glow on default variant
- **hover:shadow-sm** depth on outline variant
- **hover:bg-accent/80** stronger ghost hover

#### Card Component (`src/components/ui/card.tsx`)
- **rounded-xl** (was rounded-lg)
- **overflow-hidden** for clean content clipping
- **hover:shadow-lg transition-shadow** for depth on hover

#### MobileNav (`src/components/layout/MobileNav.tsx`)
- **Active icon glow** — `drop-shadow-[0_0_6px_hsl(var(--primary)/0.4)]`
- **Active label** — `font-semibold text-primary`
- **Safe area** — `pb-[env(safe-area-inset-bottom)]` for iPhone notch
- **Top border** — `border-t-primary/30` warm accent
- **Elevated shadow** — `shadow-[0_-4px_20px]`

#### AppShell (`src/components/layout/AppShell.tsx`)
- **animate-fade-in** on page content for smooth entrance
- **Accent bar** — wider (w-28), thicker (h-[3px]), glowing (`shadow-[0_0_12px_2px]`)
