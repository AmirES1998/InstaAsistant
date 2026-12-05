import fs from "fs";
import path from "path";
import { findReel } from "@/lib/db.ts";
import { mediaDir } from "@/lib/paths.ts";
import { readSession } from "@/lib/session.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ searchId: string; reelId: string }> },
) {
  const user = await readSession();
  if (!user) return new Response(null, { status: 401 });
  const { searchId, reelId } = await context.params;
  const reel = findReel(searchId, reelId, user.id);
  if (!reel?.image_name || reel.image_name.includes("/") || reel.image_name.includes("..")) {
    return new Response(null, { status: 404 });
  }

  const folder = path.resolve(mediaDir, searchId);
  const file = path.resolve(folder, reel.image_name);
  if (!file.startsWith(folder + path.sep) || !fs.existsSync(file)) {
    return new Response(null, { status: 404 });
  }

  const type = reel.image_name.endsWith(".svg") ? "image/svg+xml" : "image/jpeg";
  const body = fs.readFileSync(file);
  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=86400",
    },
  });
}
