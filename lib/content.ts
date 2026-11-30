// Toàn bộ nội dung chữ của trang chủ. Sửa ở đây là trang tự cập nhật.

export const highlights = [
  "Lộ trình cá nhân hóa",
  "Coaching trực tiếp 1-1",
  "Thực hành tình huống công việc",
  "Linh hoạt lịch học",
];

export const pains = [
  "Có chuyên môn nhưng bỏ lỡ cơ hội thăng tiến vì tiếng Anh",
  "Muốn làm việc tại công ty nước ngoài nhưng thiếu tự tin giao tiếp",
  "Hiểu tiếng Anh nhưng không phản xạ được khi đối thoại",
  "Ngại phát biểu trong cuộc họp",
  "Mất nhiều thời gian để viết email",
  "Không tự tin thuyết trình với đối tác",
  "Học tiếng Anh nhiều năm nhưng vẫn không dùng được trong công việc",
];

export const programs = [
  {
    icon: "chat",
    title: "Business Communication",
    desc: "Giao tiếp với đồng nghiệp, khách hàng và đối tác.",
    situation: "Khách hỏi ngày giao, bạn chưa chắc với kho",
    phrase: "I'll check capacity with production today and confirm the delivery date by 4 p.m.",
  },
  {
    icon: "present",
    title: "Meetings & Presentations",
    desc: "Tham gia cuộc họp, báo cáo, thuyết trình và trình bày quan điểm.",
    situation: "Bạn chủ trì cuộc họp 9 giờ sáng",
    phrase: "By the end of this meeting, we need to decide whether we can launch on Friday.",
  },
  {
    icon: "mail",
    title: "Business Writing",
    desc: "Viết email, báo cáo và trao đổi công việc chuyên nghiệp.",
    situation: "Email báo khách một hạng mục bị trễ",
    phrase: "Installation will be two days late. Training can still start on Monday as planned.",
  },
  {
    icon: "growth",
    title: "English for Career Growth",
    desc: "Phỏng vấn, ứng tuyển doanh nghiệp quốc tế và chuẩn bị thăng tiến.",
    situation: "Nhà tuyển dụng hỏi mức lương kỳ vọng",
    phrase: "Based on the scope we discussed, I'm looking for a gross monthly salary of 30 million dong.",
  },
];

export const industries = ["Marketing", "Banking", "IT", "Sales", "Human Resources", "Management"];

export const phases = [
  {
    range: [1, 6] as const,
    title: "Đánh giá và xây nền",
    desc: "Đánh giá năng lực, củng cố nền tảng và xây dựng phản xạ.",
  },
  {
    range: [7, 12] as const,
    title: "Giao tiếp công sở",
    desc: "Giao tiếp công sở, xử lý tình huống và trao đổi với khách hàng.",
  },
  {
    range: [13, 18] as const,
    title: "Họp và thuyết trình",
    desc: "Họp, thuyết trình, đàm phán và trình bày quan điểm.",
  },
  {
    range: [19, 24] as const,
    title: "Mô phỏng thực tế",
    desc: "Mô phỏng tình huống công việc thực tế, đánh giá tiến bộ và xây dựng kế hoạch tiếp theo.",
  },
];

export const experience = [
  { title: "Học trực tuyến 1-1", desc: "Qua Google Meet, chỉ có bạn và Annie." },
  { title: "Giáo trình cá nhân hóa", desc: "Theo trình độ, ngành nghề và mục tiêu của bạn." },
  { title: "Thực hành nói trong từng buổi", desc: "Mỗi buổi đều có phần bạn nói, không chỉ nghe giảng." },
  { title: "Sửa lỗi trực tiếp", desc: "Annie sửa ngay khi bạn nói, kèm cách nói tự nhiên hơn." },
  { title: "Tài liệu recap sau buổi học", desc: "Câu đã luyện, lỗi cần nhớ và cách dùng lại." },
  { title: "Homework thực tế", desc: "Bài tập gắn với việc bạn sắp làm trong tuần." },
  { title: "Theo dõi tiến độ học tập", desc: "Biết mình đang ở đâu trong lộ trình 24 buổi." },
];

export const pricingIncludes = [
  "Giáo trình cá nhân hóa",
  "Coaching 1-1 với Annie",
  "Tài liệu ôn tập sau mỗi buổi",
  "Theo dõi tiến độ học tập",
];

export const levels = ["Mất gốc", "Cơ bản", "Trung cấp", "Khá"];
export const goals = ["Giao tiếp công sở", "Thăng tiến", "Phỏng vấn", "Họp và thuyết trình", "Khác"];
export const timeSlots = [
  "Sáng ngày thường (8:00–11:30)",
  "Trưa ngày thường (11:30–13:30)",
  "Tối ngày thường (19:00–22:00)",
  "Sáng thứ Bảy, Chủ nhật",
  "Chiều tối thứ Bảy, Chủ nhật",
];

export const faqs = [
  {
    q: "Mất gốc tiếng Anh có học được không?",
    a: "Có. Bài kiểm tra đầu vào giúp Annie biết bạn nên bắt đầu từ đâu. Với người mất gốc, giai đoạn đầu sẽ dành nhiều thời gian hơn để củng cố nền tảng trước khi vào tình huống công việc. Thời gian cần thiết phụ thuộc vào điểm xuất phát và mức độ luyện tập của bạn.",
  },
  {
    q: "Khóa học có phù hợp với người bận rộn không?",
    a: "Khóa học được thiết kế cho người đi làm: học online 1-1, mỗi buổi 60 phút, lịch theo khung giờ rảnh của bạn. Nhiều học viên chọn học buổi tối sau giờ làm hoặc sáng cuối tuần.",
  },
  {
    q: "Có được chọn lịch học không?",
    a: "Có. Lịch được sắp theo thời gian rảnh của bạn và lịch trống của Annie, thường 3–4 buổi mỗi tuần. Khi bạn đăng ký học thử, hãy chọn khung giờ mong muốn để Annie xếp lịch phù hợp.",
  },
  {
    q: "Giáo trình được thiết kế như thế nào?",
    a: "Sau buổi kiểm tra đầu vào, Annie xây dựng nội dung theo trình độ, ngành nghề và mục tiêu của bạn. Tình huống luyện tập lấy từ công việc thật: cuộc họp bạn sắp dự, email bạn cần gửi, buổi phỏng vấn bạn đang chuẩn bị.",
  },
  {
    q: "Học online có hiệu quả không?",
    a: "Hiệu quả phụ thuộc chủ yếu vào việc bạn được nói và được sửa bao nhiêu. Học 1-1 online, bạn có toàn bộ thời gian buổi học cho riêng mình, được sửa lỗi trực tiếp và có tài liệu recap, homework để luyện tiếp sau buổi học.",
  },
  {
    q: "Buổi học thử diễn ra như thế nào?",
    a: "Sau khi bạn đăng ký, Annie liên hệ để xác nhận lịch. Buổi học thử diễn ra qua Google Meet: Annie kiểm tra đầu vào, trao đổi về công việc và mục tiêu của bạn, rồi cho bạn trải nghiệm cách học thực tế. Cuối buổi, Annie tư vấn lộ trình phù hợp. Bạn không bắt buộc phải đăng ký khóa học sau buổi thử.",
  },
  {
    q: "Học phí là bao nhiêu?",
    a: "Học phí 300.000đ/giờ. Lộ trình tham khảo 24 buổi × 60 phút có tổng học phí 7.200.000đ. Kiểm tra đầu vào và buổi học đầu tiên được miễn phí. Hình thức thanh toán Annie sẽ trao đổi cụ thể khi tư vấn.",
  },
  {
    q: "Sau 24 buổi, tôi có thể đạt được những gì?",
    a: "Annie không đưa ra một kết quả chung cho mọi người, vì tiến bộ phụ thuộc vào trình độ đầu vào và thời gian bạn luyện tập ngoài giờ học. Mục tiêu của lộ trình là bạn sử dụng được tiếng Anh trong những tình huống công việc đã luyện. Ở giai đoạn cuối, Annie cùng bạn đánh giá tiến bộ và lên kế hoạch tiếp theo.",
  },
];
