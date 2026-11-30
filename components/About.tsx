import Portrait from "@/components/Portrait";

const focus = [
  "Hơn 5 năm kinh nghiệm giảng dạy",
  "Tốt nghiệp loại Giỏi ngành Ngôn ngữ Anh",
  "Tập trung phát triển khả năng sử dụng tiếng Anh thực tế",
  "Giáo trình được thiết kế riêng cho từng học viên",
];

export default function About() {
  return (
    <section id="ve-annie" className="wrap py-6 md:py-10" aria-labelledby="about-title">
      <div className="glass grid items-center gap-12 rounded-[2rem] p-5 md:rounded-[2.5rem] md:p-10 lg:grid-cols-12 lg:gap-14 lg:p-12">
        <div className="reveal relative mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
          <div className="aspect-[4/5] overflow-hidden rounded-[1.75rem] border-[5px] border-white/70 bg-blush">
            <Portrait
              name="annie-teaching"
              alt="Coach Annie trong một buổi coaching tiếng Anh 1-1"
              placeholderLabel="Ảnh Annie đang dạy học"
              width={800}
              height={1000}
            />
          </div>
        </div>

        <div className="reveal lg:col-span-7">
          <h2 id="about-title" className="h2">
            Coach Annie
          </h2>
          <div className="mt-6 max-w-2xl space-y-4 text-[1.0625rem] leading-[1.75] text-ink/85">
            <p>
              Annie dạy tiếng Anh hơn 5 năm và tốt nghiệp loại Giỏi ngành Ngôn ngữ Anh. Học viên của Annie là người đi làm: họ không
              cần thêm một khóa ngữ pháp, họ cần nói được trong cuộc họp tuần sau.
            </p>
            <p>
              Vì vậy Annie không dạy theo một giáo trình in sẵn. Sau buổi kiểm tra đầu vào, Annie thiết kế nội dung theo trình độ, ngành
              nghề và mục tiêu của từng người. Mỗi buổi học bắt đầu từ một việc cụ thể bạn phải làm bằng tiếng Anh, và bạn là người nói
              nhiều nhất.
            </p>
          </div>

          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {focus.map((f) => (
              <li key={f} className="glass-chip flex gap-3 rounded-2xl px-4 py-3.5 font-medium leading-snug">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-wine" aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>

          <figure className="mt-10">
            <blockquote className="text-[clamp(1.35rem,2.6vw,1.75rem)] font-semibold leading-snug tracking-[-0.015em] text-wine-deep">
              “Tiếng Anh không chỉ là một kỹ năng. Đó còn là công cụ giúp bạn mở rộng cơ hội nghề nghiệp.”
            </blockquote>
            <figcaption className="mt-3 text-ink-soft">Coach Annie</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
