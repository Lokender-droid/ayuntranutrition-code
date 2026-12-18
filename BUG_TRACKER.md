# Bug Tracker

All defects identified during build, automated API/security tests, Playwright 16-viewport responsive runs, and visual screenshot inspection have been resolved and verified.

| ID | Severity | Component / Route | Viewport / Env | Description | Root Cause | Resolution | Status |
|---|---|---|---|---|---|---|---|
| BUG-001 | Medium | `AdminCmsResourcesPage.tsx` | TypeScript build (`tsc -b`) | Type error accessing `item.category` on `CmsItem \| BlogPost` union | Missing type narrowing for `BlogPost` branch | Narrowed union with `(item as BlogPost).category`; verified `tsc -b` passes cleanly | Resolved |
| BUG-002 | Medium | `SplitText.tsx` / Hero H1 | Initial page load (`/` desktop & mobile) | Hero `h1` remained invisible until scroll trigger fired when `whileInView` had `amount: 0.4` | Tall mobile/tablet hero triggered threshold mismatch on mount | Added `immediate` prop on `SplitText` (`animate` on mount) for above-the-fold Hero H1 | Resolved |
| BUG-003 | High | `Header.tsx` | Mobile (`320px`–`375px`) | Brand title `"Ayuntra Nutrition"` collided with Search/Account icons and later truncated to `"Ayuntra N..."` | Fixed `shrink-0` brand wrapper without `flex-1 min-w-0` and long text on `< 640px` | Added `flex-1 min-w-0` container, compact icon sizing, and responsive `"Ayuntra"` mobile label vs `"Ayuntra Nutrition"` on `sm+` | Resolved |
| BUG-004 | Low | `hero-clinical.svg` | All viewports | Bottle label subtext slightly exceeded white label frame width | SVG `font-size: 12` + `letter-spacing: 2` too wide for 156px rect | Adjusted label text sizing (`9.5px` / `16px`) inside SVG `viewBox` | Resolved |
| BUG-005 | Low | `index.html` / `spa-shell.php` | Browser runtime | Missing `/favicon.svg` caused 404 console error during navigation | No favicon asset in `frontend/public/` | Added `frontend/public/favicon.svg` and linked it in `index.html` and `spa-shell.php` | Resolved |
| BUG-006 | Medium | `deploy/build-deploy-package.ps1` | Windows headless shell | `Compress-Archive` threw `HostException` on `Write-Progress` | PowerShell progress buffer error in non-interactive hosts | Switched to `$ProgressPreference = "SilentlyContinue"` and `[System.IO.Compression.ZipFile]::CreateFromDirectory` | Resolved |
