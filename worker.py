import json
import os
import sqlite3
import sys
import time
import traceback
import uuid
from datetime import datetime, timezone

import requests

from poc import HashtagExpansionError, ScrapeError, expand_hashtags, run_search

ROOT = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("INSTA_DB") or os.path.join(ROOT, "data", "app.db")
MEDIA_ROOT = os.environ.get("INSTA_MEDIA") or os.path.join(ROOT, "data", "media")
LOG_DIR = os.environ.get("INSTA_LOG_DIR") or os.path.join(os.path.dirname(DB_PATH), "logs")
MAX_LOG_BYTES = 10 * 1024 * 1024


def log_json(level: str, event: str, message: str, **meta: object) -> None:
    record: dict[str, object] = {
        "ts": now(),
        "level": level,
        "service": "worker",
        "event": event,
        "message": message,
    }
    if meta:
        record["meta"] = meta
    line = json.dumps(record, ensure_ascii=False, default=str)
    try:
        os.makedirs(LOG_DIR, exist_ok=True)
        log_file = os.path.join(LOG_DIR, "worker.jsonl")
        if os.path.exists(log_file) and os.path.getsize(log_file) >= MAX_LOG_BYTES:
            backup = f"{log_file}.1"
            if os.path.exists(backup):
                os.remove(backup)
            os.rename(log_file, backup)
        with open(log_file, "a", encoding="utf-8") as fh:
            fh.write(line + "\n")
    except Exception:
        pass
    stream = sys.stderr if level == "error" else sys.stdout
    try:
        print(line, file=stream, flush=True)
    except Exception:
        pass


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


FREE_ANALYSIS_LIMIT = 6


def connect() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    con = sqlite3.connect(DB_PATH, timeout=5)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA busy_timeout=5000")
    columns = {row[1] for row in con.execute("PRAGMA table_info(searches)")}
    if columns and "tier" not in columns:
        con.execute("ALTER TABLE searches ADD COLUMN tier TEXT NOT NULL DEFAULT 'free'")
    return con


def set_stage(search_id: str, stage: str) -> None:
    with connect() as con:
        con.execute(
            """
            UPDATE searches
            SET status = 'running', stage = ?, updated_at = ?
            WHERE id = ? AND status IN ('queued', 'running')
            """,
            (stage, now(), search_id),
        )
    log_json("info", "worker.stage", f"Search moved to stage {stage}", search_id=search_id, stage=stage)


def fail(search_id: str, message: str, refund: bool) -> None:
    with connect() as con:
        con.execute("BEGIN IMMEDIATE")
        row = con.execute(
            "SELECT user_id, status, quota_refunded FROM searches WHERE id = ?",
            (search_id,),
        ).fetchone()
        if row is None or row["status"] in ("succeeded", "failed"):
            con.rollback()
            return
        if refund and row["quota_refunded"] == 0:
            con.execute(
                """
                UPDATE users
                SET searches_used = searches_used - 1
                WHERE id = ? AND searches_used > 0
                """,
                (row["user_id"],),
            )
            con.execute(
                """
                UPDATE searches
                SET status = 'failed', error = ?, quota_refunded = 1, updated_at = ?
                WHERE id = ?
                """,
                (message, now(), search_id),
            )
        else:
            con.execute(
                """
                UPDATE searches
                SET status = 'failed', error = ?, updated_at = ?
                WHERE id = ?
                """,
                (message, now(), search_id),
            )
        con.commit()


def write_fixture_cover(search_id: str, reel_id: str, label: str) -> str:
    folder = os.path.join(MEDIA_ROOT, search_id)
    os.makedirs(folder, exist_ok=True)
    name = f"{reel_id}.svg"
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
<rect width="800" height="1000" fill="#eceae4"/>
<text x="400" y="500" text-anchor="middle" fill="#1c1917" font-size="42" font-family="Tahoma, sans-serif">{label}</text>
</svg>"""
    with open(os.path.join(folder, name), "w", encoding="utf-8") as handle:
        handle.write(svg)
    return name


def save_remote_image(search_id: str, reel_id: str, url: str) -> str | None:
    if not url:
        return None
    folder = os.path.join(MEDIA_ROOT, search_id)
    os.makedirs(folder, exist_ok=True)
    name = f"{reel_id}.jpg"
    dest = os.path.join(folder, name)
    try:
        with requests.get(url, timeout=20, stream=True) as resp:
            resp.raise_for_status()
            total = 0
            with open(dest, "wb") as handle:
                for chunk in resp.iter_content(chunk_size=64 * 1024):
                    if not chunk:
                        continue
                    total += len(chunk)
                    if total > 5 * 1024 * 1024:
                        raise RuntimeError("image too large")
                    handle.write(chunk)
        return name
    except Exception:
        if os.path.exists(dest):
            os.remove(dest)
        return None


def fixture_beat(stage: str) -> None:
    delay = float(os.environ.get("FIXTURE_DELAY_MS") or "0") / 1000
    if delay:
        time.sleep(delay)
    if (os.environ.get("FIXTURE_FAIL") or "") != stage:
        return
    if stage == "hashtags":
        raise HashtagExpansionError("fixture")
    raise ScrapeError("fixture")


def stored_hashtags(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return []
    if not isinstance(data, list):
        return []
    return [str(tag).strip() for tag in data if str(tag).strip()]


def hold_for_review(search_id: str, hashtags: list[str]) -> None:
    with connect() as con:
        con.execute(
            """
            UPDATE searches
            SET status = 'review', stage = 'hashtags', hashtags = ?, updated_at = ?
            WHERE id = ? AND status IN ('queued', 'running')
            """,
            (json.dumps(hashtags, ensure_ascii=False), now(), search_id),
        )


def fixture_result(search_id: str, topic: str, hashtags: list[str]) -> dict:
    for stage in ("scrape", "rank", "analyze"):
        set_stage(search_id, stage)
        fixture_beat(stage)
    primary = hashtags[0]
    secondary = hashtags[1] if len(hashtags) > 1 else primary
    return {
        "hashtags": hashtags,
        "brief": {
            "summary": f"در «{topic}» ریلزهایی جلو هستند که محصول را در سه ثانیه اول، بدون مقدمه، نشان می‌دهند.",
            "patterns": [
                "نمای نزدیک از نتیجه، قبل از معرفی",
                "متن کوتاه روی تصویر به‌جای نریشن طولانی",
                "دعوت به ذخیره کردن برای خرید بعدی",
            ],
        },
        "reels": [
            {
                "url": "https://www.instagram.com/reel/fixture-one/",
                "image": "",
                "caption": "سه ثانیه اول فقط محصول است. متن دعوت به ذخیره زیر آن می‌آید.",
                "title": "نمونه اول",
                "owner": "studio.sample",
                "tag": f"#{primary}",
                "views": 184000,
                "likes": 6200,
                "comments": 410,
                "timestamp": "2026-11-18",
                "virality_score": 920.4,
                "analysis": {
                    "hook": "محصول از بالا و بدون چهره در همان شروع دیده می‌شود.",
                    "video_format": "نمای نزدیک محصول با متن کوتاه",
                    "why_it_spread": "بازدید نسبت به عمر پست بالا است و کپشن یک عمل مشخص می‌خواهد.",
                    "replicable_pattern": "نتیجه را قبل از معرفی نشان بدهید و ذخیره را مستقیم بخواهید.",
                    "cta": "ذخیره برای خرید بعدی",
                    "source": "video",
                },
                "cover_label": "۱",
            },
            {
                "url": "https://www.instagram.com/reel/fixture-two/",
                "image": "",
                "caption": "مقایسه دو حالت در یک قاب. سوال آخر کپشن کامنت می‌گیرد.",
                "title": "نمونه دوم",
                "owner": "atelier.sample",
                "tag": f"#{secondary}",
                "views": 96000,
                "likes": 2400,
                "comments": 860,
                "timestamp": "2026-11-12",
                "virality_score": 410.2,
                "analysis": {
                    "hook": "سوال روی تصویر است و جواب تا آخر ویدیو عقب می‌افتد.",
                    "video_format": "مقایسه در یک قاب",
                    "why_it_spread": "نسبت نظر به بازدید بالاست؛ سوال، مکث را طولانی می‌کند.",
                    "replicable_pattern": "دو گزینه را کنار هم بگذارید و انتخاب را به مخاطب بسپارید.",
                    "cta": "سوال انتهای کپشن",
                    "source": "video",
                },
                "cover_label": "۲",
            },
            {
                "url": "https://www.instagram.com/reel/fixture-three/",
                "image": "",
                "caption": "پشت‌صحنه کوتاه ساخت. تحلیل این مورد فقط از روی متن است.",
                "title": "نمونه سوم",
                "owner": "bench.sample",
                "tag": f"#{primary}",
                "views": 42000,
                "likes": 980,
                "comments": 70,
                "timestamp": "2026-11-02",
                "virality_score": 120.0,
                "analysis": {
                    "hook": "کپشن با نتیجه شروع می‌شود، نه با سلام.",
                    "video_format": "پشت‌صحنه کوتاه",
                    "why_it_spread": "بازدید هنوز قابل توجه است اما سرعت رشد از دو مورد اول کمتر است.",
                    "replicable_pattern": "فرآیند را در چند برش کوتاه نشان بدهید و نتیجه را اول بگویید.",
                    "cta": "دعوت روشنی در متن نیست",
                    "source": "caption",
                },
                "cover_label": "۳",
            },
            {
                "url": "https://www.instagram.com/reel/fixture-four/",
                "image": "",
                "caption": "معرفی ساده خدمات. این ریلز پایین‌تر از آستانه تحلیل ویدیو است.",
                "title": "نمونه چهارم",
                "owner": "desk.sample",
                "tag": f"#{secondary}",
                "views": 12000,
                "likes": 300,
                "comments": 18,
                "timestamp": "2026-10-28",
                "virality_score": 40.5,
                "analysis": None,
                "cover_label": "۴",
            },
        ],
    }


def persist(search_id: str, result: dict, fixture: bool) -> None:
    prepared = []
    for reel in result["reels"]:
        reel_id = str(uuid.uuid4())
        if fixture:
            image_name = write_fixture_cover(
                search_id, reel_id, str(reel.get("cover_label") or "")
            )
        else:
            image_name = save_remote_image(search_id, reel_id, reel.get("image") or "")
        prepared.append((reel_id, image_name, reel))

    with connect() as con:
        con.execute("BEGIN IMMEDIATE")
        con.execute(
            """
            UPDATE searches
            SET status = 'succeeded', stage = 'done', hashtags = ?, brief = ?,
                error = NULL, updated_at = ?
            WHERE id = ?
            """,
            (
                json.dumps(result.get("hashtags") or [], ensure_ascii=False),
                json.dumps(result.get("brief"), ensure_ascii=False)
                if result.get("brief")
                else None,
                now(),
                search_id,
            ),
        )
        for rank, (reel_id, image_name, reel) in enumerate(prepared, start=1):
            analysis = reel.get("analysis")
            con.execute(
                """
                INSERT INTO reels (
                  id, search_id, rank, url, image_name, caption, title, owner, tag,
                  views, likes, comments, published_on, virality_score, analysis
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    reel_id,
                    search_id,
                    rank,
                    reel.get("url") or "",
                    image_name,
                    reel.get("caption") or "",
                    reel.get("title") or "",
                    reel.get("owner") or "",
                    reel.get("tag") or "",
                    int(reel.get("views") or 0),
                    int(reel.get("likes") or 0),
                    int(reel.get("comments") or 0),
                    reel.get("timestamp") or "",
                    float(reel.get("virality_score") or 0),
                    json.dumps(analysis, ensure_ascii=False) if analysis else None,
                ),
            )
        con.commit()


def current_stage(search_id: str) -> str:
    with connect() as con:
        row = con.execute("SELECT stage FROM searches WHERE id = ?", (search_id,)).fetchone()
    return (row["stage"] if row else "") or ""


def recover() -> int:
    # shortcut: only systemd ExecStartPre calls this, before next is listening
    with connect() as con:
        exists = con.execute(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'searches'"
        ).fetchone()
        if exists is None:
            print("recovered 0")
            return 0
        rows = con.execute(
            "SELECT id, stage FROM searches WHERE status IN ('queued', 'running')"
        ).fetchall()
    for row in rows:
        stage = row["stage"] or ""
        refund = stage in ("", "queued", "hashtags")
        message = "سرور ری‌استارت شد و پردازش ناتمام ماند."
        if refund:
            message += " سهمیه این جستجو برگردانده شد."
        fail(row["id"], message, refund)
    log_json("warn" if rows else "info", "worker.recover", f"Recovered {len(rows)} interrupted searches", count=len(rows))
    print(f"recovered {len(rows)}")
    return 0


def main() -> int:
    if len(sys.argv) == 2 and sys.argv[1] == "--recover":
        return recover()
    if len(sys.argv) != 2:
        print("usage: worker.py <search-id>", file=sys.stderr)
        return 2
    search_id = sys.argv[1]
    with connect() as con:
        row = con.execute(
            "SELECT topic, status, tier, hashtags FROM searches WHERE id = ?", (search_id,)
        ).fetchone()
    if row is None:
        print("search not found", file=sys.stderr)
        return 1
    if row["status"] in ("succeeded", "failed", "review"):
        return 0

    fixture = os.environ.get("PIPELINE_MODE") == "fixture"
    tags = stored_hashtags(row["hashtags"])
    started_at = time.monotonic()
    log_json(
        "info",
        "worker.start",
        f"Started worker for search {search_id}",
        search_id=search_id,
        topic=row["topic"],
        tier=row["tier"],
        has_tags=bool(tags),
        fixture=fixture,
    )
    try:
        if not tags:
            set_stage(search_id, "hashtags")
            if fixture:
                fixture_beat("hashtags")
                tags = ["ترند", "محتوا"]
            else:
                tags = expand_hashtags(row["topic"])
            hold_for_review(search_id, tags)
            log_json(
                "info",
                "worker.review",
                f"Hashtags ready for review ({len(tags)})",
                search_id=search_id,
                tags=tags,
                duration_ms=int((time.monotonic() - started_at) * 1000),
            )
            return 0
        if fixture:
            result = fixture_result(search_id, row["topic"], tags)
        else:
            result = run_search(
                row["topic"],
                on_stage=lambda stage: set_stage(search_id, stage),
                analyze_top=FREE_ANALYSIS_LIMIT,
                hashtags=tags,
            )
        persist(search_id, result, fixture)
        log_json(
            "info",
            "worker.finish",
            f"Completed search {search_id}",
            search_id=search_id,
            duration_ms=int((time.monotonic() - started_at) * 1000),
        )
        return 0
    except HashtagExpansionError as exc:
        traceback.print_exc()
        log_json(
            "error",
            "worker.error",
            "Hashtag expansion failed",
            search_id=search_id,
            error=str(exc),
            duration_ms=int((time.monotonic() - started_at) * 1000),
        )
        fail(search_id, "ساخت هشتگ انجام نشد. سهمیه این جستجو برگردانده شد.", True)
        return 0
    except ScrapeError as exc:
        log_json(
            "error",
            "worker.error",
            "Instagram scrape failed",
            search_id=search_id,
            error=str(exc),
            duration_ms=int((time.monotonic() - started_at) * 1000),
        )
        fail(search_id, "دریافت ریلز از اینستاگرام انجام نشد.", False)
        return 0
    except Exception as exc:
        traceback.print_exc()
        log_json(
            "error",
            "worker.error",
            "Unhandled worker exception",
            search_id=search_id,
            error=str(exc),
            traceback=traceback.format_exc(limit=5),
            duration_ms=int((time.monotonic() - started_at) * 1000),
        )
        refund = current_stage(search_id) in ("", "queued", "hashtags")
        message = "پردازش این جستجو انجام نشد."
        if refund:
            message += " سهمیه این جستجو برگردانده شد."
        fail(search_id, message, refund)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
