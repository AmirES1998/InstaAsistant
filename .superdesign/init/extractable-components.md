# Extractable components

## TopBar
- Source: `web/components/TopBar.tsx`
- Category: layout
- Description: Account bar with brand, remaining quota, buy credits, and logout.
- Extractable props: quotaLabel (string, default: "")
- Hardcoded: Persian labels, Brand wordmark, links to /studio and /studio/plans

## Brand
- Source: `web/components/Brand.tsx`
- Category: layout
- Description: ReelsGram wordmark.
- Extractable props: href (string, default: "/")
- Product name from `web/lib/brand.ts` with a Persian subtitle.

## ReelCard
- Source: `web/components/ReelCard.tsx`
- Category: basic
- Description: Ranked reel with stats and optional analysis.
- Extractable props: title (string), username (string), score (string)
- Hardcoded: field labels in Persian
