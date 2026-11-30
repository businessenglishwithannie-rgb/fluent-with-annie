import { industries, programs } from "@/lib/content";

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
            <article key={p.title} className="reveal flex flex-col rounded-[1.75rem] border border-rose-line bg-white p-7 md:p-8">
              <h3 className="text-[1.5rem] font-extrabold tracking-[-0.02em] text-wine">{p.title}</h3>
              <p className="mt-2 text-[1.0625rem] leading-relaxed text-ink/85">{p.desc}</p>
              <div className="mt-auto pt-8">
                <p className="text-sm font-medium text-ink-soft">{p.situation}</p>
                <p lang="en" className="mt-2 rounded-2xl bg-blush px-5 py-4 text-[1.0625rem] font-medium leading-snug text-wine-deep">
                  “{p.phrase}”
                </p>
              </div>
            </article>
          ))}

          <article className="reveal rounded-[1.75rem] bg-wine-night p-7 text-cream md:col-span-2 md:p-10">
            <div className="grid gap-8 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <h3 className="text-[1.75rem] font-extrabold tracking-[-0.02em]">Industry-specific English</h3>
                <p className="mt-3 text-[1.0625rem] leading-relaxed text-cream/80">
                  Tiếng Anh chuyên ngành theo đúng lĩnh vực bạn đang làm: từ vựng, tình huống và cách trao đổi quen thuộc của ngành.
                </p>
              </div>
              <ul className="flex flex-wrap gap-3 md:col-span-7 md:justify-end">
                {industries.map((i) => (
                  <li key={i} className="rounded-full border border-cream/25 px-5 py-2.5 text-[1.0625rem] font-semibold">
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
