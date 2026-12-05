# Routes

File-based App Router. Layout: web/app/layout.tsx

- `/` → `web/app/page.tsx` — Intro
- `/login` → `web/app/login/page.tsx` — Phone
- `/login/verify` → `web/app/login/verify/page.tsx` — SMS code
- `/studio` → `web/app/studio/page.tsx` — Topic, quota, history
- `/studio/[id]` → `web/app/studio/[id]/page.tsx` — Search status or report
- `/studio/plans` → `web/app/studio/plans/page.tsx` — Plans and purchases
- `/studio/checkout/[id]` → `web/app/studio/checkout/[id]/page.tsx` — One purchase
