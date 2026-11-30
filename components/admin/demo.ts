// Chế độ xem thử trang quản trị khi chưa kết nối backend. Dữ liệu là MẪU, ghi rõ trên giao diện.
import type { Lead, Settings } from "./types";

const today = new Date();
const ago = (days: number, h = 10) => {
  const d = new Date(today);
  d.setDate(d.getDate() - days);
  d.setHours(h, 15, 0, 0);
  return d.toISOString().slice(0, 19);
};

function sample(i: number, days: number, status: string, source: string, extra: Partial<Lead> = {}): Lead {
  return {
    leadId: `FWA-DEMO-${String(i).padStart(4, "0")}`,
    createdAt: ago(days),
    status,
    name: `Khách mẫu ${i}`,
    phone: `09000000${String(i).padStart(2, "0")}`,
    email: i % 2 ? `khachmau${i}@example.com` : "",
    job: ["Kế toán", "Trưởng nhóm sales", "Kỹ sư phần mềm", "Nhân sự", "Marketing executive"][i % 5],
    level: ["Cơ bản", "Trung cấp", "Mất gốc", "Khá"][i % 4],
    goal: ["Họp và thuyết trình", "Thăng tiến", "Phỏng vấn", "Giao tiếp công sở"][i % 4],
    challenge: "- Ngại phát biểu trong cuộc họp",
    timeSlots: "Tối ngày thường (19:00–22:00)",
    consent: "Có",
    notes: "",
    trialAt: "",
    meetLink: "",
    calendarEventId: "",
    source,
    firstSource: source,
    utm_source: source.split(" / ")[0],
    utm_medium: source.split(" / ")[1] || "",
    utm_campaign: source.includes("facebook") ? "hoc-thu-thang-12" : "",
    utm_content: "",
    utm_term: "",
    fbclid: "",
    gclid: "",
    ttclid: "",
    referrer: "",
    landingPage: "/",
    submissions: "1",
    updatedAt: ago(days),
    history: "[Dữ liệu mẫu]",
    ...extra,
  };
}

export const demoLeads: Lead[] = [
  sample(1, 0, "NEW", "facebook / cpc"),
  sample(2, 0, "NEW", "tiktok / ads"),
  sample(3, 1, "CONTACTED", "facebook / cpc", { notes: "[Dữ liệu mẫu] Đã gọi, hẹn gọi lại tối mai." }),
  sample(4, 2, "TRIAL_BOOKED", "google / cpc", { trialAt: ago(-2, 20), meetLink: "https://meet.google.com/demo-demo-demo" }),
  sample(5, 4, "TRIAL_COMPLETED", "facebook / cpc"),
  sample(6, 6, "PAID", "Trực tiếp"),
  sample(7, 9, "FOLLOW_UP", "facebook / cpc"),
  sample(8, 12, "NOT_INTERESTED", "tiktok / ads"),
];

export const demoSettings: Settings = {
  zaloPhone: "",
  messengerUrl: "https://m.me/303961562800136",
  notifyEmail: "businessenglishwithannie@gmail.com",
  sendStudentEmail: true,
  adminUrl: "",
  metaPixelId: "",
  metaCapiTokenSet: false,
  metaTestEventCode: "",
  mailQuotaLeft: 100,
  calendarMeet: true,
};
