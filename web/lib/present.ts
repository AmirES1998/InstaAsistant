import { purchasedCredits, type ReelRow, type SearchRow, type UserRow } from "./db.ts";
import { QUOTA_LIMIT } from "./constants.ts";

export function remainingOf(user: UserRow): number {
  return Math.max(0, QUOTA_LIMIT + purchasedCredits(user.id) - user.searches_used);
}

export function parseJson<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function presentSearch(row: SearchRow, reels?: ReelRow[]) {
  return {
    id: row.id,
    topic: row.topic,
    status: row.status,
    stage: row.stage,
    error: row.error,
    refunded: row.quota_refunded === 1,
    hashtags: parseJson<string[]>(row.hashtags) ?? [],
    brief: parseJson<{ summary: string; patterns: string[] }>(row.brief),
    createdAt: row.created_at,
    tier: row.tier === "paid" ? "paid" : "free",
    reels: reels?.map(presentReel),
  };
}

export function presentReel(row: ReelRow) {
  const analysis = parseJson<{
    hook: string;
    video_format: string;
    why_it_spread: string;
    replicable_pattern: string;
    cta: string;
    source: "video" | "caption";
  }>(row.analysis);
  return {
    id: row.id,
    rank: row.rank,
    url: row.url,
    imageUrl: row.image_name ? `/api/media/${row.search_id}/${row.id}` : null,
    caption: row.caption ?? "",
    title: row.title ?? "",
    owner: row.owner ?? "",
    tag: row.tag ?? "",
    views: row.views,
    likes: row.likes,
    comments: row.comments,
    publishedOn: row.published_on ?? "",
    viralityScore: row.virality_score,
    analysis: analysis
      ? {
          hook: analysis.hook,
          videoFormat: analysis.video_format,
          whyItSpread: analysis.why_it_spread,
          replicablePattern: analysis.replicable_pattern,
          cta: analysis.cta,
          source: analysis.source,
        }
      : null,
  };
}
