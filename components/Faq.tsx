import { faqs } from "@/lib/content";

export default function Faq() {
  return (
    <section id="faq" className="py-20 md:py-28" aria-labelledby="faq-title">
      <div className="wrap grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="reveal lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <h2 id="faq-title" className="h2">
              Câu hỏi thường gặp
            </h2>
            <p className="lead mt-5">Chưa thấy câu bạn cần? Hỏi Annie trực tiếp trong buổi học thử.</p>
          </div>
        </div>
        <div className="reveal lg:col-span-8">
          {faqs.map((f, i) => (
            <details key={f.q} className="group border-b border-rose-line" open={i === 0}>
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
