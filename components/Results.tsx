import fs from "node:fs";
import path from "node:path";
import data from "@/data/testimonials.json";
import { asset } from "@/lib/site";
import ResultsCarousel, { type ResultItem } from "@/components/ResultsCarousel";

/**
 * Phần "Kết quả học viên". Chỉ hiển thị nội dung THẬT:
 *  - Video đặt trong public/videos/ (tự nhận, không cần khai báo)
 *  - Hoặc khai báo trong data/testimonials.json (link YouTube / TikTok / Facebook, ảnh feedback, lời học viên)
 * Chưa có gì thì hiện khung chờ "sắp cập nhật". Xem README mục 4.
 */

type Entry = {
  video?: string;
  image?: string;
  poster?: string;
  name?: string;
  role?: string;
  result?: string;
  quote?: string;
};

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;

function embedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") || u.pathname.match(/\/(shorts|embed|live)\/([^/?]+)/)?.[2];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host.endsWith("tiktok.com")) {
      const id = u.pathname.match(/\/video\/(\d+)/)?.[1];
      return id ? `https://www.tiktok.com/embed/v2/${id}` : null;
    }
    if (host.endsWith("facebook.com") || host === "fb.watch") {
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`;
    }
  } catch {
    /* không phải link */
  }
  return null;
}

function localVideos(): string[] {
  const dir = path.join(process.cwd(), "public", "videos");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => VIDEO_EXT.test(f))
    .sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
}

function resolve(e: Entry): ResultItem | null {
  const base = { name: e.name, role: e.role, result: e.result, quote: e.quote };
  const poster = e.poster ? (e.poster.startsWith("http") ? e.poster : asset(e.poster.startsWith("/") ? e.poster : `/images/${e.poster}`)) : undefined;
  if (e.video) {
    if (/^https?:\/\//.test(e.video)) {
      const embed = embedUrl(e.video);
      return embed ? { ...base, kind: "embed", src: embed } : null;
    }
    const file = e.video.replace(/^\/?(videos\/)?/, "");
    return { ...base, kind: "video", src: asset(`/videos/${file}`), poster };
  }
  if (e.image) {
    const src = e.image.startsWith("http") ? e.image : asset(e.image.startsWith("/") ? e.image : `/images/${e.image}`);
    return { ...base, kind: "image", src };
  }
  if (e.quote) return { ...base, kind: "text" };
  return null;
}

export default function Results() {
  const entries = (data as Entry[]).filter(Boolean);
  const declared = new Set(entries.map((e) => (e.video || "").replace(/^\/?(videos\/)?/, "")));
  const items: ResultItem[] = [
    ...entries.map(resolve).filter((x): x is ResultItem => !!x),
    ...localVideos()
      .filter((f) => !declared.has(f))
      .map((f) => ({ kind: "video" as const, src: asset(`/videos/${f}`) })),
  ];

  return (
    <section id="ket-qua" className="py-16 md:py-24" aria-labelledby="results-title">
      <div className="wrap">
        <div className="reveal grid gap-6 md:grid-cols-12 md:items-end">
          <h2 id="results-title" className="h2 md:col-span-7">
            Kết quả của học viên
          </h2>
          <p className="lead md:col-span-5">
            Học viên của Annie tự kể về công việc của họ trước và sau khóa học: cuộc họp, buổi phỏng vấn, email với đối tác.
          </p>
        </div>
        <ResultsCarousel items={items} />
      </div>
    </section>
  );
}
