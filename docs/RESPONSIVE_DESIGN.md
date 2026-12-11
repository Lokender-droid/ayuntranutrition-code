# Ayuntra Nutrition — Responsive Design Specification

## 1. Mandatory Viewport Matrix (16 Breakpoints)
Every public page, interactive overlay, and admin CMS module must pass inspection with zero horizontal overflow (`scrollWidth <= innerWidth`), zero clipped text, zero overlapping controls, and intentional mobile-first ergonomics at:
- **Mobile**: `320px`, `360px`, `375px`, `390px`, `414px`, `430px`, `480px`
- **Tablet**: `600px`, `768px`, `820px`, `1024px`
- **Desktop**: `1280px`, `1366px`, `1440px`, `1600px`, `1920px`

## 2. Layout & Typography Scale
- **Root Fluid Typography**: Clamp-based display headings (`clamp(1.875rem, 4vw, 3.75rem)`) so 320px mobile never overflows while 1920px desktop maintains editorial authority.
- **Containers**: `max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12`
- **Touch Targets**: Minimum `44px x 44px` tap targets on mobile buttons, icon actions, quantity steppers, and accordion headers.
- **Grid Breakpoints**:
  - Product Grid: `1 col (320px)` -> `2 cols (375px+ / compact mobile cards or 480px+)` -> `3 cols (768px+)` -> `4 cols (1280px+)`
  - Category Grid: `2 cols (320px+)` -> `3 cols (600px+)` -> `4/6 cols (1024px+)`
  - Admin Tables: Card/stacked summary view on `< 768px`, horizontally scrollable sticky-first-column table on `>= 768px`.

## 3. Component-Level Mobile Ergonomics
- **Announcement Bar**: Single-line truncated or smooth CSS ticker with pause on hover/focus; height `<= 40px`.
- **Header & Navigation**: Sticky compact header (`64px` mobile / `76px` desktop); mobile drawer slides full-height with search trigger, category accordions, account, and wishlist links; desktop mega-menu uses hover + keyboard focus with Escape dismissal.
- **Cart Drawer & Checkout**: Full-screen sheet on mobile (`w-full max-w-md`), sticky bottom checkout CTA bar on product detail and cart views for `< 768px`.
- **Product Gallery**: Swipeable thumbnail carousel on mobile; vertical thumb rail + zoom preview on desktop.
- **Admin Sidebar & Homepage Builder**: Collapsible off-canvas drawer on `< 1024px`; mobile-friendly section reorder arrows alongside drag-and-drop handles.
