import { experience } from "@/lib/content";

export default function Experience() {
  return (
    <section className="py-20 md:py-28" aria-labelledby="exp-title">
      <div className="wrap grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="reveal lg:col-span-5">
          <h2 id="exp-title" className="h2">
            Một buổi học với Annie
          </h2>
          <p className="lead mt-5">Sau mỗi buổi, bạn nhận một bản recap ngắn để luyện lại trước buổi sau. Ví dụ một bản recap:</p>

          <figure className="mt-8 rounded-[1.5rem] border border-rose-line bg-white p-6 shadow-[0_24px_50px_-30px_rgb(59_7_23/0.35)]">
            <figcaption className="flex items-center justify-between border-b border-rose-line pb-4">
              <span className="font-semibold">Recap buổi 8: Họp tiến độ</span>
              <span className="rounded-full bg-blush px-3 py-1 text-xs font-semibold text-wine-deep">Ví dụ</span>
            </figcaption>
            <dl className="mt-4 space-y-4 text-[0.9375rem]">
              <div>
                <dt className="font-semibold text-ink-soft">Câu đã luyện</dt>
                <dd lang="en" className="mt-1 font-medium text-wine-deep">
                  “By the end of this meeting, we need to decide whether we can launch on Friday.”
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-soft">Lỗi cần nhớ</dt>
                <dd className="mt-1">
                  <span lang="en" className="text-ink/50 line-through">
                    discuss about the timeline
                  </span>{" "}
                  <span lang="en" className="font-medium">
                    discuss the timeline
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-soft">Homework</dt>
                <dd className="mt-1">Thu âm 30 giây phần mở đầu cuộc họp thứ Hai của bạn và gửi Annie.</dd>
              </div>
            </dl>
          </figure>
        </div>

        <ul className="reveal grid content-start gap-x-8 sm:grid-cols-2 lg:col-span-7">
          {experience.map((e) => (
            <li key={e.title} className="border-t border-rose-line py-6">
              <h3 className="text-lg font-bold tracking-[-0.01em]">{e.title}</h3>
              <p className="mt-1.5 leading-relaxed text-ink-soft">{e.desc}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
