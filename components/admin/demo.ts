// Chế độ xem thử trang quản trị khi chưa kết nối backend. Dữ liệu là MẪU, ghi rõ trên giao diện.
import type { Lead, Settings } from "./types";
import type { Crm, Payment, Session, Student } from "./crm";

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

/* ---------- Dữ liệu MẪU cho CRM học viên ---------- */

function vnDay(offset: number) {
  const d = new Date(Date.now() + 7 * 3600 * 1000 + offset * 86400000);
  return d.toISOString().slice(0, 10);
}

function demoStudent(i: number, name: string, extra: Partial<Student>): Student {
  return {
    studentId: `HV-DEMO-${i}`,
    name,
    phone: `09110000${String(i).padStart(2, "0")}`,
    email: "",
    job: "",
    course: "BA - FOUNDATION",
    status: "ACTIVE",
    totalSessions: 24,
    fee: 7200000,
    startDate: `${vnDay(-30)}T00:00:00`,
    endDate: "",
    schedule: "T3 20:30; T5 21:30; T7 08:00",
    duration: 60,
    meetLink: "https://meet.google.com/demo-demo-demo",
    goal: "",
    notes: "[Dữ liệu mẫu]",
    leadId: "",
    source: "Dữ liệu mẫu",
    legacyKey: "",
    createdAt: `${vnDay(-30)}T09:00:00`,
    updatedAt: `${vnDay(-1)}T09:00:00`,
    ...extra,
  };
}

const demoStudentsList: Student[] = [
  demoStudent(1, "Học viên mẫu A", { job: "Kế toán", schedule: "T2, T4 20:00", totalSessions: 24 }),
  demoStudent(2, "Học viên mẫu B", { job: "Trưởng nhóm sales", course: "Communication", schedule: "T3, T5 21:00", totalSessions: 12, fee: 3600000 }),
  demoStudent(3, "Học viên mẫu C", { job: "Kỹ sư phần mềm", course: "BE - FOUNDATION", schedule: "T7 09:00; CN 09:00" }),
  demoStudent(4, "Học viên mẫu D", { status: "PENDING", fee: 0, schedule: "T6 19:30" }),
];

function demoSessionsFor(st: Student, startOffset: number, count: number, doneUntil: number): Session[] {
  const topics = ["Small talk đầu cuộc họp", "Báo cáo tiến độ", "Đồng ý và phản đối", "Trình bày số liệu", "Email xin lùi deadline", "Đàm phán giá", "Phỏng vấn: giới thiệu bản thân", "Thuyết trình 3 phút"];
  const out: Session[] = [];
  let i = 0;
  for (let d = startOffset; out.length < count && d < startOffset + 120; d++) {
    const day = vnDay(d);
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    const slot = st.schedule.match(/(\d{2}):(\d{2})/);
    const days = st.studentId.endsWith("1") ? [1, 3] : st.studentId.endsWith("2") ? [2, 4] : [6, 0];
    if (!days.includes(dow) || !slot) continue;
    const past = d < doneUntil;
    i++;
    out.push({
      sessionId: `B-DEMO-${st.studentId.slice(-1)}-${i}`,
      studentId: st.studentId,
      studentName: st.name,
      start: `${day}T${slot[1]}:${slot[2]}:00`,
      duration: 60,
      status: past ? (i % 7 === 0 ? "EXCUSED" : i % 9 === 0 ? "ABSENT" : d >= doneUntil - 2 ? "SCHEDULED" : "PRESENT") : "SCHEDULED",
      topic: past ? topics[i % topics.length] : "",
      content: "",
      homework: past ? "Thu âm 30 giây phần vừa luyện" : "",
      feedback: "",
      makeup: "",
      calendarEventId: "",
      createdAt: "",
      updatedAt: "",
    });
  }
  return out;
}

function demoPay(i: number, st: Student, offset: number, amount: number, method = "Chuyển khoản"): Payment {
  return { paymentId: `TT-DEMO-${i}`, studentId: st.studentId, studentName: st.name, date: `${vnDay(offset)}T00:00:00`, amount, method, reference: "", note: "[Dữ liệu mẫu]", createdAt: "" };
}

export const demoCrm: Crm = {
  digest: { on: true, hour: 6, email: "annie@example.com", studentReminders: true, reminderMinutes: 30 },
  students: demoStudentsList,
  sessions: [
    ...demoSessionsFor(demoStudentsList[0], -40, 24, 0),
    ...demoSessionsFor(demoStudentsList[1], -40, 12, 0),
    ...demoSessionsFor(demoStudentsList[2], -20, 24, 0),
  ],
  payments: [
    demoPay(1, demoStudentsList[0], -40, 3600000),
    demoPay(2, demoStudentsList[0], -10, 3600000),
    demoPay(3, demoStudentsList[1], -40, 2000000, "Tiền mặt"),
    demoPay(4, demoStudentsList[2], -20, 3000000),
    demoPay(5, demoStudentsList[2], -75, 1500000),
  ],
};
