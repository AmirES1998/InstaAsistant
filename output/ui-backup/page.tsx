"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { formatWhen } from "@/lib/format.ts";

type SearchItem = {
  id: string;
  topic: string;
  status: "queued" | "running" | "succeeded" | "failed";
  createdAt: string;
};

const STATUS: Record<SearchItem["status"], string> = {
  queued: "در صف",
  running: "در حال پردازش",
  succeeded: "آماده",
  failed: "ناموفق",
};

export default function StudioPage() {
  const router = useRouter();
  const key = useRef("");
  const [topic, setTopic] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [searches, setSearches] = useState<SearchItem[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!key.current) key.current = crypto.randomUUID();
    fetch("/api/me").then(async (response) => {
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await response.json()) as { remaining: number; searches: SearchItem[] };
      setRemaining(data.remaining);
      setSearches(data.searches);
      setReady(true);
    });
  }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/searches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key.current,
      },
      body: JSON.stringify({ topic }),
    });
    const data = (await response.json().catch(() => null)) as {
      id?: string;
      message?: string;
      searchId?: string;
    } | null;
    if (response.status === 409 && data?.searchId) {
      router.push(`/studio/${data.searchId}`);
      return;
    }
    if (!response.ok || !data?.id) {
      setError(data?.message || "جستجو ثبت نشد.");
      setPending(false);
      if (response.status !== 402) key.current = crypto.randomUUID();
      return;
    }
    router.push(`/studio/${data.id}`);
  }

  const blocked = remaining === 0;

  return (
    <>
      <TopBar />
      <main className="sheet">
        <p className="kicker">استودیو</p>
        <h1>حوزه را بنویسید</h1>
        <p className="lede">مثلاً «دسته گل طبیعی با تم صورتی» یا «کفش چرم تبریز».</p>
        <form className="composer" onSubmit={submit}>
          <label htmlFor="topic">موضوع</label>
          <textarea
            id="topic"
            className="field"
            value={topic}
            disabled={blocked || pending}
            onChange={(event) => setTopic(event.target.value)}
          />
          {error ? <p className="form-error">{error}</p> : null}
          <div className="actions">
            <button className="button" type="submit" disabled={blocked || pending}>
              {blocked ? "سهمیه تمام شده" : pending ? "در حال ثبت" : "پیدا کردن ریلزهای ترند"}
            </button>
          </div>
          <p className="fine">جستجو چند دقیقه طول می‌کشد. با شروع پردازش، یک سهمیه کم می‌شود.</p>
        </form>
        {ready && searches.length ? (
          <ul className="history">
            {searches.map((item) => (
              <li key={item.id}>
                <a href={`/studio/${item.id}`}>
                  <span className="topic">{item.topic}</span>
                  <small>
                    {STATUS[item.status]} · {formatWhen(item.createdAt)}
                  </small>
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {ready && !searches.length ? <p className="fine">هنوز جستجویی ثبت نشده.</p> : null}
      </main>
    </>
  );
}
