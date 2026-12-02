import Portrait, { findImage } from "@/components/Portrait";
import { highlights } from "@/lib/content";

function Check() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="mt-0.5 shrink-0">
      <circle cx="10" cy="10" r="10" fill="#9F1239" />
      <path d="m6 10.2 2.6 2.6L14.2 7" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Hero() {
  const cutout = findImage("annie-hero");
  return (
    <section id="top" className="relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24">
      <div className="wrap grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <p className="glass-chip mb-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-wine-deep">
            <span className="h-2 w-2 rounded-full bg-wine" aria-hidden="true" />
            Business English Coaching 1-1 cùng Coach Annie
          </p>
          <h1 className="display text-balance text-[clamp(2.5rem,6.4vw,4.9rem)] text-ink">
            Đừng để tiếng Anh giới hạn sự nghiệp của bạn.
          </h1>
          <p className="lead mt-6">
            Business English Coaching 1-1 dành riêng cho người đi làm muốn tự tin giao tiếp, họp, thuyết trình và phát triển sự nghiệp
            trong môi trường quốc tế.
          </p>

          <ul className="mt-8 grid max-w-xl gap-x-6 gap-y-3 sm:grid-cols-2">
            {highlights.map((h) => (
              <li key={h} className="flex items-start gap-3 font-medium">
                <Check />
                {h}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <a href="#dang-ky" className="btn btn-primary px-7 text-[1.0625rem]">
              Đăng ký học thử miễn phí
            </a>
            <a href="#lo-trinh" className="btn btn-ghost px-7">
              Khám phá lộ trình học
            </a>
          </div>
          <p className="mt-4 text-sm text-ink-soft">Miễn phí kiểm tra đầu vào và buổi học đầu tiên.</p>
        </div>

        <div className="relative mx-auto w-full max-w-[26rem] lg:col-span-5 lg:max-w-none">
          {cutout ? (
            <div className="relative aspect-[4/5]">
              {/* Vòm đỏ phía sau, ảnh tách nền nổi lên trên đỉnh vòm */}
              <div className="arch absolute inset-x-0 bottom-0 top-[14%] overflow-hidden border-[6px] border-white/60 bg-gradient-to-b from-[#c2305a] via-wine to-wine-deep shadow-[0_40px_80px_-36px_rgb(110_13_39/0.75)]" aria-hidden="true">
                <div className="absolute -right-16 -top-10 h-64 w-64 rounded-full bg-white/15 blur-2xl" />
                <div className="absolute inset-x-6 top-6 bottom-0 rounded-t-full border border-white/25" />
              </div>
              <div className="absolute inset-0" style={{ clipPath: "inset(-20% 0 0 0 round 0 0 1.5rem 1.5rem)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cutout}
                  alt="Coach Annie, giảng viên Business English của Fluent with Annie"
                  width={679}
                  height={1100}
                  fetchPriority="high"
                  decoding="async"
                  className="absolute bottom-0 left-1/2 h-[104%] w-auto max-w-none -translate-x-[46%] drop-shadow-[0_20px_30px_rgb(59_7_23/0.35)]"
                />
              </div>
            </div>
          ) : (
            <>
              <div className="arch absolute inset-0 translate-x-4 translate-y-4 bg-gradient-to-b from-wine to-wine-deep opacity-90 md:translate-x-6 md:translate-y-6" aria-hidden="true" />
              <div className="arch relative aspect-[4/5] overflow-hidden border-[6px] border-white/70 bg-blush">
                <Portrait name="annie-hero" alt="Coach Annie" placeholderLabel="Ảnh chân dung Coach Annie" width={800} height={1000} priority />
              </div>
            </>
          )}
          {/* Widget kính nổi quanh ảnh */}
          <div className="glass-strong absolute -left-3 top-10 flex items-center gap-3 rounded-[1.25rem] p-3 pr-4 md:-left-10">
            <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
              <circle cx="26" cy="26" r="21" fill="none" stroke="#FCE7F3" strokeWidth="6" />
              <circle cx="26" cy="26" r="21" fill="none" stroke="#9F1239" strokeWidth="6" strokeLinecap="round" strokeDasharray="132" strokeDashoffset="33" transform="rotate(-90 26 26)" />
              <text x="26" y="30.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#202020">24</text>
            </svg>
            <span className="leading-tight">
              <span className="block text-[0.9375rem] font-bold">24 buổi × 60 phút</span>
              <span className="mt-0.5 block text-xs text-ink-soft">Lộ trình tham khảo</span>
            </span>
          </div>

          <div className="glass-strong absolute -bottom-6 left-3 flex max-w-[16.5rem] items-start gap-3 rounded-[1.25rem] p-4 md:-left-10">
            <span className="icon-dot bg-blush text-wine" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 20 20">
                <path d="M10 2.5 2 6.5l8 4 8-4-8-4Z" fill="currentColor" />
                <path d="M5 8.4v4.2c0 1.4 2.2 2.9 5 2.9s5-1.5 5-2.9V8.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="leading-snug">
              <span className="block text-[0.9375rem] font-bold">Hơn 5 năm giảng dạy</span>
              <span className="mt-0.5 block text-sm text-ink-soft">Tốt nghiệp loại Giỏi ngành Ngôn ngữ Anh</span>
            </span>
          </div>

          <div className="glass-strong absolute -right-2 bottom-24 hidden items-center gap-3 rounded-[1.25rem] p-3 pr-4 sm:flex md:-right-8">
            <span className="icon-dot bg-wine text-white" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 20 20">
                <path d="m5 10.4 3.2 3.2L15 6.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="leading-tight">
              <span className="block text-[0.9375rem] font-bold">Buổi đầu miễn phí</span>
              <span className="mt-0.5 block text-xs text-ink-soft">Kèm kiểm tra đầu vào</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
