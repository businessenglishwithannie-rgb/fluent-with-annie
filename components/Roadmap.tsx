import { phases } from "@/lib/content";

const tone = [
  { cell: "bg-blush text-wine-deep", bar: "bg-blush" },
  { cell: "bg-[#f4b8cb] text-wine-deep", bar: "bg-[#f4b8cb]" },
  { cell: "bg-[#cf4f75] text-white", bar: "bg-[#cf4f75]" },
  { cell: "bg-wine text-white", bar: "bg-wine" },
];

export default function Roadmap() {
  return (
    <section id="lo-trinh" data-view-content="lo-trinh" className="wrap py-6 md:py-10" aria-labelledby="roadmap-title">
      <div className="glass rounded-[2rem] p-6 md:rounded-[2.5rem] md:p-12">
        <div className="reveal grid gap-6 md:grid-cols-12 md:items-end">
          <h2 id="roadmap-title" className="h2 md:col-span-7">
            Lộ trình 24 buổi tham khảo
          </h2>
          <p className="lead md:col-span-5">
            Mỗi ô là một buổi học 60 phút. Lộ trình đi từ nền tảng đến mô phỏng công việc thật, và được điều chỉnh theo mục tiêu, trình
            độ của từng học viên.
          </p>
        </div>

        <ol className="mt-14 grid gap-10 md:grid-cols-4 md:gap-4">
          {phases.map((ph, idx) => {
            const sessions = Array.from({ length: ph.range[1] - ph.range[0] + 1 }, (_, i) => ph.range[0] + i);
            return (
              <li key={ph.title} className="reveal">
                <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
                  {sessions.map((n) => (
                    <span
                      key={n}
                      className={`grid aspect-square place-items-center rounded-lg text-[0.8125rem] font-semibold tabular-nums ${tone[idx].cell}`}
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <p className="mt-5 text-sm font-semibold text-wine">
                  Giai đoạn {idx + 1}: buổi {ph.range[0]}–{ph.range[1]}
                </p>
                <h3 className="mt-1.5 text-xl font-extrabold tracking-[-0.015em]">{ph.title}</h3>
                <p className="mt-2 leading-relaxed text-ink/80">{ph.desc}</p>
              </li>
            );
          })}
        </ol>

        <p className="reveal glass-chip mt-12 rounded-2xl px-5 py-4 text-[0.9375rem] leading-relaxed text-ink-soft">
          Ghi chú: Lộ trình được điều chỉnh theo mục tiêu và trình độ của từng học viên. Người mới bắt đầu có thể dành nhiều buổi hơn ở
          giai đoạn 1; người đã khá có thể vào thẳng phần họp, thuyết trình và đàm phán.
        </p>
      </div>
    </section>
  );
}
