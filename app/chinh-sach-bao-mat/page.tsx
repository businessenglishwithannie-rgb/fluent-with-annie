import type { Metadata } from "next";
import Logo from "@/components/Logo";
import { asset, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Chính sách bảo mật thông tin | Fluent with Annie",
  description: "Cách Fluent with Annie thu thập, sử dụng và bảo vệ thông tin bạn gửi khi đăng ký học thử.",
  alternates: { canonical: "./" },
};

const sections = [
  {
    h: "Thông tin chúng tôi thu thập",
    p: [
      "Khi bạn đăng ký học thử, Fluent with Annie nhận các thông tin bạn tự nhập: họ tên, số điện thoại/Zalo, email, nghề nghiệp, trình độ, mục tiêu học, khó khăn hiện tại và khung giờ mong muốn.",
      "Website cũng ghi nhận nguồn bạn đến trang (ví dụ quảng cáo Facebook, TikTok, Google, tham số UTM) và có thể dùng cookie của Meta Pixel, Google Analytics, TikTok Pixel để đo hiệu quả quảng cáo.",
    ],
  },
  {
    h: "Mục đích sử dụng",
    p: [
      "Thông tin được dùng để liên hệ tư vấn, sắp xếp lịch kiểm tra đầu vào và buổi học thử, gửi email xác nhận, và thiết kế lộ trình học phù hợp với bạn.",
      "Dữ liệu nguồn truy cập được dùng để đánh giá kênh quảng cáo nào phù hợp. Chúng tôi không bán hoặc cho thuê thông tin của bạn.",
    ],
  },
  {
    h: "Nơi lưu trữ và người được xem",
    p: [
      "Thông tin đăng ký được lưu trong tài khoản Google (Google Sheets, Gmail, Google Calendar) của Fluent with Annie. Chỉ Annie và người được Annie ủy quyền quản lý tư vấn mới được truy cập.",
      "Khi bạn dùng tính năng quảng cáo của Meta, Google, TikTok, các nền tảng này xử lý dữ liệu theo chính sách riêng của họ. Số điện thoại và email gửi sang Meta (nếu có) được mã hóa một chiều (SHA-256) trước khi gửi.",
    ],
  },
  {
    h: "Thời gian lưu trữ",
    p: ["Thông tin được lưu trong thời gian cần thiết để tư vấn và giảng dạy. Bạn có thể yêu cầu xóa bất cứ lúc nào."],
  },
  {
    h: "Quyền của bạn",
    p: [
      `Bạn có quyền xem, sửa hoặc yêu cầu xóa thông tin của mình, và rút lại sự đồng ý được liên hệ. Gửi yêu cầu tới ${site.email}, Annie sẽ xử lý và phản hồi qua email.`,
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <header className="wrap flex h-[4.5rem] items-center">
        <a href={asset("/")} aria-label="Về trang chủ Fluent with Annie">
          <Logo />
        </a>
      </header>
      <main className="wrap max-w-3xl pb-24 pt-10">
        <h1 className="display text-[clamp(2.2rem,5vw,3.25rem)]">Chính sách bảo mật thông tin</h1>
        <p className="lead mt-5">Trang này giải thích Fluent with Annie làm gì với thông tin bạn gửi khi đăng ký học thử.</p>
        {sections.map((s) => (
          <section key={s.h} className="mt-12">
            <h2 className="text-2xl font-bold tracking-[-0.015em]">{s.h}</h2>
            {s.p.map((t) => (
              <p key={t} className="mt-4 leading-[1.8] text-ink/85">
                {t}
              </p>
            ))}
          </section>
        ))}
        <p className="mt-14 text-sm text-ink-soft">Cập nhật lần cuối: tháng 12/2026.</p>
        <a href={asset("/")} className="btn btn-ghost mt-8">
          Về trang chủ
        </a>
      </main>
    </div>
  );
}
