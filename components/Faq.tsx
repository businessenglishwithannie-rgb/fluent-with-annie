import { findImage } from "@/components/Portrait";
import { faqs } from "@/lib/content";

export default function Faq() {
  const avatar = findImage("annie-avatar");
  return (
    <section id="faq" className="py-20 md:py-28" aria-labelledby="faq-title">
      <div className="wrap grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="reveal lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <h2 id="faq-title" className="h2">
              Câu hỏi thường gặp
            </h2>
            <div className="glass mt-6 flex items-center gap-4 rounded-[1.5rem] p-4">
              {avatar && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="Coach Annie" width={64} height={64} loading="lazy" className="h-16 w-16 shrink-0 rounded-full border-2 border-white object-cover" />
              )}
              <p className="leading-snug text-ink/85">
                Chưa thấy câu bạn cần? <a href="#dang-ky" className="font-semibold text-wine underline underline-offset-4">Đăng ký học thử</a> và hỏi Annie trực tiếp.
              </p>
            </div>
          </div>
        </div>
        <div className="reveal glass rounded-[2rem] px-5 py-2 md:px-8 lg:col-span-8">
          {faqs.map((f, i) => (
            <details key={f.q} className="group border-b border-rose-line/80 last:border-b-0" open={i === 0}>
              <summary className="flex cursor-pointer items-start justify-between gap-6 py-6 text-[1.125rem] font-semibold leading-snug md:text-[1.1875rem]">
                {f.q}
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blush text-wine transition-transform duration-200 group-open:rotate-45" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 12 12">
                    <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-2xl pb-7 leading-[1.75] text-ink/80">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
