// Kiểu dữ liệu và phép tính cho CRM học viên. Số buổi, học phí đều tính từ bảng Buổi học và Thanh toán.

export type Student = {
  studentId: string;
  name: string;
  phone: string;
  email: string;
  job: string;
  course: string;
  status: string;
  totalSessions: number;
  fee: number;
  startDate: string;
  endDate: string;
  schedule: string;
  duration: number;
  meetLink: string;
  goal: string;
  notes: string;
  leadId: string;
  source: string;
  legacyKey: string;
  createdAt: string;
  updatedAt: string;
  renewalSentAt?: string;
};

export type Session = {
  eventType?: "lesson" | "trial" | "test";
  leadId?: string;
  note?: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  start: string;
  duration: number;
  status: string;
  topic: string;
  content: string;
  homework: string;
  feedback: string;
  makeup: string;
  calendarEventId: string;
  createdAt: string;
  updatedAt: string;
  meetLog?: string;
  meetMinutes?: number | string;
};

export type Payment = {
  paymentId: string;
  studentId: string;
  studentName: string;
  date: string;
  amount: number;
  method: string;
  reference: string;
  note: string;
  createdAt: string;
};

export type Digest = { on: boolean; hour: number; email: string; studentReminders?: boolean; reminderMinutes?: number; calendarSync?: boolean; lastCalendarSync?: string; lastMeetSync?: string; meetSyncSummary?: string };
export type Crm = { students: Student[]; sessions: Session[]; payments: Payment[]; digest?: Digest };

export const STUDENT_STATUSES = ["ACTIVE", "PENDING", "PAUSED", "COMPLETED", "DROPPED"] as const;
export const STUDENT_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang học",
  PENDING: "Chưa bắt đầu",
  PAUSED: "Bảo lưu",
  COMPLETED: "Hoàn thành",
  DROPPED: "Đã nghỉ",
};
export const STUDENT_STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-900",
  PENDING: "bg-amber-100 text-amber-900",
  PAUSED: "bg-indigo-100 text-indigo-900",
  COMPLETED: "bg-sky-100 text-sky-900",
  DROPPED: "bg-zinc-200 text-zinc-700",
};

export const SESSION_STATUSES = ["SCHEDULED", "PRESENT", "EXCUSED", "ABSENT", "CANCELLED"] as const;
export const SESSION_STATUS_LABEL: Record<string, string> = {
  SCHEDULED: "Chưa điểm danh",
  PRESENT: "Có mặt",
  EXCUSED: "Vắng có phép",
  ABSENT: "Vắng không phép",
  CANCELLED: "Đã hủy",
};
export const SESSION_STATUS_STYLE: Record<string, string> = {
  SCHEDULED: "bg-white text-ink border border-rose-line",
  PRESENT: "bg-emerald-100 text-emerald-900",
  EXCUSED: "bg-amber-100 text-amber-900",
  ABSENT: "bg-red-100 text-red-900",
  CANCELLED: "bg-zinc-100 text-zinc-500 line-through",
};

export const PAYMENT_METHODS = ["Chuyển khoản", "Tiền mặt", "Momo", "Khác"];

/* ---------- Định dạng ---------- */

export const vnd = (n: number) => `${Math.round(n || 0).toLocaleString("vi-VN")}đ`;
export const vndShort = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ`;
  if (a >= 1e6) return `${(n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
  if (a >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
};
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const dayLabel = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
export const timeLabel = (iso: string) => iso.slice(11, 16);
export const weekdayOf = (iso: string) => WD[new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay()];
export const sessionLabel = (iso: string) => (iso ? `${weekdayOf(iso)} ${iso.slice(8, 10)}/${iso.slice(5, 7)} · ${timeLabel(iso)}` : "");

/** Giờ hiện tại theo giờ Việt Nam, dạng "2026-12-02T13:31:00" */
export function nowVn(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}:${p.second}`;
}

/** Cộng ngày cho chuỗi "yyyy-mm-dd" */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Thứ Hai của tuần chứa ngày */
export function mondayOf(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((dow + 6) % 7));
}

/* ---------- Lịch học cố định ---------- */

/** "T3 20:30; T5 21:30" → [{dow:2,time:"20:30"},…] — giống hệt backend */
export function parseSchedule(text: string): { dow: number; time: string }[] {
  const out: { dow: number; time: string }[] = [];
  String(text || "")
    .split(/[;\n|]+/)
    .forEach((part) => {
      const tm = part.match(/(\d{1,2})\s*(?:[:hg]\s*(\d{2})?)/i);
      if (!tm) return;
      const time = `${tm[1].padStart(2, "0")}:${tm[2] || "00"}`;
      const re = /\b(?:T|Thứ\s*)([2-7])\b|\b(CN|Chủ\s*nhật)\b/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(part))) {
        const d = m[1] ? Number(m[1]) - 1 : 0;
        if (!out.some((o) => o.dow === d && o.time === time)) out.push({ dow: d, time });
      }
    });
  return out.sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7) || a.time.localeCompare(b.time));
}

/* ---------- Số liệu từng học viên ---------- */

export type StudentStats = {
  sessions: Session[];
  used: number;
  present: number;
  excused: number;
  absent: number;
  scheduled: number;
  remaining: number;
  unscheduled: number;
  progress: number;
  paid: number;
  debt: number | null;
  payments: Payment[];
  next: Session | null;
  last: Session | null;
  overdue: Session[];
};

export function statsOf(st: Student, crm: Crm, now = nowVn()): StudentStats {
  const sessions = crm.sessions.filter((s) => s.studentId === st.studentId).sort((a, b) => a.start.localeCompare(b.start));
  const active = sessions.filter((s) => s.status !== "CANCELLED");
  const present = sessions.filter((s) => s.status === "PRESENT").length;
  const excused = sessions.filter((s) => s.status === "EXCUSED").length;
  const absent = sessions.filter((s) => s.status === "ABSENT").length;
  const scheduled = sessions.filter((s) => s.status === "SCHEDULED").length;
  const used = present + absent; // vắng không phép vẫn tính là đã dùng buổi
  const total = Number(st.totalSessions) || 0;
  const payments = crm.payments.filter((p) => p.studentId === st.studentId).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const paid = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const fee = Number(st.fee) || 0;
  const done = sessions.filter((s) => s.status === "PRESENT" || s.status === "ABSENT");
  return {
    sessions,
    used,
    present,
    excused,
    absent,
    scheduled,
    remaining: Math.max(0, total - used),
    unscheduled: Math.max(0, total - active.length),
    progress: total ? Math.min(1, used / total) : 0,
    paid,
    debt: fee > 0 ? fee - paid : null,
    payments,
    next: sessions.find((s) => s.status === "SCHEDULED" && s.start >= now) || null,
    last: done.length ? done[done.length - 1] : null,
    overdue: sessions.filter((s) => s.status === "SCHEDULED" && s.start < now),
  };
}

/** Số thứ tự buổi (bỏ qua buổi đã hủy) */
export function sessionNumbers(sessions: Session[]): Record<string, number> {
  const out: Record<string, number> = {};
  let n = 0;
  [...sessions]
    .sort((a, b) => a.start.localeCompare(b.start))
    .forEach((s) => {
      if (s.status !== "CANCELLED") out[s.sessionId] = ++n;
    });
  return out;
}
