import { industries, programs } from "@/lib/content";

const ICONS: Record<string, React.ReactNode> = {
  chat: <path d="M4 5h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  present: (
    <>
      <path d="M2.5 3.5h15M4 3.5v8.5h12V3.5M10 12v3.5M7 17.5l3-2 3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m7 9.5 2-2 1.6 1.4L13 6.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  mail: <path d="M3 5h14v10H3zM3.5 5.5 10 10.5l6.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  growth: <path d="M3 15.5 8 10.5l3 3 6-6.5M12.5 7H17v4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />,
};

export default function Programs() {
  return (
    <section id="khoa-hoc" className="py-20 md:py-28" aria-labelledby="programs-title">
      <div className="wrap">
        <div className="reveal max-w-2xl">
          <h2 id="programs-title" className="h2">
            Học đúng phần bạn cần cho công việc
          </h2>
          <p className="lead mt-5">
            Mỗi khóa coaching kết hợp các nhóm nhu cầu dưới đây theo công việc của bạn. Ví dụ là câu học viên luyện trong buổi học.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {programs.map((p) => (
            <article key={p.title} className="reveal glass flex flex-col rounded-[1.75rem] p-6 md:p-8">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-[1.5rem] font-extrabold leading-tight tracking-[-0.02em] text-wine">{p.title}</h3>
                <span className="icon-dot h-11 w-11 bg-wine text-white shadow-[0_8px_20px_-8px_rgb(159_18_57/0.7)]" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20">
                    {ICONS[p.icon]}
                  </svg>
                </span>
              </div>
              <p className="mt-2 text-[1.0625rem] leading-relaxed text-ink/85">{p.desc}</p>
              <div className="mt-auto pt-8">
                <p className="text-sm font-medium text-ink-soft">{p.situation}</p>
                <p lang="en" className="mt-2 rounded-2xl border border-white/80 bg-blush/80 px-5 py-4 text-[1.0625rem] font-medium leading-snug text-wine-deep">
                  “{p.phrase}”
                </p>
              </div>
            </article>
          ))}

          <article className="reveal glass-night rounded-[1.75rem] p-7 text-cream md:col-span-2 md:p-10">
            <div className="grid gap-8 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <h3 className="text-[1.75rem] font-extrabold tracking-[-0.02em]">Industry-specific English</h3>
                <p className="mt-3 text-[1.0625rem] leading-relaxed text-cream/80">
                  Tiếng Anh chuyên ngành theo đúng lĩnh vực bạn đang làm: từ vựng, tình huống và cách trao đổi quen thuộc của ngành.
                </p>
              </div>
              <ul className="flex flex-wrap gap-3 md:col-span-7 md:justify-end">
                {industries.map((i) => (
                  <li key={i} className="rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-[1.0625rem] font-semibold">
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
