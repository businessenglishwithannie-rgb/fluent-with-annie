"use client";

import { useRef } from "react";
import data from "@/data/testimonials.json";
import { asset } from "@/lib/site";

/**
 * Feedback học viên THẬT, lấy từ data/testimonials.json.
 * File đang rỗng thì cả khu vực này bị ẩn. Xem README để biết cách thêm.
 */
export type Testimonial = {
  type: "text" | "image" | "video";
  name?: string;
  role?: string;
  quote?: string;
  story?: string;
  image?: string;
  video?: string;
};

const items = data as Testimonial[];

export default function Testimonials() {
  const row = useRef<HTMLDivElement>(null);
  if (!items.length) return null;

  const scroll = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(el.clientWidth * 0.85, 440), behavior: "smooth" });
  };

  return (
    <section className="bg-blush/60 py-20 md:py-28" aria-labelledby="fb-title">
      <div className="wrap">
        <div className="flex items-end justify-between gap-6">
          <h2 id="fb-title" className="h2">
            Học viên nói gì
          </h2>
          <div className="hidden gap-2 md:flex">
            <button type="button" onClick={() => scroll(-1)} className="btn btn-ghost h-12 w-12 p-0" aria-label="Feedback trước">
              ‹
            </button>
            <button type="button" onClick={() => scroll(1)} className="btn btn-ghost h-12 w-12 p-0" aria-label="Feedback tiếp theo">
              ›
            </button>
          </div>
        </div>

        <div ref={row} className="snap-x-row -mx-5 mt-10 flex gap-5 overflow-x-auto px-5 pb-4" tabIndex={0} aria-label="Danh sách feedback học viên">
          {items.map((t, i) => (
            <figure key={i} className="flex w-[85%] shrink-0 flex-col rounded-[1.5rem] bg-white p-6 sm:w-[24rem]">
              {t.type === "image" && t.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.image.startsWith("http") ? t.image : asset(t.image)} alt={`Feedback của ${t.name || "học viên"}`} loading="lazy" className="mb-5 w-full rounded-xl" />
              )}
              {t.type === "video" && t.video && (
                <div className="mb-5 aspect-video overflow-hidden rounded-xl bg-blush">
                  <iframe src={t.video} title={`Video feedback của ${t.name || "học viên"}`} loading="lazy" allowFullScreen className="h-full w-full" />
                </div>
              )}
              {t.quote && <blockquote className="text-[1.0625rem] leading-relaxed">“{t.quote}”</blockquote>}
              {t.story && <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{t.story}</p>}
              {(t.name || t.role) && (
                <figcaption className="mt-auto pt-5 text-sm">
                  <span className="font-semibold">{t.name}</span>
                  {t.role && <span className="text-ink-soft">, {t.role}</span>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
