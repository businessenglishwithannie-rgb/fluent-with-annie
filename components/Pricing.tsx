import { pricingIncludes } from "@/lib/content";
import { PRICE_PER_HOUR, SESSIONS, formatVnd } from "@/lib/site";

export default function Pricing() {
  return (
    <section id="hoc-phi" data-view-content="hoc-phi" className="py-20 md:py-28" aria-labelledby="price-title">
      <div className="wrap">
        <h2 id="price-title" className="h2 reveal max-w-2xl">
          Học phí rõ ràng, tính theo giờ học
        </h2>

        <div className="reveal mt-12 overflow-hidden rounded-[2rem] border border-rose-line bg-white">
          <div className="grid lg:grid-cols-12">
            <div className="p-7 md:p-10 lg:col-span-7">
              <p className="font-bold text-wine">Business English Coaching 1-1</p>
              <p className="mt-4 flex items-baseline gap-3">
                <span className="display text-[clamp(3.25rem,8vw,5.5rem)] tabular-nums">{PRICE_PER_HOUR.toLocaleString("vi-VN")}</span>
                <span className="text-xl font-semibold text-ink-soft">VNĐ / giờ</span>
              </p>

              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {pricingIncludes.map((x) => (
                  <li key={x} className="flex items-start gap-3 font-medium">
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="mt-0.5 shrink-0">
                      <circle cx="10" cy="10" r="10" fill="#FCE7F3" />
                      <path d="m6 10.2 2.6 2.6L14.2 7" fill="none" stroke="#9F1239" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {x}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between gap-8 bg-wine-night p-7 text-cream md:p-10 lg:col-span-5">
              <div>
                <p className="text-cream/70">Lộ trình tham khảo</p>
                <p className="mt-2 text-2xl font-bold">
                  {SESSIONS} buổi × 60 phút
                </p>
                <div className="mt-6 border-t border-cream/15 pt-6">
                  <p className="text-cream/70">Tổng học phí</p>
                  <p className="mt-1 text-[2.5rem] font-extrabold tracking-[-0.02em] tabular-nums">
                    {formatVnd(PRICE_PER_HOUR * SESSIONS).replace("đ", "")}
                    <span className="ml-2 text-lg font-semibold text-cream/70">VNĐ</span>
                  </p>
                </div>
              </div>
              <div>
                <a href="#dang-ky" className="btn btn-light w-full text-[1.0625rem]">
                  Trải nghiệm buổi học đầu tiên miễn phí
                </a>
                <p className="mt-3 text-center text-sm text-cream/70">Miễn phí kiểm tra đầu vào và buổi học đầu tiên.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
