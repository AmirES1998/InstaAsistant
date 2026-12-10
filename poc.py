from concurrent.futures import ThreadPoolExecutor
import html
import os
import threading
from datetime import datetime, timezone
from typing import Callable, List
import requests
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
from apify_client import ApifyClient
from rich.console import Console

console = Console()


def _load_env(path: str | None = None) -> None:
    path = path or os.path.join(os.path.dirname(__file__) or ".", ".env")
    if not os.path.isfile(path):
        return
    with open(path) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("'\""))


_load_env()

# Lite first: higher quota, so a blocked model fails fast and the next one answers.
_SAVED_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.5-pro",
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
    "gemini-omni-flash-preview",
    "gemini-4-argon",
    "gemini-4-carbon",
    "gemini-4-hydrogen",
    "gemma-4-26b-a4b-it",
    "gemma-4-31b-it",
]
_SKIP_MODEL = ("embedding", "image", "imagen", "banana", "deep-research", "antigravity")


def _usable_model(name: str) -> bool:
    n = name.removeprefix("models/").lower()
    return bool(n) and not any(part in n for part in _SKIP_MODEL)


def _rank_models(names: list[str]) -> list[str]:
    def key(name: str) -> tuple[int, str]:
        n = name.lower()
        if "lite" in n:
            tier = 0
        elif "flash" in n:
            tier = 1
        elif "gemma" in n:
            tier = 2
        else:
            tier = 3
        return (tier, n)

    return sorted(
        {n.removeprefix("models/") for n in names if _usable_model(n)}, key=key
    )


MODELS = _rank_models(_SAVED_MODELS)
assert MODELS[0] == "gemini-2.5-flash-lite"
assert "gemini-embedding-001" not in MODELS
assert not _usable_model("gemini-2.5-flash-image")


def _model_blocked(exc: BaseException) -> bool:
    code = getattr(exc, "code", None)
    if code in (403, 404, 429, 503):
        return True
    return str(getattr(exc, "status", "") or "").upper() in {
        "RESOURCE_EXHAUSTED",
        "PERMISSION_DENIED",
        "NOT_FOUND",
        "UNAVAILABLE",
    }


assert _model_blocked(type("E", (), {"code": 429, "status": "RESOURCE_EXHAUSTED"})())
assert _model_blocked(type("E", (), {"code": 403, "status": "Forbidden"})())
assert _model_blocked(type("E", (), {"code": 503, "status": "UNAVAILABLE"})())
assert not _model_blocked(type("E", (), {"code": 400, "status": "INVALID_ARGUMENT"})())


def _key_dead(exc: BaseException) -> bool:
    code = getattr(exc, "code", None)
    if code == 401:
        return True
    return str(getattr(exc, "status", "") or "").upper() == "UNAUTHENTICATED"


def _parse_keys(*parts: str) -> list[str]:
    seen: list[str] = []
    for part in parts:
        for key in part.replace("\n", ",").split(","):
            key = key.strip()
            if key and key not in seen:
                seen.append(key)
    return seen


def _gemini_keys() -> list[str]:
    return _parse_keys(os.getenv("GEMINI_API_KEY") or "", os.getenv("GEMINI_API_KEYS") or "")


def _apify_tokens() -> list[str]:
    return _parse_keys(os.getenv("APIFY_API_TOKEN") or "", os.getenv("APIFY_API_TOKENS") or "")


def _apify_key_blocked(exc: BaseException) -> bool:
    status = getattr(exc, "status_code", None)
    if not isinstance(status, int):
        status = getattr(exc, "code", None)
    return status in (401, 402, 403, 429)


assert _apify_key_blocked(type("E", (), {"status_code": 402})())
assert _apify_key_blocked(type("E", (), {"status_code": 429})())
assert not _apify_key_blocked(type("E", (), {"status_code": 400})())


assert _parse_keys("a", "b, a, c") == ["a", "b", "c"]
assert _parse_keys("", "k1,k2") == ["k1", "k2"]
assert _key_dead(type("E", (), {"code": 401, "status": "UNAUTHENTICATED"})())
assert not _key_dead(type("E", (), {"code": 429, "status": "RESOURCE_EXHAUSTED"})())


def _video_url(item: dict) -> str:
    return item.get("videoUrl") or item.get("video_url") or ""


def _is_listable_post(item: dict) -> bool:
    return bool(item.get("url") or item.get("shortCode"))


def _post_url(item: dict) -> str:
    if item.get("url"):
        return item["url"]
    short = item.get("shortCode") or ""
    if not short:
        return ""
    is_reel = bool(_video_url(item)) or item.get("type") in {"Video", "Reel"}
    kind = "reel" if is_reel else "p"
    return f"https://www.instagram.com/{kind}/{short}/"


assert _is_listable_post({"url": "https://www.instagram.com/p/abc/", "type": "Image"})
assert not _is_listable_post({"type": "Image"})
assert _post_url({"shortCode": "abc", "type": "Image"}) == "https://www.instagram.com/p/abc/"

# ==========================================
# 1. Data Models (Pydantic Schemas for AI)
# ==========================================


class SearchQueries(BaseModel):
    hashtags: List[str] = Field(
        description="لیست ۵ هشتگ بسیار مرتبط و پربازدید اینستاگرام (بدون علامت #)"
    )
    niche_keywords: List[str] = Field(description="کلیدواژه‌های تخصصی مرتبط برای جستجو")


class ReelAnalysis(BaseModel):
    hook: str = Field(description="قلاب سه ثانیه اول، یک جمله")
    video_format: str = Field(description="قالب تصویر در چند کلمه")
    why_it_spread: str = Field(description="دلیل دیده شدن، حداکثر دو جمله")
    replicable_pattern: str = Field(description="الگوی قابل تکرار برای پیج همین حوزه، حداکثر دو جمله")
    cta: str = Field(description="دعوت به اقدام، یا اینکه دعوت روشنی نیست")


class NicheBrief(BaseModel):
    summary: str = Field(description="جمع‌بندی دو جمله‌ای از الگوی ترند این حوزه")
    patterns: List[str] = Field(description="دقیقا سه الگوی کوتاه و مشخص")


class HashtagExpansionError(RuntimeError):
    """گسترش هشتگ قبل از هزینه Apify شکست خورده است."""


class ScrapeError(RuntimeError):
    """استخراج ریلز بعد از شروع Apify شکست خورده است."""


_VIDEO_LIMIT = 15 * 1024 * 1024
_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}


# ==========================================
# 2. Core Pipeline Class
# ==========================================


class InstagramTrendHunterPoC:
    def __init__(self):
        self.gemini_keys = _gemini_keys()
        self.apify_tokens = _apify_tokens()

        if not self.gemini_keys or not self.apify_tokens:
            raise ValueError(
                "لطفاً GEMINI_API_KEY یا GEMINI_API_KEYS و APIFY_API_TOKEN یا APIFY_API_TOKENS را تنظیم کنید."
            )

        self._key_i = 0
        self._apify_i = 0
        self._lock = threading.Lock()
        self.ai_client = genai.Client(api_key=self.gemini_keys[0])
        self.apify_client = ApifyClient(self.apify_tokens[0])
        self.models = self._models_for_key()

    def _use_key(self, index: int) -> None:
        self._key_i = index
        self.ai_client = genai.Client(api_key=self.gemini_keys[index])
        self.models = self._models_for_key()

    def _models_for_key(self) -> list[str]:
        found: list[str] = []
        try:
            for model in self.ai_client.models.list():
                actions = set(model.supported_actions or [])
                if actions and "generateContent" not in actions:
                    continue
                name = (model.name or "").removeprefix("models/")
                if _usable_model(name):
                    found.append(name)
        except Exception as exc:
            console.print(
                f"[yellow]لیست مدل‌ها از API خوانده نشد ({getattr(exc, 'code', type(exc).__name__)}). "
                f"{len(MODELS)} مدل ذخیره‌شده استفاده می‌شود.[/yellow]"
            )
            return list(MODELS)
        ranked = _rank_models(found)
        if not ranked:
            return list(MODELS)
        console.print(
            f"[green]{len(ranked)} مدل قابل تولید متن از کلید خوانده شد.[/green]"
        )
        return ranked

    def _generate(self, contents, config):
        last: BaseException | None = None
        while True:
            with self._lock:
                if not self.models:
                    nxt_key = self._key_i + 1
                    if nxt_key >= len(self.gemini_keys):
                        break
                    console.print(
                        f"[yellow]کلید {self._key_i + 1} پاسخی نداد. سوییچ به کلید {nxt_key + 1} از {len(self.gemini_keys)}[/yellow]"
                    )
                    self._use_key(nxt_key)
                if not self.models:
                    continue
                key_i = self._key_i
                client = self.ai_client
                model = self.models[0]

            try:
                return client.models.generate_content(
                    model=model, contents=contents, config=config
                )
            except Exception as exc:
                if not _model_blocked(exc) and not _key_dead(exc):
                    raise
                last = exc
                with self._lock:
                    if self._key_i != key_i:
                        continue
                    if _key_dead(exc):
                        self.models.clear()
                        console.print(
                            f"[yellow]کلید {self._key_i + 1} رد شد ({getattr(exc, 'code', '?')}).[/yellow]"
                        )
                    elif self.models and self.models[0] == model:
                        self.models.pop(0)
                        nxt = self.models[0] if self.models else "—"
                        console.print(
                            f"[yellow]مدل {model} مسدود است ({getattr(exc, 'code', '?')}). سوییچ به {nxt}[/yellow]"
                        )
        raise last if last else RuntimeError("هیچ مدلی تنظیم نشده")

    def expand_topic_to_hashtags(self, topic: str, count: int = 3) -> List[str]:
        """تبدیل تاپیک کاربر به هشتگ‌های هدفمند اینستاگرام توسط LLM"""
        console.print(
            f"[bold cyan]۱. در حال تبدیل تاپیک '{topic}' به هشتگ‌های بهینه...[/bold cyan]"
        )

        prompt = f"""
        شما یک استراتژیست محتوای اینستاگرام هستید. 
        برای تاپیک «{topic}»، بهترین هشتگ‌هایی که در حال حاضر ریلزهای وایرال در آن دسته‌بندی قرار می‌گیرند را استخراج کن.
        اگر تاپیک فارسی است، هشتگ‌های فارسی پرکاربرد در اینستاگرام ایران و اگر انگلیسی است، هشتگ‌های 글로벌 بده.
        """

        response = self._generate(
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=SearchQueries,
                temperature=0.3,
            ),
        )
        queries: SearchQueries = response.parsed
        selected_hashtags = [
            h.replace("#", "").strip() for h in queries.hashtags[:count]
        ]
        console.print(f"[green]هشتگ‌های انتخاب شده:[/green] {selected_hashtags}")
        return selected_hashtags

    def scrape_reels_by_hashtags(
        self, hashtags: List[str], limit_per_tag: int = 15
    ) -> List[dict]:
        """استخراج ریلزها از اینستاگرام بدون نیاز به اکانت و پروکسی با استفاده از Apify"""
        console.print(
            f"[bold cyan]۲. در حال استخراج ریلزها از اینستاگرام برای هشتگ‌ها...[/bold cyan]"
        )

        run_input = {
            "hashtags": hashtags,
            "resultsLimit": limit_per_tag,
            "resultsType": "reels",  # تمرکز فقط روی ریلزها
        }

        # اجرای اکتور رسمی Instagram Hashtag Scraper
        last: BaseException | None = None
        run = None
        while True:
            try:
                run = self.apify_client.actor("apify/instagram-hashtag-scraper").call(
                    run_input=run_input
                )
            except Exception as exc:
                if not _apify_key_blocked(exc):
                    raise
                last = exc
                run = None
            if run is not None:
                break
            # shortcut: call که None برگرداند یعنی پاسخی نیامده؛ اگر اجرا هنوز زنده باشد توکن بعدی اجرای دوم می‌سازد.
            nxt = self._apify_i + 1
            if nxt >= len(self.apify_tokens):
                if last:
                    raise last
                console.print("[red]اجرای Apify نتیجه‌ای برنگرداند.[/red]")
                return []
            console.print(
                f"[yellow]توکن Apify {self._apify_i + 1} پاسخی نداد. سوییچ به توکن {nxt + 1} از {len(self.apify_tokens)}[/yellow]"
            )
            self._apify_i = nxt
            self.apify_client = ApifyClient(self.apify_tokens[nxt])

        raw_items = list(
            self.apify_client.dataset(run.default_dataset_id).iterate_items()
        )
        console.print(f"[green]{len(raw_items)} پست استخراج شد.[/green]")
        return raw_items

    def rank_viral_reels(
        self, raw_reels: List[dict], top_n: int | None = None
    ) -> List[dict]:
        """موتور امتیازدهی وایرالیتی بر اساس سرعت رشد (Velocity) و نرخ تعامل"""
        console.print(
            "[bold cyan]۳. در حال محاسبه Virality Score و فیلتر کردن بهترین‌ها...[/bold cyan]"
        )

        scored_reels = []
        now = datetime.now(timezone.utc)

        for item in raw_reels:
            if not _is_listable_post(item):
                continue
            video_url = _video_url(item)

            views = item.get("videoPlayCount") or item.get("videoViewCount") or 0
            likes = item.get("likesCount") or 0
            comments = item.get("commentsCount") or 0

            # تبدیل تاریخ انتشار
            timestamp_str = item.get("timestamp")
            if timestamp_str:
                taken_at = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
                hours_age = max((now - taken_at).total_seconds() / 3600, 1.0)
            else:
                hours_age = 168.0  # پیش‌فرض ۱ هفته اگر تاریخ نبود

            # فرمول امتیاز وایرالیتی: ترکیب وزنی تعاملات تقسیم بر فاکتور زمان (Time Decay)
            # لایک ضریب ۱۰ و کامنت ضریب ۲۵ دارد (به عنوان پراکسی برای سیو و شیر)
            weighted_engagement = views + (likes * 10) + (comments * 25)
            virality_velocity = weighted_engagement / (hours_age**1.15)

            tags = item.get("hashtags") or []
            scored_reels.append(
                {
                    "url": _post_url(item),
                    "image": item.get("displayUrl") or "",
                    "video_url": video_url,
                    "caption": item.get("caption") or "",
                    "title": item.get("ownerFullName")
                    or item.get("ownerUsername")
                    or "",
                    "owner": item.get("ownerUsername") or "",
                    "tag": f"#{tags[0]}" if tags else "",
                    "views": views,
                    "likes": likes,
                    "comments": comments,
                    "timestamp": (timestamp_str or "")[:10],
                    "virality_score": round(virality_velocity, 2),
                }
            )

        ranked = sorted(scored_reels, key=lambda x: x["virality_score"], reverse=True)
        return ranked if top_n is None else ranked[:top_n]

    def analyze_reel(self, topic: str, reel: dict) -> dict | None:
        """تحلیل چندوجهی ویدیو؛ اگر فایل در دسترس نباشد از کپشن استفاده می‌شود."""
        downloaded = _download_video(reel.get("video_url") or "")
        caption = (reel.get("caption") or "")[:1500]
        stats = (
            f"بازدید {reel.get('views', 0)}، پسند {reel.get('likes', 0)}، "
            f"نظر {reel.get('comments', 0)}، امتیاز سرعت رشد {reel.get('virality_score', 0)}"
        )
        instruction = f"""
        تو استراتژیست محتوای اینستاگرام برای تیم‌های دیجیتال مارکتینگ هستی.
        حوزه جستجو: «{topic}»
        صاحب ریلز: {reel.get("owner") or "نامشخص"}
        آمار: {stats}
        کپشن: {caption or "ندارد"}
        تحلیل را کوتاه، مشخص و قابل اجرا بنویس. از کلی‌گویی تبلیغاتی پرهیز کن.
        """
        if downloaded:
            data, mime = downloaded
            try:
                response = self._generate(
                    contents=[
                        types.Part.from_bytes(data=data, mime_type=mime),
                        instruction,
                    ],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=ReelAnalysis,
                        temperature=0.2,
                    ),
                )
                parsed: ReelAnalysis | None = response.parsed
                if parsed:
                    dumped = parsed.model_dump()
                    dumped["source"] = "video"
                    return dumped
            except Exception as exc:
                console.print(
                    f"[yellow]تحلیل ویدیو ناموفق بود ({getattr(exc, 'code', type(exc).__name__)}). "
                    "کپشن بررسی می‌شود.[/yellow]"
                )
        try:
            response = self._generate(
                contents=instruction + "\nویدیو در دسترس نیست. فقط بر اساس کپشن و آمار تحلیل کن.",
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ReelAnalysis,
                    temperature=0.2,
                ),
            )
            parsed = response.parsed
            if not parsed:
                return None
            dumped = parsed.model_dump()
            dumped["source"] = "caption"
            return dumped
        except Exception as exc:
            console.print(
                f"[yellow]تحلیل متنی ریلز ناموفق بود ({getattr(exc, 'code', type(exc).__name__)}).[/yellow]"
            )
            return None

    def brief_niche(self, topic: str, hashtags: List[str], reels: List[dict]) -> dict | None:
        lines = []
        for reel in reels[:5]:
            lines.append(
                f"- @{reel.get('owner') or ''} | بازدید {reel.get('views', 0)} | "
                f"{(reel.get('caption') or '')[:180]}"
            )
        prompt = f"""
        حوزه: «{topic}»
        هشتگ‌ها: {", ".join(hashtags)}
        ریلزهای بالای رتبه:
        {chr(10).join(lines) or "موردی نیست"}
        برای یک استراتژیست سوشال مدیا جمع‌بندی کن.
        """
        try:
            response = self._generate(
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=NicheBrief,
                    temperature=0.3,
                ),
            )
            parsed: NicheBrief | None = response.parsed
            return parsed.model_dump() if parsed else None
        except Exception as exc:
            console.print(
                f"[yellow]جمع‌بندی حوزه ناموفق بود ({getattr(exc, 'code', type(exc).__name__)}).[/yellow]"
            )
            return None


def _download_video(url: str) -> tuple[bytes, str] | None:
    if not url:
        return None
    try:
        with requests.get(url, timeout=(10, 25), stream=True) as resp:
            resp.raise_for_status()
            mime = (resp.headers.get("Content-Type") or "video/mp4").split(";")[0].strip()
            if mime not in _VIDEO_TYPES:
                mime = "video/mp4"
            chunks: list[bytes] = []
            total = 0
            for chunk in resp.iter_content(chunk_size=256 * 1024):
                if not chunk:
                    continue
                total += len(chunk)
                if total > _VIDEO_LIMIT:
                    return None
                chunks.append(chunk)
            if not chunks:
                return None
            return b"".join(chunks), mime
    except Exception:
        return None


def expand_hashtags(topic: str, count: int = 2) -> List[str]:
    """هشتگ‌های موضوع. شکست این‌جا هنوز به Apify نرسیده است."""
    try:
        tags = InstagramTrendHunterPoC().expand_topic_to_hashtags(topic, count=count)
    except Exception as exc:
        raise HashtagExpansionError(str(exc)) from exc
    tags = [tag for tag in tags if tag]
    if not tags:
        raise HashtagExpansionError("empty")
    return tags


def run_search(
    topic: str,
    on_stage: Callable[[str], None] | None = None,
    analyze_top: int | None = 6,
    hashtags: List[str] | None = None,
) -> dict:
    """جستجوی کامل برای رابط کاربری. شکست هشتگ قبل از Apify جدا برمی‌گردد."""
    hunter = InstagramTrendHunterPoC()

    def stage(name: str) -> None:
        if on_stage:
            on_stage(name)

    if not hashtags:
        stage("hashtags")
        try:
            hashtags = hunter.expand_topic_to_hashtags(topic, count=2)
        except Exception as exc:
            raise HashtagExpansionError(str(exc)) from exc
        hashtags = [tag for tag in hashtags if tag]
        if not hashtags:
            raise HashtagExpansionError("empty")

    stage("scrape")
    try:
        raw_reels = hunter.scrape_reels_by_hashtags(hashtags, limit_per_tag=10)
    except Exception as exc:
        raise ScrapeError(str(exc)) from exc

    stage("rank")
    reels = hunter.rank_viral_reels(raw_reels)

    stage("analyze")
    chosen = reels if analyze_top is None else reels[:analyze_top]
    brief = None
    if chosen:
        with ThreadPoolExecutor(max_workers=min(len(chosen) + 1, 7)) as pool:
            analysis_futures = [
                pool.submit(hunter.analyze_reel, topic, reel) for reel in chosen
            ]
            brief_future = pool.submit(hunter.brief_niche, topic, hashtags, chosen)
            for reel, future in zip(chosen, analysis_futures):
                reel["analysis"] = future.result()
            brief = brief_future.result()
    for reel in reels:
        reel.pop("video_url", None)

    return {"hashtags": hashtags, "brief": brief, "reels": reels}


# ==========================================
# 3. Execution & Reporting
# ==========================================


def write_trends_html(
    topic: str,
    hashtags: List[str],
    reels: list[dict],
    path: str = "instagram-posts.html",
) -> None:
    tags = "، ".join(f"#{html.escape(tag)}" for tag in hashtags)
    cards = []
    for reel in reels:
        image = (
            f'<img src="{html.escape(reel["image"], quote=True)}" alt="" loading="lazy" referrerpolicy="no-referrer">'
            if reel.get("image")
            else ""
        )
        caption = html.escape(reel.get("caption") or "")
        cards.append(
            f"""<article class="card"><a class="cover" href="{html.escape(reel["url"], quote=True)}" target="_blank" rel="noopener noreferrer">{image}<span>مشاهده در اینستاگرام ↗</span></a><div class="body"><div class="tag">{html.escape(reel.get("tag") or "")}</div><h2>{html.escape(reel.get("title") or "")}</h2><div class="username" dir="ltr">@{html.escape(reel.get("owner") or "")}</div><div class="stats"><div><b>{reel["views"]:,}</b><small>بازدید</small></div><div><b>{reel["likes"]:,}</b><small>پسند</small></div><div><b>{reel["comments"]:,}</b><small>نظر</small></div><div><b>{reel["virality_score"]:,}</b><small>امتیاز</small></div></div><details><summary>متن پست</summary><p>{caption}</p></details><div class="date">تاریخ انتشار: <span dir="ltr">{html.escape(reel.get("timestamp") or "")}</span></div></div></article>"""
        )
    page = f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{html.escape(topic)}</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f4f5f7;color:#1f2937;font-family:Tahoma,Arial,sans-serif;line-height:1.8}}header{{background:#17243a;color:#fff;padding:40px 20px}}header>div,main{{max-width:1100px;margin:auto}}h1{{font-size:26px;margin:0 0 5px}}header p{{margin:0;color:#cbd5e1;font-size:14px}}.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px;padding:26px 16px}}.card{{background:white;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden}}.cover{{display:block;position:relative;background:#e8ebef;color:white;text-decoration:none;height:250px}}.cover img{{width:100%;height:100%;object-fit:cover}}.cover span{{position:absolute;bottom:10px;right:10px;background:#17243acc;padding:4px 10px;border-radius:6px;font-size:12px}}.body{{padding:16px}}.tag{{font-size:12px;color:#526982}}h2{{font-size:16px;margin:5px 0;line-height:1.6}}.username{{text-align:right;color:#6b7280;font-size:13px}}.stats{{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:16px 0;border-block:1px solid #eef0f3;padding:10px 0;text-align:center}}.stats b{{display:block;font-size:13px;direction:ltr}}.stats small{{display:block;color:#6b7280;font-size:11px}}details{{font-size:13px}}summary{{cursor:pointer;color:#315e94}}details p{{white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto}}.date{{font-size:12px;color:#808995;margin-top:14px}}
</style></head><body><header><div><h1>{html.escape(topic)}</h1><p>{len(reels)} ریلز از هشتگ‌های {tags}</p></div></header><main><div class="grid">{"".join(cards)}</div></main></body></html>"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(page)


def run_poc(topic: str):
    hunter = InstagramTrendHunterPoC()
    hashtags = hunter.expand_topic_to_hashtags(topic, count=2)
    raw_reels = hunter.scrape_reels_by_hashtags(hashtags, limit_per_tag=10)
    if not raw_reels:
        console.print("[red]هیچ ریلزی پیدا نشد![/red]")
        return
    reels = hunter.rank_viral_reels(raw_reels)
    write_trends_html(topic, hashtags, reels)
    console.print(f"[green]{len(reels)} ریلز در instagram-posts.html نوشته شد.[/green]")


if __name__ == "__main__":
    # کافیست هر تاپیک یا حوزه‌ای را اینجا وارد کنید
    TARGET_TOPIC = "دسته گل طبیعی با تم صورتی برای پارتنر"
    run_poc(TARGET_TOPIC)
