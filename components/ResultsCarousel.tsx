"use client";

import { useRef, useState } from "react";

export type ResultItem = {
  kind: "video" | "embed" | "image" | "text";
  src?: string;
  poster?: string;
  name?: string;
  role?: string;
  result?: string;
  quote?: string;
};

function PlayIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M9 6.5v13l11-6.5-11-6.5Z" fill="currentColor" />
    </svg>
  );
}

function LocalVideo({ src, poster, label }: { src: string; poster?: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative h-full w-full">
      <video
        ref={ref}
        src={`${src}#t=0.5`}
        poster={poster}
        preload="metadata"
        playsInline
        controls={playing}
        onPlay={() => setPlaying(true)}
        onEnded={() => setPlaying(false)}
        className="h-full w-full bg-wine-night object-cover"
        aria-label={label}
      />
      {!playing && (
        <button
          type="button"
          onClick={() => ref.current?.play()}
          className="absolute inset-0 grid place-items-center bg-gradient-to-t from-wine-night/70 via-transparent to-transparent"
          aria-label={`Phát ${label}`}
        >
          <span className="grid h-16 w-16 place-items-center rounded-full bg-white/85 pl-1 text-wine shadow-[0_12px_30px_-10px_rgb(0_0_0/0.5)] backdrop-blur transition-transform hover:scale-105">
            <PlayIcon />
          </span>
        </button>
      )}
    </div>
  );
}

function Card({ item, index }: { item: ResultItem; index: number }) {
  const label = item.name ? `video của ${item.name}` : `video học viên ${index + 1}`;
  const hasMeta = item.name || item.role || item.result || item.quote;
  return (
    <figure className="glass flex w-[78%] shrink-0 flex-col overflow-hidden rounded-[1.75rem] p-2 sm:w-[46%] lg:w-[calc(25%-0.95rem)]">
      {item.kind !== "text" && (
        <div className={`overflow-hidden rounded-[1.35rem] bg-blush ${item.kind === "image" ? "" : "aspect-[9/16]"}`}>
          {item.kind === "video" && item.src && <LocalVideo src={item.src} poster={item.poster} label={label} />}
          {item.kind === "embed" && item.src && (
            <iframe src={item.src} title={label} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="h-full w-full" />
          )}
          {item.kind === "image" && item.src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.src} alt={item.name ? `Feedback của ${item.name}` : "Feedback học viên"} loading="lazy" className="w-full" />
          )}
        </div>
      )}
      {hasMeta && (
        <figcaption className="px-3 pb-3 pt-4">
          {item.result && <p className="inline-flex rounded-full bg-wine px-3 py-1 text-xs font-semibold text-white">{item.result}</p>}
          {item.quote && <blockquote className="mt-3 text-[0.9375rem] leading-relaxed text-ink/85">“{item.quote}”</blockquote>}
          {(item.name || item.role) && (
            <p className="mt-3 text-sm">
              <span className="font-bold">{item.name}</span>
              {item.role && <span className="text-ink-soft">{item.name ? ", " : ""}{item.role}</span>}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}

function Placeholder() {
  return (
    <div className="glass w-[78%] shrink-0 rounded-[1.75rem] p-2 sm:w-[46%] lg:w-[calc(25%-0.95rem)]" aria-hidden="true">
      <div className="grid aspect-[9/16] place-items-center rounded-[1.35rem] border-2 border-dashed border-wine/20 bg-gradient-to-b from-blush/80 to-white/60">
        <div className="px-6 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/80 pl-1 text-wine/50">
            <PlayIcon />
          </span>
          <p className="mt-4 text-sm font-semibold text-wine-deep/70">Video học viên</p>
          <p className="mt-1 text-xs text-ink-soft">Sắp cập nhật</p>
        </div>
      </div>
    </div>
  );
}

export default function ResultsCarousel({ items }: { items: ResultItem[] }) {
  const row = useRef<HTMLDivElement>(null);
  const empty = items.length === 0;
  const scroll = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * Math.min(row.current.clientWidth * 0.8, 640), behavior: "smooth" });

  return (
    <div className="reveal mt-10">
      {!empty && items.length > 3 && (
        <div className="mb-4 hidden justify-end gap-2 md:flex">
          <button type="button" onClick={() => scroll(-1)} className="glass-chip grid h-12 w-12 place-items-center rounded-full text-xl text-wine hover:bg-white" aria-label="Xem video trước">
            ‹
          </button>
          <button type="button" onClick={() => scroll(1)} className="glass-chip grid h-12 w-12 place-items-center rounded-full text-xl text-wine hover:bg-white" aria-label="Xem video tiếp theo">
            ›
          </button>
        </div>
      )}
      <div ref={row} className="snap-x-row -mx-5 flex items-start gap-4 overflow-x-auto px-5 pb-4 md:gap-5" tabIndex={0} aria-label="Video và đánh giá của học viên">
        {empty ? [0, 1, 2, 3].map((i) => <Placeholder key={i} />) : items.map((it, i) => <Card key={i} item={it} index={i} />)}
      </div>
      {empty && <p className="mt-2 text-sm text-ink-soft">Annie đang tổng hợp video chia sẻ của học viên và sẽ cập nhật tại đây.</p>}
      <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <a href="#dang-ky" className="btn btn-primary">
          Đăng ký học thử miễn phí
        </a>
        <span className="text-sm text-ink-soft">Kết quả của mỗi người phụ thuộc trình độ đầu vào và thời gian luyện tập.</span>
      </div>
    </div>
  );
}
