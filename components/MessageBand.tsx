/** Thông điệp chính "24 giờ" với thước 24 vạch: mỗi vạch một buổi, vạch cao đánh dấu hết một giai đoạn. */
export default function MessageBand() {
  return (
    <section className="wrap" aria-labelledby="msg-24">
      <div className="glass-wine rounded-[2rem] px-6 py-12 text-cream md:rounded-[2.5rem] md:px-14 md:py-16">
        <div className="flex items-end justify-between" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <span
              key={i}
              className={`block w-1 rounded-full bg-cream md:w-1.5 ${i % 6 === 5 ? "h-10 md:h-14" : "h-5 md:h-7"} ${
                i < 6 ? "opacity-40" : i < 12 ? "opacity-60" : i < 18 ? "opacity-80" : "opacity-100"
              }`}
            />
          ))}
        </div>
        <div className="mt-3 flex justify-between text-xs font-semibold tabular-nums text-cream/60" aria-hidden="true">
          <span>Buổi 1</span>
          <span>Buổi 24</span>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-12 md:items-end">
          <h2 id="msg-24" className="display text-[clamp(2.1rem,5.4vw,4.25rem)] md:col-span-8">
            24 giờ – tự tin giao tiếp tiếng Anh công sở.
          </h2>
          <div className="md:col-span-4">
            <p className="text-lg leading-relaxed text-cream/90">
              Không học tiếng Anh đại trà. Tập trung vào những gì bạn thực sự cần sử dụng trong công việc.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-cream/65">
              24 giờ là lộ trình tham khảo 24 buổi × 60 phút, không phải cam kết kết quả. Tiến bộ của mỗi người phụ thuộc điểm xuất
              phát và thời gian luyện tập.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
