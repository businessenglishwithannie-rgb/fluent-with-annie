export type Lead = {
  leadId: string;
  createdAt: string;
  status: string;
  name: string;
  phone: string;
  email: string;
  job: string;
  level: string;
  goal: string;
  challenge: string;
  timeSlots: string;
  consent: string;
  notes: string;
  trialAt: string;
  meetLink: string;
  calendarEventId: string;
  source: string;
  firstSource: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  fbclid: string;
  gclid: string;
  ttclid: string;
  referrer: string;
  landingPage: string;
  submissions: string;
  updatedAt: string;
  history: string;
  ref?: string;
  referrerName?: string;
};

export type Settings = {
  zaloPhone: string;
  messengerUrl: string;
  notifyEmail: string;
  sendStudentEmail: boolean;
  adminUrl: string;
  metaPixelId: string;
  metaCapiTokenSet: boolean;
  metaTestEventCode: string;
  mailQuotaLeft?: number;
  calendarMeet?: boolean;
};

export const STATUSES = ["NEW", "CONTACTED", "TRIAL_BOOKED", "TRIAL_COMPLETED", "PAID", "FOLLOW_UP", "NOT_INTERESTED"] as const;

export const STATUS_LABEL: Record<string, string> = {
  NEW: "Mới",
  CONTACTED: "Đã liên hệ",
  TRIAL_BOOKED: "Đã đặt lịch học thử",
  TRIAL_COMPLETED: "Đã học thử",
  PAID: "Đã đóng học phí",
  FOLLOW_UP: "Chăm sóc lại",
  NOT_INTERESTED: "Không quan tâm",
};

export const STATUS_STYLE: Record<string, string> = {
  NEW: "bg-blush text-wine-deep",
  CONTACTED: "bg-amber-100 text-amber-900",
  TRIAL_BOOKED: "bg-sky-100 text-sky-900",
  TRIAL_COMPLETED: "bg-indigo-100 text-indigo-900",
  PAID: "bg-emerald-100 text-emerald-900",
  FOLLOW_UP: "bg-orange-100 text-orange-900",
  NOT_INTERESTED: "bg-zinc-200 text-zinc-700",
};

export const BOOKED_OR_LATER = ["TRIAL_BOOKED", "TRIAL_COMPLETED", "PAID"];
export const TRIALED_OR_LATER = ["TRIAL_COMPLETED", "PAID"];
