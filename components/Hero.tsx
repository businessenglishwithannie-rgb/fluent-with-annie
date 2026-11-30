import Portrait from "@/components/Portrait";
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
  return (
    <section id="top" className="relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24">
      <div className="wrap grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-blush px-4 py-2 text-sm font-semibold text-wine-deep">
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
          <div className="arch absolute inset-0 translate-x-4 translate-y-4 bg-wine md:translate-x-6 md:translate-y-6" aria-hidden="true" />
          <div className="arch relative aspect-[4/5] overflow-hidden bg-blush">
            <Portrait
              name="annie-hero"
              alt="Coach Annie, giảng viên Business English của Fluent with Annie"
              placeholderLabel="Ảnh chân dung Coach Annie"
              width={800}
              height={1000}
              priority
            />
          </div>
          <div className="absolute -bottom-5 left-3 max-w-[15rem] rounded-2xl bg-cream p-4 shadow-[0_18px_40px_-20px_rgb(59_7_23/0.45)] md:-left-8">
            <p className="text-[0.9375rem] font-semibold leading-snug text-ink">Hơn 5 năm giảng dạy tiếng Anh</p>
            <p className="mt-1 text-sm leading-snug text-ink-soft">Tốt nghiệp loại Giỏi ngành Ngôn ngữ Anh</p>
          </div>
        </div>
      </div>
    </section>
  );
}
