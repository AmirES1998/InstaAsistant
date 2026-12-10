const TAG = /^[\p{L}\p{N}_]{2,40}$/u;

export function cleanHashtags(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > 5) return null;
  const tags: string[] = [];
  for (const item of input) {
    const tag = String(item ?? "").trim().replace(/^#+/u, "");
    if (!TAG.test(tag) || tags.includes(tag)) return null;
    tags.push(tag);
  }
  return tags;
}
