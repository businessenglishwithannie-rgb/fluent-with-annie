"use client";

import { useState } from "react";
import { pains } from "@/lib/content";

export const PAINS_EVENT = "fwa:pains";

export default function Pains() {
  const [picked, setPicked] = useState<string[]>([]);

  const toggle = (p: string) => {
    const next = picked.includes(p) ? picked.filter((x) => x !== p) : [...picked, p];
    setPicked(next);
    try {
      sessionStorage.setItem("fwa_pains", JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new CustomEvent(PAINS_EVENT, { detail: next }));
  };

  return (
    <section className="py-20 md:py-28" aria-labelledby="pains-title">
      <div className="wrap grid gap-12 lg:grid-cols-12">
        <div className="reveal lg:col-span-5">
          <h2 id="pains-title" className="h2">
            Bạn có đang gặp những vấn đề này?
          </h2>
          <p className="lead mt-5">Chọn những điều đúng với bạn. Annie sẽ đọc chúng trước buổi học thử.</p>
          <p className="mt-10 hidden border-l-4 border-wine pl-5 text-xl font-semibold leading-snug tracking-[-0.01em] lg:block">
            Bạn không nhất thiết phải học lại toàn bộ tiếng Anh. Bạn cần một lộ trình phù hợp với công việc của mình.
          </p>
        </div>

        <div className="reveal glass rounded-[2rem] p-5 md:p-8 lg:col-span-7">
          <ul className="divide-y divide-rose-line/80">
            {pains.map((p) => {
              const on = picked.includes(p);
              return (
                <li key={p}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(p)}
                    className={`group flex w-full items-start gap-4 rounded-xl px-2 py-4 text-left transition-colors md:py-[1.125rem] ${on ? "text-wine-deep" : "hover:bg-white/50"}`}
                  >
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition-colors ${
                        on ? "border-wine bg-wine" : "border-rose-line bg-white group-hover:border-wine/50"
                      }`}
                      aria-hidden="true"
                    >
                      {on && (
                        <svg width="14" height="14" viewBox="0 0 14 14">
                          <path d="m3 7.2 2.6 2.6L11 4.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className={`text-[1.0625rem] leading-snug md:text-lg ${on ? "font-semibold" : "font-medium"}`}>{p}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="mt-8 border-l-4 border-wine pl-5 text-lg font-semibold leading-snug lg:hidden">
            Bạn không nhất thiết phải học lại toàn bộ tiếng Anh. Bạn cần một lộ trình phù hợp với công việc của mình.
          </p>

          <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-ink-soft" aria-live="polite">
              {picked.length === 0 ? "Bạn chưa chọn mục nào." : `Bạn đã chọn ${picked.length}/${pains.length} vấn đề.`}
            </p>
            <a href="#dang-ky" className={`btn ${picked.length ? "btn-primary" : "btn-ghost"}`}>
              {picked.length ? "Gửi những điều này cho Annie" : "Đăng ký học thử miễn phí"}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
