"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ApiError } from "@/lib/api";
import { site } from "@/lib/site";
import {
  PAYMENT_METHODS,
  SESSION_STATUSES,
  SESSION_STATUS_LABEL,
  SESSION_STATUS_STYLE,
  STUDENT_STATUSES,
  STUDENT_STATUS_LABEL,
  STUDENT_STATUS_STYLE,
  addDays,
  dayLabel,
  mondayOf,
  nowVn,
  parseSchedule,
  sessionLabel,
  sessionNumbers,
  statsOf,
  timeLabel,
  vnd,
  vndShort,
  type Crm,
  type Payment,
  type Session,
  type Student,
} from "./crm";
import type { Lead } from "./types";
import { KpiCard, MiniBars, Ring, smoothPath } from "./charts";

export type Api = <T>(action: string, payload?: Record<string, unknown>) => Promise<T>;
export type Mutate = (fn: (c: Crm) => Crm) => void;

const WEEKDAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];
const DOW_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const errText = (e: unknown, fallback = "Có lỗi xảy ra.") => (e instanceof ApiError ? e.message : fallback);

function overlapsInTime(a: Pick<Session, "start" | "duration" | "status">, b: Pick<Session, "start" | "duration" | "status">) {
  if (a.status === "CANCELLED" || b.status === "CANCELLED") return false;
  const aStart = new Date(a.start).getTime();
  const bStart = new Date(b.start).getTime();
  const aDuration = Math.max(1, Number(a.duration) || 60) * 60_000;
  const bDuration = Math.max(1, Number(b.duration) || 60) * 60_000;
  return Number.isFinite(aStart) && Number.isFinite(bStart) && aStart < bStart + bDuration && bStart < aStart + aDuration;
}

function overlappingSessions(sessions: Session[], candidate: Session, ignoreSessionId = "") {
  if (candidate.status === "CANCELLED") return [];
  return sessions
    .filter((other) => other.sessionId !== ignoreSessionId && other.status !== "CANCELLED" && overlapsInTime(candidate, other))
    .sort((a, b) => a.start.localeCompare(b.start));
}

function findScheduleConflicts(sessions: Session[]) {
  const scheduled = sessions.filter((s) => s.status !== "CANCELLED").sort((a, b) => a.start.localeCompare(b.start));
  const conflicts: [Session, Session][] = [];
  for (let i = 0; i < scheduled.length; i++) {
    for (let j = i + 1; j < scheduled.length; j++) {
      if (overlapsInTime(scheduled[i], scheduled[j])) conflicts.push([scheduled[i], scheduled[j]]);
    }
  }
  return conflicts;
}

/* ============================== Thành phần chung ============================== */

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}>{children}</span>;
}

function Progress({ value, tone = "bg-wine" }: { value: number; tone?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-blush" aria-hidden="true">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  );
}

function Notice({ msg }: { msg: { type: "ok" | "err"; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-[#fff1ec] text-[#7a2a12]"}`}>
      {msg.text}
    </p>
  );
}

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-end bg-wine-night/35 backdrop-blur-sm sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`glass-strong max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-cream/95 sm:rounded-[2rem] ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-rose-line/70 bg-cream/90 px-5 py-4 backdrop-blur-xl md:px-6">
          <h2 className="text-lg font-extrabold tracking-[-0.015em]">{title}</h2>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-blush" aria-label="Đóng">
            <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-5 md:px-6">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-sm font-semibold ${className}`}>
      {label}
      <span className="mt-1.5 block font-normal">{children}</span>
      {hint && <span className="mt-1 block text-xs font-normal text-ink-soft">{hint}</span>}
    </label>
  );
}

function SchedulePreview({ text }: { text: string }) {
  const slots = parseSchedule(text);
  if (!text.trim()) return null;
  return slots.length ? (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {slots.map((s) => (
        <span key={`${s.dow}${s.time}`} className="rounded-full bg-blush px-2.5 py-1 text-xs font-semibold text-wine-deep">
          {DOW_SHORT[s.dow]} {s.time}
        </span>
      ))}
    </span>
  ) : (
    <span className="mt-2 block text-xs font-medium text-[#b4320c]">Chưa đọc được lịch. Viết theo mẫu: T3 20:30; T5 21:30</span>
  );
}

/* ============================== Dashboard học viên ============================== */

const ICON = {
  students: <path d="M10 3 2 7l8 4 8-4-8-4ZM5 9v4c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8V9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />,
  week: <path d="M4 5h12v11H4zM4 8.5h12M7.5 3v3M12.5 3v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  check: <path d="m5 10.4 3.2 3.2L15 6.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />,
  money: <path d="M10 3v14M13.5 6.5c-.6-1.2-1.9-1.8-3.5-1.8-2 0-3.3 1-3.3 2.5 0 3.6 7 1.9 7 5.4 0 1.6-1.5 2.6-3.7 2.6-1.8 0-3.2-.7-3.8-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  debt: <path d="M10 4v7M10 14.5v.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />,
  pen: <path d="M4 16h3l8.5-8.5-3-3L4 13v3ZM11 6l3 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
};

function StudentsDashboard({ crm, onOpen, onOpenSession }: { crm: Crm; onOpen: (id: string) => void; onOpenSession: (s: Session) => void }) {
  const now = nowVn();
  const today = now.slice(0, 10);
  const month = now.slice(0, 7);
  const live = crm.sessions.filter((s) => s.status !== "CANCELLED");
  const taught = (s: Session) => s.status === "PRESENT" || s.status === "ABSENT";
  const rows = crm.students.map((s) => ({ s, st: statsOf(s, crm, now) }));
  const active = rows.filter(({ s }) => s.status === "ACTIVE");

  // Tuần này (Thứ Hai → Chủ nhật)
  const monday = mondayOf(today);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekCount = weekDays.map((d) => live.filter((s) => s.start.startsWith(d)).length);
  const weekTotal = weekCount.reduce((a, b) => a + b, 0);
  const weekDone = live.filter((s) => s.start.slice(0, 10) >= monday && s.start.slice(0, 10) <= weekDays[6] && taught(s)).length;

  // 12 tuần gần nhất: số buổi đã dạy
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = addDays(monday, (i - 11) * 7);
    const end = addDays(start, 6);
    const n = crm.sessions.filter((s) => taught(s) && s.start.slice(0, 10) >= start && s.start.slice(0, 10) <= end).length;
    return { start, label: `${start.slice(8, 10)}/${start.slice(5, 7)}`, n };
  });

  // Chuyên cần: có mặt trên các buổi đã điểm danh (không tính buổi hủy)
  const marked = crm.sessions.filter((s) => ["PRESENT", "EXCUSED", "ABSENT"].includes(s.status));
  const present = marked.filter((s) => s.status === "PRESENT").length;
  const attendance = marked.length ? present / marked.length : 0;

  // Học phí
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${month}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (5 - i));
    const key = d.toISOString().slice(0, 7);
    return crm.payments.filter((p) => p.date.startsWith(key)).reduce((n, p) => n + (Number(p.amount) || 0), 0);
  });
  const debtors = rows.filter(({ s, st }) => s.status !== "DROPPED" && (st.debt || 0) > 0);
  const debt = debtors.reduce((n, { st }) => n + (st.debt || 0), 0);
  const overdue = crm.sessions.filter((s) => s.status === "SCHEDULED" && s.start < now);

  // Biểu đồ đường
  const W = 640;
  const H = 220;
  const pad = { l: 28, r: 12, t: 28, b: 28 };
  const maxN = Math.max(2, Math.ceil(Math.max(...weeks.map((w) => w.n)) * 1.25));
  const pts: [number, number][] = weeks.map((w, i) => [pad.l + (i * (W - pad.l - pad.r)) / (weeks.length - 1), pad.t + (1 - w.n / maxN) * (H - pad.t - pad.b)]);
  const peak = weeks.reduce((best, w, i) => (w.n > weeks[best].n ? i : best), 0);
  const ticks = [...new Set([0, Math.round(maxN / 2), maxN])];
  const labelX = (x: number) => Math.min(Math.max(x, pad.l + 36), W - pad.r - 36);

  const todayList = live.filter((s) => s.start.startsWith(today)).sort((a, b) => a.start.localeCompare(b.start));
  const progress = [...active].sort((a, b) => a.st.remaining - b.st.remaining).slice(0, 6);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <KpiCard label="Học viên đang học" value={active.length} unit="học viên" tint="bg-wine text-white" icon={ICON.students}>
          <MiniBars values={weeks.map((w) => w.n)} />
        </KpiCard>
        <KpiCard label="Buổi dạy tuần này" value={weekTotal} unit={`buổi, xong ${weekDone}`} tint="bg-amber-400 text-white" icon={ICON.week}>
          <MiniBars values={weekCount} color="bg-amber-400" />
        </KpiCard>
        <KpiCard label="Tỷ lệ chuyên cần" value={marked.length ? `${Math.round(attendance * 100)}%` : "—"} tint="bg-emerald-500 text-white" icon={ICON.check}>
          <div className="flex items-center gap-3">
            <Ring value={attendance} />
            <span className="text-xs leading-snug text-ink-soft">Có mặt trên {marked.length} buổi đã điểm danh</span>
          </div>
        </KpiCard>
        <KpiCard label="Thực thu tháng này" value={vndShort(months[5])} tint="bg-emerald-600 text-white" icon={ICON.money}>
          <MiniBars values={months} color="bg-emerald-500" />
        </KpiCard>
        <KpiCard label="Còn phải thu" value={vndShort(debt)} unit={`${debtors.length} học viên`} tint="bg-red-500 text-white" icon={ICON.debt} />
        <KpiCard label="Chưa điểm danh" value={overdue.length} unit="buổi" tint="bg-indigo-500 text-white" icon={ICON.pen} />
      </div>

      <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Buổi đã dạy 12 tuần gần nhất</h2>
          <span className="glass-chip rounded-full px-3 py-1 text-xs font-semibold">Theo tuần</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`Số buổi đã dạy mỗi tuần trong 12 tuần, nhiều nhất ${weeks[peak].n} buổi tuần ${weeks[peak].label}`}>
          <defs>
            <linearGradient id="area-taught" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9F1239" stopOpacity="0.22" />
              <stop offset="1" stopColor="#9F1239" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => {
            const y = pad.t + (1 - t / maxN) * (H - pad.t - pad.b);
            return (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#efd9d6" strokeDasharray="3 4" />
                <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#8a7a7c">
                  {t}
                </text>
              </g>
            );
          })}
          <path d={`${smoothPath(pts)} L${pts[pts.length - 1][0]},${H - pad.b} L${pts[0][0]},${H - pad.b} Z`} fill="url(#area-taught)" />
          <path d={smoothPath(pts)} fill="none" stroke="#9F1239" strokeWidth="3" strokeLinecap="round" />
          {weeks[peak].n > 0 && (
            <g>
              <circle cx={pts[peak][0]} cy={pts[peak][1]} r="6" fill="#9F1239" stroke="#fff" strokeWidth="3" />
              <rect x={labelX(pts[peak][0]) - 34} y={pts[peak][1] - 34} width="68" height="22" rx="11" fill="#fff" stroke="#9F1239" />
              <text x={labelX(pts[peak][0])} y={pts[peak][1] - 19} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#9F1239">
                {weeks[peak].n} buổi
              </text>
            </g>
          )}
          {weeks.map((w, i) =>
            i % 2 === 1 || i === 0 ? (
              <text key={w.start} x={pts[i][0]} y={H - 6} textAnchor={i === weeks.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize="11" fill="#8a7a7c">
                {w.label}
              </text>
            ) : null,
          )}
        </svg>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
          <h2 className="font-bold">Lịch dạy hôm nay</h2>
          <ul className="mt-3 divide-y divide-rose-line/70">
            {todayList.length ? (
              todayList.map((s) => {
                const st = crm.students.find((x) => x.studentId === s.studentId);
                return (
                  <li key={s.sessionId}>
                    <button type="button" onClick={() => onOpenSession(s)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-wine">
                      <span className="grid h-11 w-14 shrink-0 place-items-center rounded-xl bg-blush text-sm font-bold tabular-nums text-wine">{timeLabel(s.start)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{s.studentName}</span>
                        <span className="block truncate text-xs text-ink-soft">{[st?.course, s.topic].filter(Boolean).join(" · ") || `${s.duration} phút`}</span>
                      </span>
                      <Badge className={SESSION_STATUS_STYLE[s.status]}>{SESSION_STATUS_LABEL[s.status]}</Badge>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="py-2.5 text-sm text-ink-soft">Hôm nay không có buổi dạy.</li>
            )}
          </ul>
        </section>

        <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
          <h2 className="font-bold">Tiến độ khóa học</h2>
          <ul className="mt-3 space-y-3.5">
            {progress.length ? (
              progress.map(({ s, st }) => (
                <li key={s.studentId}>
                  <button type="button" onClick={() => onOpen(s.studentId)} className="block w-full text-left hover:text-wine">
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-semibold">{s.name}</span>
                      <span className={`shrink-0 tabular-nums ${st.remaining <= 3 ? "font-semibold text-wine" : "text-ink-soft"}`}>
                        {st.used}/{s.totalSessions || "?"} · còn {st.remaining}
                      </span>
                    </span>
                    <span className="mt-1.5 block">
                      <Progress value={st.progress} tone={st.remaining <= 3 ? "bg-wine" : "bg-[#cf4f75]"} />
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="text-sm text-ink-soft">Chưa có học viên đang học.</li>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}

/* ============================== Danh sách học viên ============================== */

export function StudentsPanel({ crm, api, mutate, onOpen, onOpenSession, onNew, onImport, importing, demo }: { crm: Crm; api: Api; mutate: Mutate; onOpen: (id: string) => void; onOpenSession: (s: Session) => void; onNew: () => void; onImport: () => void; importing: boolean; demo: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const now = nowVn();
  const rows = useMemo(() => crm.students.map((s) => ({ s, st: statsOf(s, crm, now) })), [crm, now]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { "": crm.students.length };
    crm.students.forEach((s) => (c[s.status] = (c[s.status] || 0) + 1));
    return c;
  }, [crm.students]);

  const filtered = rows
    .filter(({ s }) => !status || s.status === status)
    .filter(({ s }) => {
      const n = q.trim().toLowerCase();
      if (!n) return true;
      const digits = n.replace(/\D/g, "");
      return s.name.toLowerCase().includes(n) || s.course.toLowerCase().includes(n) || s.studentId.toLowerCase().includes(n) || (digits.length >= 3 && s.phone.includes(digits));
    })
    .sort((a, b) => (a.st.next?.start || "9999").localeCompare(b.st.next?.start || "9999") || a.s.name.localeCompare(b.s.name, "vi"));


  return (
    <div className="space-y-5">
      <StudentsDashboard crm={crm} onOpen={onOpen} onOpenSession={onOpenSession} />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="border-l-4 border-wine pl-2.5 text-lg font-bold">Danh sách học viên</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onImport} disabled={demo || importing} className="btn btn-ghost min-h-10 px-4 text-sm" title="Lấy hồ sơ, điểm danh và học phí mới nhất từ file FLUENT WITH ANNIE | HỆ THỐNG QUẢN LÝ HỌC VIÊN">
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" className={importing ? "animate-spin" : ""}>
              <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.9h-3.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {importing ? "Đang cập nhật…" : "Cập nhật từ sheet cũ"}
          </button>
          <button type="button" onClick={onNew} className="btn btn-primary min-h-10 px-4 text-sm">
            Thêm học viên
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, số điện thoại, khóa học…" className="field" aria-label="Tìm học viên" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo trạng thái">
          {(["", ...STUDENT_STATUSES] as string[]).map((k) => (
            <button
              key={k || "all"}
              type="button"
              onClick={() => setStatus(k)}
              aria-pressed={status === k}
              className={`min-h-10 rounded-full px-3.5 text-sm font-semibold transition-colors ${status === k ? "bg-wine text-white" : "glass-chip text-ink-soft hover:text-wine"}`}
            >
              {k ? STUDENT_STATUS_LABEL[k] : "Tất cả"} <span className="opacity-70">{counts[k] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ s, st }) => (
            <div key={s.studentId} className="glass-strong flex flex-col rounded-[1.5rem] transition-transform hover:-translate-y-0.5">
            <button type="button" onClick={() => onOpen(s.studentId)} className="flex flex-1 flex-col rounded-t-[1.5rem] p-4 pb-3 text-left md:p-5 md:pb-3">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-[1.0625rem] font-bold">{s.name}</span>
                  <span className="block truncate text-sm text-ink-soft">{[s.course, s.job].filter(Boolean).join(" · ") || s.studentId}</span>
                </span>
                <Badge className={STUDENT_STATUS_STYLE[s.status] || "bg-zinc-100"}>{STUDENT_STATUS_LABEL[s.status] || s.status}</Badge>
              </span>
              <span className="mt-4 flex items-baseline justify-between text-sm">
                <span>
                  <b className="text-lg tabular-nums">{st.used}</b>
                  <span className="text-ink-soft">/{s.totalSessions || "?"} buổi</span>
                </span>
                <span className={st.remaining <= 3 && s.status === "ACTIVE" ? "font-semibold text-wine" : "text-ink-soft"}>Còn {st.remaining} buổi</span>
              </span>
              <span className="mt-2">
                <Progress value={st.progress} />
              </span>
              <span className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                {st.debt === null ? (
                  <Badge className="bg-zinc-100 text-zinc-600">Chưa nhập học phí</Badge>
                ) : st.debt > 0 ? (
                  <Badge className="bg-red-100 text-red-900">Nợ {vndShort(st.debt)}</Badge>
                ) : (
                  <Badge className="bg-emerald-100 text-emerald-900">Đã đóng đủ</Badge>
                )}
                {st.overdue.length > 0 && <Badge className="bg-amber-100 text-amber-900">{st.overdue.length} buổi chưa điểm danh</Badge>}
                {!s.email && s.status === "ACTIVE" && <Badge className="bg-zinc-100 text-zinc-600">Chưa có email</Badge>}
              </span>
              <span className="mt-3 text-sm text-ink-soft">{st.next ? <>Buổi tới: <b className="text-ink">{sessionLabel(st.next.start)}</b></> : s.schedule ? `Lịch: ${s.schedule}` : "Chưa có lịch học"}</span>
            </button>
            <MeetRow student={s} api={api} demo={demo} mutate={mutate} />
            </div>
          ))}
        </div>
      ) : (
        <p className="glass-strong rounded-[1.5rem] p-8 text-center text-ink-soft">
          {crm.students.length ? "Không có học viên nào khớp bộ lọc." : "Chưa có học viên. Bấm “Thêm học viên”, chuyển từ khách đăng ký học thử, hoặc nhập từ file quản lý cũ."}
        </p>
      )}
    </div>
  );
}

/** "abc-defg-hij" hoặc "meet.google.com/abc-defg-hij" → "https://meet.google.com/abc-defg-hij" */
export function normalizeMeet(v: string): string {
  const t = v.trim();
  if (!t) return "";
  const code = t.match(/^([a-z]{3}-[a-z]{4}-[a-z]{3})$/i);
  if (code) return `https://meet.google.com/${code[1].toLowerCase()}`;
  if (/^meet\.google\.com\//i.test(t)) return `https://${t}`;
  return t;
}

function MeetRow({ student, api, demo, mutate }: { student: Student; api: Api; demo: boolean; mutate: Mutate }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(student.meetLink || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const link = student.meetLink;

  async function save(e: FormEvent) {
    e.preventDefault();
    const v = normalizeMeet(value);
    if (v && !/^https:\/\/meet\.google\.com\/[a-z0-9-]+/i.test(v)) {
      setErr("Dán link dạng https://meet.google.com/abc-defg-hij");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ student: Student; calendarUpdated?: number }>("adminStudentSave", { student: { studentId: student.studentId, meetLink: v } });
      mutate((c) => ({ ...c, students: c.students.map((x) => (x.studentId === r.student.studentId ? r.student : x)) }));
      setEditing(false);
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* trình duyệt chặn sao chép */
    }
  }

  if (editing)
    return (
      <form onSubmit={save} className="border-t border-rose-line/70 px-4 py-3 md:px-5">
        <label className="block text-xs font-semibold text-ink-soft" htmlFor={`meet-${student.studentId}`}>
          Link Google Meet riêng của {student.name}
        </label>
        <div className="mt-1.5 flex gap-2">
          <input id={`meet-${student.studentId}`} value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" className="field min-h-10 flex-1 py-2 text-sm" autoFocus />
          <button className="btn btn-primary min-h-10 px-4 text-sm" disabled={busy || demo}>
            {busy ? "…" : "Lưu"}
          </button>
        </div>
        {err && <p className="mt-1.5 text-xs font-medium text-[#b4320c]">{err}</p>}
        <button type="button" onClick={() => { setEditing(false); setValue(link || ""); setErr(""); }} className="mt-1.5 text-xs font-semibold text-ink-soft hover:text-ink">
          Thôi
        </button>
      </form>
    );

  return (
    <div className="flex items-center gap-2 border-t border-rose-line/70 px-4 py-2.5 md:px-5">
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className={link ? "shrink-0 text-emerald-600" : "shrink-0 text-ink-soft/60"}>
        <rect x="2.5" y="5" width="10.5" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="m13 9 4.5-2.5v7L13 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
      {link ? (
        <>
          <a href={link} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate text-sm font-semibold tabular-nums text-wine hover:underline" title={`Mở ${link}`}>
            {link.replace(/^https:\/\/(meet\.google\.com\/)?/, "") || link}
          </a>
          <button type="button" onClick={copy} className="rounded-full px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-blush hover:text-wine">
            {copied ? "Đã chép" : "Chép"}
          </button>
          <button type="button" onClick={() => setEditing(true)} className="rounded-full px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-blush hover:text-wine" aria-label={`Sửa link Meet của ${student.name}`}>
            Sửa
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="flex-1 text-left text-sm font-semibold text-ink-soft hover:text-wine">
          + Thêm link Google Meet
        </button>
      )}
    </div>
  );
}

/* ============================== Hồ sơ học viên ============================== */

type DrawerTab = "sessions" | "payments" | "care" | "info";

export function StudentDrawer({ student, crm, api, demo, mutate, onClose, onOpenSession, leads = [] }: { student: Student | null; crm: Crm; api: Api; demo: boolean; mutate: Mutate; onClose: () => void; onOpenSession: (s: Session) => void; leads?: Lead[] }) {
  const isNew = !student;
  const [tab, setTab] = useState<DrawerTab>(isNew ? "info" : "sessions");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [newPayment, setNewPayment] = useState(false);
  const [generate, setGenerate] = useState(false);
  const st = student ? statsOf(student, crm) : null;
  const nums = st ? sessionNumbers(st.sessions) : {};

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  async function quickMark(s: Session, status: string) {
    setMsg(null);
    try {
      const r = await api<{ session: Session }>("adminSessionSave", { session: { sessionId: s.sessionId, status } });
      mutate((c) => ({ ...c, sessions: c.sessions.map((x) => (x.sessionId === s.sessionId ? r.session : x)) }));
    } catch (e) {
      setMsg({ type: "err", text: errText(e) });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-wine-night/30 backdrop-blur-sm md:p-4" role="dialog" aria-modal="true" aria-label={student ? `Hồ sơ ${student.name}` : "Thêm học viên"} onClick={onClose}>
      <div className="glass-strong flex h-full w-full max-w-2xl flex-col overflow-hidden bg-cream/92 md:rounded-[2rem]" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-rose-line/70 px-5 pt-4 md:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-extrabold tracking-[-0.015em]">{student ? student.name : "Thêm học viên mới"}</h2>
              {student && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
                  <span>{student.studentId}</span>
                  {student.course && <span>· {student.course}</span>}
                  <Badge className={STUDENT_STATUS_STYLE[student.status] || "bg-zinc-100"}>{STUDENT_STATUS_LABEL[student.status] || student.status}</Badge>
                </p>
              )}
            </div>
            <button type="button" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-blush" aria-label="Đóng">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {student && st && (
            <>
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {(
                  [
                    ["Đã học", `${st.used}/${student.totalSessions || "?"}`],
                    ["Còn lại", `${st.remaining} buổi`],
                    ["Đã đóng", vndShort(st.paid)],
                    ["Còn nợ", st.debt === null ? "—" : st.debt > 0 ? vndShort(st.debt) : "0"],
                  ] as const
                ).map(([k, v], i) => (
                  <div key={k} className={`rounded-2xl px-2 py-3 ${i === 3 && st.debt && st.debt > 0 ? "bg-red-50" : "bg-white/70"}`}>
                    <p className="text-[0.6875rem] font-semibold text-ink-soft">{k}</p>
                    <p className={`mt-0.5 text-[0.9375rem] font-extrabold tabular-nums ${i === 3 && st.debt && st.debt > 0 ? "text-red-800" : ""}`}>{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3">
                <Progress value={st.progress} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {student.phone && (
                  <>
                    <a href={`tel:${student.phone}`} className="rounded-full bg-wine px-3.5 py-1.5 font-semibold text-white">
                      Gọi {student.phone}
                    </a>
                    <a href={`https://zalo.me/${student.phone}`} target="_blank" rel="noopener" className="rounded-full border border-wine/40 px-3.5 py-1.5 font-semibold text-wine">
                      Zalo
                    </a>
                  </>
                )}
                {student.meetLink && (
                  <a href={student.meetLink} target="_blank" rel="noopener" className="rounded-full border border-wine/40 px-3.5 py-1.5 font-semibold text-wine">
                    Mở Google Meet
                  </a>
                )}
              </div>
            </>
          )}

          <nav className="mt-4 flex gap-1" aria-label="Mục hồ sơ">
            {(
              [
                ["sessions", `Buổi học${st ? ` (${st.sessions.filter((s) => s.status !== "CANCELLED").length})` : ""}`],
                ["payments", `Học phí${st ? ` (${st.payments.length})` : ""}`],
                ["care", "Gia hạn & giới thiệu"],
                ["info", "Thông tin"],
              ] as [DrawerTab, string][]
            )
              .filter(([k]) => !isNew || k === "info")
              .map(([k, label]) => (
                <button key={k} type="button" onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined} className={`border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === k ? "border-wine text-wine" : "border-transparent text-ink-soft hover:text-ink"}`}>
                  {label}
                </button>
              ))}
          </nav>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 md:px-7">
          <Notice msg={msg} />

          {tab === "sessions" && student && st && (
            <>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setGenerate(true)} className="btn btn-primary min-h-10 px-4 text-sm" disabled={demo}>
                  Tạo lịch các buổi còn lại{st.unscheduled ? ` (${st.unscheduled})` : ""}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSession({ sessionId: "", studentId: student.studentId, studentName: student.name, start: "", duration: student.duration || 60, status: "SCHEDULED", topic: "", content: "", homework: "", feedback: "", makeup: "", calendarEventId: "", createdAt: "", updatedAt: "" })}
                  className="btn btn-ghost min-h-10 px-4 text-sm"
                >
                  Thêm 1 buổi
                </button>
              </div>
              {student.schedule && <p className="text-sm text-ink-soft">Lịch cố định: {student.schedule}</p>}

              {st.sessions.length ? (
                <ol className="space-y-2">
                  {st.sessions.map((s) => (
                    <li key={s.sessionId} className={`rounded-2xl border border-white bg-white/70 p-3 ${s.status === "SCHEDULED" && s.start < nowVn() ? "ring-2 ring-amber-300" : ""}`}>
                      <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blush text-sm font-bold tabular-nums text-wine">{nums[s.sessionId] || "–"}</span>
                        <button type="button" onClick={() => onOpenSession(s)} className="min-w-0 flex-1 text-left">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold tabular-nums">{sessionLabel(s.start)}</span>
                            <Badge className={SESSION_STATUS_STYLE[s.status]}>{SESSION_STATUS_LABEL[s.status]}</Badge>
                            {s.makeup && <Badge className="bg-indigo-100 text-indigo-900">Học bù</Badge>}
                          </span>
                          <span className="mt-0.5 block truncate text-sm text-ink-soft">{s.topic || (s.status === "SCHEDULED" ? "Chưa ghi chủ đề" : "")}</span>
                          {s.homework && <span className="mt-0.5 block truncate text-xs text-ink-soft">Bài tập: {s.homework}</span>}
                          {s.meetLog && <span className="mt-0.5 block truncate text-xs font-medium text-emerald-800">{s.meetLog}</span>}
                        </button>
                      </div>
                      {s.status === "SCHEDULED" && s.start.slice(0, 10) <= nowVn().slice(0, 10) && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 pl-12">
                          {(["PRESENT", "EXCUSED", "ABSENT"] as const).map((k) => (
                            <button key={k} type="button" onClick={() => quickMark(s, k)} disabled={demo} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${SESSION_STATUS_STYLE[k]} hover:opacity-80`}>
                              {SESSION_STATUS_LABEL[k]}
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="rounded-2xl bg-white/60 p-5 text-sm text-ink-soft">Chưa có buổi học nào. Bấm “Tạo lịch các buổi còn lại” để tạo theo lịch cố định.</p>
              )}
            </>
          )}

          {tab === "payments" && student && st && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-ink-soft">
                  Học phí khóa: <b className="text-ink">{Number(student.fee) ? vnd(Number(student.fee)) : "chưa nhập"}</b>
                </p>
                <button type="button" onClick={() => setNewPayment(true)} className="btn btn-primary min-h-10 px-4 text-sm">
                  Ghi nhận đóng tiền
                </button>
              </div>
              {st.payments.length ? (
                <ul className="divide-y divide-rose-line/70 rounded-2xl bg-white/70">
                  {st.payments.map((p) => (
                    <PaymentRow key={p.paymentId} p={p} api={api} demo={demo} mutate={mutate} setMsg={setMsg} />
                  ))}
                </ul>
              ) : (
                <p className="rounded-2xl bg-white/60 p-5 text-sm text-ink-soft">Chưa có khoản đóng tiền nào.</p>
              )}
            </>
          )}

          {tab === "care" && student && st && <CarePanel student={student} st={st} api={api} demo={demo} leads={leads} />}

          {tab === "info" && <StudentForm student={student} api={api} demo={demo} mutate={mutate} setMsg={setMsg} onCreated={onClose} />}
        </div>
      </div>

      {newPayment && student && (
        <PaymentDialog studentId={student.studentId} suggest={st?.debt && st.debt > 0 ? st.debt : 0} api={api} mutate={mutate} onClose={() => setNewPayment(false)} onDone={(t) => setMsg({ type: "ok", text: t })} />
      )}
      {generate && student && st && <GenerateDialog student={student} unscheduled={st.unscheduled} api={api} mutate={mutate} onClose={() => setGenerate(false)} onDone={(t) => setMsg({ type: "ok", text: t })} />}
    </div>
  );
}

function PaymentRow({ p, api, demo, mutate, setMsg }: { p: Payment; api: Api; demo: boolean; mutate: Mutate; setMsg: (m: { type: "ok" | "err"; text: string } | null) => void }) {
  const [confirm, setConfirm] = useState(false);
  async function remove() {
    try {
      await api("adminPaymentDelete", { paymentId: p.paymentId });
      mutate((c) => ({ ...c, payments: c.payments.filter((x) => x.paymentId !== p.paymentId) }));
      setMsg({ type: "ok", text: "Đã xóa khoản thanh toán." });
    } catch (e) {
      setMsg({ type: "err", text: errText(e) });
    }
  }
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-bold tabular-nums">{vnd(p.amount)}</span>
        <span className="block truncate text-xs text-ink-soft">{[p.date ? dayLabel(p.date) : "Chưa rõ ngày", p.method, p.note].filter(Boolean).join(" · ")}</span>
      </span>
      {confirm ? (
        <span className="flex gap-1.5">
          <button type="button" onClick={remove} disabled={demo} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white">
            Xóa
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-ink-soft">
            Thôi
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-blush" aria-label={`Xóa khoản ${vnd(p.amount)}`}>
          Xóa
        </button>
      )}
    </li>
  );
}

function StudentForm({ student, api, demo, mutate, setMsg, onCreated }: { student: Student | null; api: Api; demo: boolean; mutate: Mutate; setMsg: (m: { type: "ok" | "err"; text: string } | null) => void; onCreated: () => void }) {
  const [f, setF] = useState(() => ({
    name: student?.name || "",
    phone: student?.phone || "",
    email: student?.email || "",
    job: student?.job || "",
    course: student?.course || "",
    status: student?.status || "ACTIVE",
    totalSessions: String(student?.totalSessions ?? 24),
    fee: student ? (Number(student.fee) ? Number(student.fee).toLocaleString("vi-VN") : "") : "9.600.000",
    startDate: student?.startDate?.slice(0, 10) || "",
    endDate: student?.endDate?.slice(0, 10) || "",
    schedule: student?.schedule || "",
    duration: String(student?.duration || 60),
    meetLink: student?.meetLink || "",
    goal: student?.goal || "",
    notes: student?.notes || "",
  }));
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ student: Student }>("adminStudentSave", { student: { ...f, meetLink: normalizeMeet(f.meetLink), studentId: student?.studentId } });
      mutate((c) => ({ ...c, students: student ? c.students.map((s) => (s.studentId === r.student.studentId ? r.student : s)) : [...c.students, r.student] }));
      setMsg({ type: "ok", text: student ? "Đã lưu thông tin học viên." : `Đã thêm học viên ${r.student.studentId}.` });
      if (!student) setTimeout(onCreated, 600);
    } catch (err) {
      setMsg({ type: "err", text: errText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Họ và tên *">
          <input required value={f.name} onChange={set("name")} className="field" />
        </Field>
        <Field label="Số điện thoại/Zalo">
          <input type="tel" value={f.phone} onChange={set("phone")} className="field" />
        </Field>
        <Field label="Email" hint="Dùng để gửi email nhắc học trước 30 phút, kèm link Meet.">
          <input type="email" value={f.email} onChange={set("email")} className="field" />
        </Field>
        <Field label="Nghề nghiệp/Chức vụ">
          <input value={f.job} onChange={set("job")} className="field" />
        </Field>
        <Field label="Khóa học">
          <input value={f.course} onChange={set("course")} className="field" placeholder="BA - FOUNDATION" list="course-list" />
          <datalist id="course-list">
            <option value="BA - FOUNDATION" />
            <option value="BE - FOUNDATION" />
            <option value="Communication" />
            <option value="Business English Coaching 1-1" />
          </datalist>
        </Field>
        <Field label="Trạng thái">
          <select value={f.status} onChange={set("status")} className="field">
            {STUDENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STUDENT_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Học phí khóa (VNĐ)">
          <input inputMode="numeric" value={f.fee} onChange={set("fee")} className="field tabular-nums" placeholder="9.600.000" />
        </Field>
        <Field label="Số buổi của khóa">
          <input inputMode="numeric" value={f.totalSessions} onChange={set("totalSessions")} className="field tabular-nums" />
        </Field>
        <Field label="Ngày bắt đầu">
          <input type="date" value={f.startDate} onChange={set("startDate")} className="field" />
        </Field>
        <Field label="Ngày kết thúc dự kiến">
          <input type="date" value={f.endDate} onChange={set("endDate")} className="field" />
        </Field>
      </div>
      <Field label="Lịch học cố định" hint="Viết theo mẫu: T3 20:30; T5 21:30; T7 08:00 (CN cho Chủ nhật).">
        <input value={f.schedule} onChange={set("schedule")} className="field" placeholder="T3 20:30; T5 21:30" />
        <SchedulePreview text={f.schedule} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
        <Field label="Thời lượng (phút)">
          <input inputMode="numeric" value={f.duration} onChange={set("duration")} className="field tabular-nums" />
        </Field>
        <Field label="Link Google Meet riêng" hint="Dán link phòng Meet của học viên này. Lịch trên Google Calendar sẽ dùng link này. Để trống thì hệ thống tự tạo khi xếp lịch.">
          <input value={f.meetLink} onChange={set("meetLink")} className="field" placeholder="https://meet.google.com/…" />
        </Field>
      </div>
      <Field label="Mục tiêu">
        <input value={f.goal} onChange={set("goal")} className="field" />
      </Field>
      <Field label="Ghi chú giáo viên" hint="Điểm mạnh, điểm cần cải thiện, mục tiêu giai đoạn tiếp theo.">
        <textarea rows={4} value={f.notes} onChange={set("notes")} className="field leading-relaxed" />
      </Field>
      <button className="btn btn-primary w-full" disabled={busy || demo}>
        {busy ? "Đang lưu…" : student ? "Lưu thông tin" : "Thêm học viên"}
      </button>
    </form>
  );
}

function PaymentDialog({ studentId, suggest, api, mutate, onClose, onDone }: { studentId: string; suggest: number; api: Api; mutate: Mutate; onClose: () => void; onDone: (t: string) => void }) {
  const [f, setF] = useState({ amount: suggest ? suggest.toLocaleString("vi-VN") : "", date: nowVn().slice(0, 10), method: "Chuyển khoản", reference: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ payment: Payment }>("adminPaymentSave", { payment: { ...f, studentId } });
      mutate((c) => ({ ...c, payments: [...c.payments, r.payment] }));
      onDone(`Đã ghi nhận ${vnd(r.payment.amount)}.`);
      onClose();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Ghi nhận đóng học phí" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Số tiền (VNĐ) *" hint={suggest ? `Còn nợ ${vnd(suggest)}` : undefined}>
            <input required inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className="field tabular-nums" autoFocus />
          </Field>
          <Field label="Ngày đóng">
            <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className="field" />
          </Field>
          <Field label="Hình thức">
            <select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} className="field">
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Mã giao dịch">
            <input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} className="field" />
          </Field>
        </div>
        <Field label="Ghi chú">
          <input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className="field" placeholder="Đợt 2, học phí khóa 24 buổi…" />
        </Field>
        {err && <p className="text-sm font-medium text-[#b4320c]">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? "Đang lưu…" : "Ghi nhận"}
        </button>
      </form>
    </Modal>
  );
}

function GenerateDialog({ student, unscheduled, api, mutate, onClose, onDone }: { student: Student; unscheduled: number; api: Api; mutate: Mutate; onClose: () => void; onDone: (t: string) => void }) {
  const [from, setFrom] = useState(() => {
    const today = nowVn().slice(0, 10);
    const start = student.startDate?.slice(0, 10) || "";
    return start > today ? start : today;
  });
  const [count, setCount] = useState(String(unscheduled || 4));
  const [calendar, setCalendar] = useState(true);
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const slots = parseSchedule(student.schedule);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ created: Session[]; student: Student; calendarErrors: number; message?: string }>("adminGenerateSessions", { studentId: student.studentId, from, count, calendar, notify });
      mutate((c) => ({ ...c, sessions: [...c.sessions, ...r.created], students: c.students.map((s) => (s.studentId === r.student.studentId ? r.student : s)) }));
      onDone(
        r.created.length
          ? `Đã tạo ${r.created.length} buổi, từ ${sessionLabel(r.created[0].start)} đến ${sessionLabel(r.created[r.created.length - 1].start)}.${calendar ? (r.calendarErrors ? ` ${r.calendarErrors} buổi chưa vào được Google Calendar.` : " Đã thêm vào Google Calendar.") : ""}`
          : r.message || "Không có buổi nào cần tạo.",
      );
      onClose();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Tạo lịch các buổi học" onClose={onClose}>
      {slots.length ? (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm leading-relaxed text-ink-soft">
            Theo lịch cố định <b className="text-ink">{student.schedule}</b>. Ngày đã có buổi học sẽ được bỏ qua.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Bắt đầu từ ngày">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field" />
            </Field>
            <Field label="Số buổi cần tạo" hint={`Khóa còn ${unscheduled} buổi chưa có lịch.`}>
              <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} className="field tabular-nums" />
            </Field>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={calendar} onChange={(e) => setCalendar(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#9F1239]" />
            Thêm vào Google Calendar của Annie {student.meetLink ? "(dùng link Meet sẵn có)" : "(tự tạo 1 link Google Meet cố định cho học viên)"}
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!calendar || !student.email} className="mt-0.5 h-5 w-5 accent-[#9F1239]" />
            Gửi lời mời lịch cho học viên {student.email ? `(${student.email})` : "(học viên chưa có email)"}
          </label>
          {err && <p className="text-sm font-medium text-[#b4320c]">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Đang tạo lịch…" : "Tạo lịch"}
          </button>
        </form>
      ) : (
        <p className="text-sm leading-relaxed text-ink-soft">Học viên chưa có lịch học cố định hợp lệ. Vào mục Thông tin, điền lịch theo mẫu “T3 20:30; T5 21:30” rồi quay lại đây.</p>
      )}
    </Modal>
  );
}

/* ---------- Gia hạn & giới thiệu ---------- */

export const refCodeOf = (studentId: string) => studentId.toLowerCase().replace(/[^a-z0-9]/g, "");

function CarePanel({ student, st, api, demo, leads }: { student: Student; st: ReturnType<typeof statsOf>; api: Api; demo: boolean; leads: Lead[] }) {
  const code = refCodeOf(student.studentId);
  const link = `${site.siteUrl.replace(/\/$/, "")}/?ref=${code}`;
  const referred = leads.filter((l) => l.ref === code);
  const paid = referred.filter((l) => l.status === "PAID").length;
  const first = student.name.trim().split(/\s+/).pop();
  const share = `Mình đang học tiếng Anh giao tiếp công việc 1-1 với Coach Annie. Bạn đăng ký học thử miễn phí qua link này nhé: ${link}`;
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      /* trình duyệt chặn sao chép */
    }
  }
  async function send(renewal: boolean) {
    setBusy(renewal ? "renew" : "progress");
    setMsg(null);
    try {
      const r = await api<{ sentTo: string }>("adminSendProgress", { studentId: student.studentId, renewal });
      setMsg({ type: "ok", text: `Đã gửi tới ${r.sentTo}.` });
    } catch (e) {
      setMsg({ type: "err", text: errText(e) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5">
      <Notice msg={msg} />
      <section className="rounded-2xl bg-white/70 p-4">
        <h3 className="font-bold">Tổng kết và gia hạn</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          Email gồm số buổi đã học, chuyên cần và các chủ đề đã học. Khi học viên còn 3 buổi trở xuống, hệ thống tự gửi bản có lời mời học tiếp vào sáng hôm sau (mỗi khóa 1 lần).
          {student.renewalSentAt ? ` Đã gửi mời gia hạn ngày ${dayLabel(student.renewalSentAt.slice(0, 10))}.` : ""}
        </p>
        {!student.email && <p className="mt-2 text-sm font-medium text-[#b4320c]">Học viên chưa có email. Thêm ở mục Thông tin.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => send(false)} disabled={demo || !student.email || !!busy} className="btn btn-ghost min-h-10 px-4 text-sm">
            {busy === "progress" ? "Đang gửi…" : "Gửi tổng kết tiến độ"}
          </button>
          <button type="button" onClick={() => send(true)} disabled={demo || !student.email || !!busy} className="btn btn-primary min-h-10 px-4 text-sm">
            {busy === "renew" ? "Đang gửi…" : `Gửi mời gia hạn (còn ${st.remaining} buổi)`}
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white/70 p-4">
        <h3 className="font-bold">Link giới thiệu của {student.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Bạn bè đăng ký học thử qua link này sẽ hiện “Học viên giới thiệu: {student.name}” trong danh sách khách đăng ký.</p>
        <div className="mt-3 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-xl bg-blush px-3 py-2 text-sm text-wine-deep">{link}</code>
          <button type="button" onClick={() => copy(link, "link")} className="btn btn-ghost min-h-10 shrink-0 px-4 text-sm">
            {copied === "link" ? "Đã chép" : "Chép link"}
          </button>
        </div>
        <button type="button" onClick={() => copy(share, "share")} className="mt-2 text-sm font-semibold text-wine hover:underline">
          {copied === "share" ? "Đã chép tin nhắn" : `Chép tin nhắn mẫu để ${first} gửi bạn bè`}
        </button>
        <p className="mt-3 text-sm">
          Đã giới thiệu: <b>{referred.length}</b> khách{referred.length ? `, ${paid} đã đóng học phí` : ""}.
        </p>
        {referred.length > 0 && <p className="mt-1 text-xs text-ink-soft">{referred.map((l) => l.name).join(", ")}</p>}
      </section>
    </div>
  );
}

/* ============================== Sửa 1 buổi học / điểm danh ============================== */

export function SessionDialog({ session, crm, api, demo, mutate, onClose }: { session: Session; crm: Crm; api: Api; demo: boolean; mutate: Mutate; onClose: () => void }) {
  const isNew = !session.sessionId;
  const student = crm.students.find((s) => s.studentId === session.studentId);
  const [f, setF] = useState({
    start: session.start ? session.start.slice(0, 16) : `${nowVn().slice(0, 10)}T${parseSchedule(student?.schedule || "")[0]?.time || "20:00"}`,
    duration: String(session.duration || 60),
    status: session.status || "SCHEDULED",
    topic: session.topic,
    content: session.content,
    homework: session.homework,
    feedback: session.feedback,
    makeup: !!session.makeup,
  });
  const [calendar, setCalendar] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const conflicts = useMemo(() => {
    const candidate: Session = { ...session, start: f.start, duration: Number(f.duration) || 60, status: f.status as Session["status"] };
    return overlappingSessions(crm.sessions, candidate, session.sessionId);
  }, [crm.sessions, f.duration, f.start, f.status, session]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (conflicts.length) {
      setErr(`Khung giờ này bị trùng với: ${conflicts.map((s) => `${s.studentName} · ${sessionLabel(s.start)}`).join("; ")}. Vui lòng chọn giờ khác.`);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ session: Session }>("adminSessionSave", { session: { ...f, sessionId: session.sessionId || undefined, studentId: session.studentId }, calendar: isNew && calendar });
      mutate((c) => ({ ...c, sessions: isNew ? [...c.sessions, r.session] : c.sessions.map((x) => (x.sessionId === r.session.sessionId ? r.session : x)) }));
      onClose();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await api("adminSessionDelete", { sessionId: session.sessionId });
      mutate((c) => ({ ...c, sessions: c.sessions.filter((x) => x.sessionId !== session.sessionId) }));
      onClose();
    } catch (e2) {
      setErr(errText(e2));
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? `Thêm buổi học: ${session.studentName}` : `${session.studentName} · ${sessionLabel(session.start)}`} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Điểm danh</legend>
          <div className="flex flex-wrap gap-1.5">
            {SESSION_STATUSES.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setF({ ...f, status: k })}
                aria-pressed={f.status === k}
                className={`min-h-10 rounded-full px-3.5 text-sm font-semibold transition ${f.status === k ? `${SESSION_STATUS_STYLE[k]} ring-2 ring-wine ring-offset-2 ring-offset-cream` : "glass-chip text-ink-soft"}`}
              >
                {SESSION_STATUS_LABEL[k]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-soft">Vắng không phép vẫn tính là đã dùng 1 buổi. Vắng có phép và buổi hủy không tính.</p>
          {session.meetLog && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">Tự điểm danh từ Google Meet: {session.meetLog}</p>}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
          <Field label="Thời gian (giờ Việt Nam)">
            <input type="datetime-local" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} className="field" />
          </Field>
          <Field label="Thời lượng (phút)">
            <input inputMode="numeric" value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value })} className="field tabular-nums" />
          </Field>
        </div>
        {conflicts.length > 0 && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            Trùng giờ dạy với {conflicts.map((s) => `${s.studentName} · ${sessionLabel(s.start)}`).join("; ")}. Mỗi buổi được tính theo thời lượng đã nhập (mặc định 60 phút).
          </p>
        )}
        <Field label="Chủ đề / kỹ năng">
          <input value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} className="field" placeholder="Báo cáo tiến độ trong cuộc họp" />
        </Field>
        <Field label="Nội dung đã học">
          <textarea rows={2} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} className="field leading-relaxed" />
        </Field>
        <Field label="Bài tập về nhà">
          <textarea rows={2} value={f.homework} onChange={(e) => setF({ ...f, homework: e.target.value })} className="field leading-relaxed" />
        </Field>
        <Field label="Nhận xét">
          <textarea rows={2} value={f.feedback} onChange={(e) => setF({ ...f, feedback: e.target.value })} className="field leading-relaxed" />
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.makeup} onChange={(e) => setF({ ...f, makeup: e.target.checked })} className="h-5 w-5 accent-[#9F1239]" />
          Đây là buổi học bù
        </label>
        {isNew && (
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={calendar} onChange={(e) => setCalendar(e.target.checked)} className="h-5 w-5 accent-[#9F1239]" />
            Thêm vào Google Calendar của Annie
          </label>
        )}
        {!isNew && session.calendarEventId && <p className="text-xs text-ink-soft">Đổi giờ sẽ tự cập nhật Google Calendar. Chọn “Đã hủy” sẽ xóa sự kiện trên lịch.</p>}
        {err && <p className="text-sm font-medium text-[#b4320c]">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary flex-1" disabled={busy || demo || conflicts.length > 0}>
            {busy ? "Đang lưu…" : isNew ? "Thêm buổi học" : "Lưu"}
          </button>
          {!isNew &&
            (confirmDel ? (
              <button type="button" onClick={remove} disabled={busy || demo} className="btn min-h-[3.25rem] bg-red-600 px-5 text-white">
                Xác nhận xóa
              </button>
            ) : (
              <button type="button" onClick={() => setConfirmDel(true)} className="btn btn-ghost px-5">
                Xóa buổi
              </button>
            ))}
        </div>
      </form>
    </Modal>
  );
}

/* ============================== Lịch dạy tuần ============================== */

export function CalendarEventDialog({ session, crm, api, demo, mutate, onClose }: { session: Session; crm: Crm; api: Api; demo: boolean; mutate: Mutate; onClose: () => void }) {
  const isNew = !session.sessionId;
  const [f, setF] = useState({ eventType: session.eventType || "lesson", studentId: session.studentId || "", studentName: session.studentName || "", start: session.start ? session.start.slice(0, 16) : `${nowVn().slice(0, 10)}T20:00`, duration: String(session.duration || 60), note: session.note || "", calendar: !!session.calendarEventId || isNew });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const chosen = crm.students.find((s) => s.studentId === f.studentId);
  const title = f.eventType === "trial" ? "Học thử" : f.eventType === "test" ? "Test đầu vào" : "Buổi học";
  const conflicts = useMemo(() => overlappingSessions(crm.sessions, { ...session, start: f.start, duration: Number(f.duration) || 60, status: "SCHEDULED" }, session.sessionId), [crm.sessions, f.start, f.duration, session.sessionId]);
  async function save(e: FormEvent) {
    e.preventDefault(); setErr("");
    const name = f.eventType === "lesson" ? chosen?.name : f.studentName.trim();
    if (!name || (f.eventType === "lesson" && !f.studentId)) { setErr(f.eventType === "lesson" ? "Chọn học viên." : "Nhập tên khách hàng/học viên."); return; }
    if (!f.start || conflicts.length) { setErr(conflicts.length ? "Khung giờ này bị trùng với lịch khác. Hãy chọn giờ khác." : "Chọn ngày giờ."); return; }
    setBusy(true);
    try { const r = await api<{session:Session}>("adminSessionSave", { session: { ...session, eventType:f.eventType, studentId:f.eventType==="lesson"?f.studentId:"", studentName:name, start:f.start, duration:Number(f.duration)||60, status:"SCHEDULED", topic:title, note:f.note.trim() }, calendar:f.calendar });
      mutate((c)=>({...c,sessions:session.sessionId?c.sessions.map(x=>x.sessionId===r.session.sessionId?r.session:x):[...c.sessions,r.session]})); onClose();
    } catch(e) { setErr(errText(e,"Không lưu được lịch.")); } finally { setBusy(false); }
  }
  async function remove(){if(!session.sessionId)return;setBusy(true);try{await api("adminSessionDelete",{sessionId:session.sessionId});mutate(c=>({...c,sessions:c.sessions.filter(x=>x.sessionId!==session.sessionId)}));onClose();}catch(e){setErr(errText(e,"Không xóa được lịch."));}finally{setBusy(false);}}
  return <div className="fixed inset-0 z-[80] grid place-items-center bg-black/40 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><form onSubmit={save} className="glass-strong max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl p-5 shadow-2xl">
    <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{isNew?"Thêm lịch vào Calendar":"Chỉnh sửa lịch"}</h2><button type="button" onClick={onClose} className="glass-chip rounded-full px-3 py-1">Đóng</button></div>
    <label className="block text-sm font-semibold">Loại lịch<select value={f.eventType} onChange={e=>setF({...f,eventType:e.target.value as typeof f.eventType,studentId:"",studentName:""})} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3"><option value="lesson">Buổi học</option><option value="trial">Lịch học thử</option><option value="test">Lịch test đầu vào</option></select></label>
    {f.eventType==="lesson"?<label className="block text-sm font-semibold">Học viên<select required value={f.studentId} onChange={e=>setF({...f,studentId:e.target.value})} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3"><option value="">Chọn học viên</option>{crm.students.map(st=><option key={st.studentId} value={st.studentId}>{st.name}</option>)}</select></label>:<label className="block text-sm font-semibold">Tên khách hàng/học viên<input required value={f.studentName} onChange={e=>setF({...f,studentName:e.target.value})} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3" placeholder="Nhập tên người tham gia"/></label>}
    <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-semibold">Ngày giờ<input required type="datetime-local" value={f.start} onChange={e=>setF({...f,start:e.target.value})} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3"/></label><label className="block text-sm font-semibold">Thời lượng (phút)<input type="number" min="15" max="240" step="15" value={f.duration} onChange={e=>setF({...f,duration:e.target.value})} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3"/></label></div>
    <label className="block text-sm font-semibold">Ghi chú<textarea maxLength={3000} rows={4} value={f.note} onChange={e=>setF({...f,note:e.target.value})} className="mt-1 w-full rounded-xl border border-black/10 bg-white p-3" placeholder="Mục tiêu học thử, nội dung test, lưu ý chuẩn bị..."/></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.calendar} onChange={e=>setF({...f,calendar:e.target.checked})}/>Đồng bộ lên Google Calendar</label>
    {conflicts.length>0&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">Khung giờ bị trùng với {conflicts.map(x=>`${x.studentName} · ${timeLabel(x.start)}`).join(", ")}.</p>}{err&&<p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
    <div className="flex flex-wrap justify-between gap-2">{!isNew&&<button type="button" disabled={busy} onClick={remove} className="rounded-full border border-red-300 px-4 py-2 font-semibold text-red-700">Xóa lịch</button>}<div className="ml-auto flex gap-2"><button type="button" onClick={onClose} className="glass-chip rounded-full px-4 py-2">Hủy</button><button disabled={busy||demo||conflicts.length>0} className="rounded-full bg-wine px-5 py-2 font-bold text-white">{busy?"Đang lưu...":"Lưu lịch"}</button></div></div>
  </form></div>;
}

export function SchedulePanel({ crm, api, demo, mutate, onOpenSession, onOpenStudent, onAddEvent }: { crm: Crm; api: Api; demo: boolean; mutate: Mutate; onOpenSession: (s: Session) => void; onOpenStudent: (id: string) => void; onAddEvent: (start: string) => void }) {
  const today = nowVn().slice(0, 10);
  const [week, setWeek] = useState(() => mondayOf(today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const inWeek = crm.sessions.filter((s) => s.start.slice(0, 10) >= days[0] && s.start.slice(0, 10) <= days[6]).sort((a, b) => a.start.localeCompare(b.start));
  const overdue = crm.sessions.filter((s) => s.status === "SCHEDULED" && s.start < nowVn()).sort((a, b) => a.start.localeCompare(b.start));
  const nums = useMemo(() => {
    const out: Record<string, number> = {};
    crm.students.forEach((st) => Object.assign(out, sessionNumbers(crm.sessions.filter((s) => s.studentId === st.studentId))));
    return out;
  }, [crm]);
  const totals = (sid: string) => crm.students.find((s) => s.studentId === sid)?.totalSessions || 0;
  const active = inWeek.filter((s) => s.status !== "CANCELLED");
  const conflicts = findScheduleConflicts(active);
  const conflictSessionIds = new Set(conflicts.flatMap(([a, b]) => [a.sessionId, b.sessionId]));
  const marked = active.filter((s) => s.status !== "SCHEDULED");
  const [meetBusy, setMeetBusy] = useState(false);
  const [meetMessage, setMeetMessage] = useState("");
  const meetLast = crm.digest?.lastMeetSync;
  const meetAge = meetLast ? Date.now() - Date.parse(meetLast + "+07:00") : Infinity;
  const meetFresh = Number.isFinite(meetAge) && meetAge >= 0 && meetAge < 45 * 60000;
  let meetSummary: { marked?: number; created?: number; review?: number } = {};
  try { meetSummary = JSON.parse(crm.digest?.meetSyncSummary || "{}") || {}; } catch { /* dữ liệu phiên bản cũ */ }
  async function refreshMeet() {
    setMeetBusy(true);
    setMeetMessage("");
    try {
      const r = await api<Crm>("adminCrm");
      mutate(() => r);
      setMeetMessage("Đã tải dữ liệu điểm danh mới nhất từ CRM.");
    } catch (e) { setMeetMessage(errText(e)); }
    finally { setMeetBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><h2 className="border-l-4 border-wine pl-2.5 text-lg font-bold">Lịch dạy</h2><button type="button" disabled={demo} onClick={() => onAddEvent(`${today}T20:00`)} className="rounded-full bg-wine px-4 py-2 text-sm font-bold text-white disabled:opacity-50">+ Thêm lịch</button></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setWeek(addDays(week, -7))} className="glass-chip grid h-10 w-10 place-items-center rounded-full text-lg text-wine" aria-label="Tuần trước">
            ‹
          </button>
          <button type="button" onClick={() => setWeek(mondayOf(today))} className="glass-chip h-10 rounded-full px-4 text-sm font-semibold">
            {dayLabel(days[0]).slice(0, 5)} – {dayLabel(days[6])}
          </button>
          <button type="button" onClick={() => setWeek(addDays(week, 7))} className="glass-chip grid h-10 w-10 place-items-center rounded-full text-lg text-wine" aria-label="Tuần sau">
            ›
          </button>
        </div>
      </div>

      <p className="text-sm text-ink-soft">
        Tuần này: <b className="text-ink">{active.length} buổi</b>, đã điểm danh {marked.length}, tổng {active.reduce((n, s) => n + (Number(s.duration) || 60), 0) / 60} giờ dạy.
      </p>

      <section className="glass-strong rounded-[1.25rem] p-4" aria-label="Điểm danh Google Meet">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">Điểm danh Google Meet</h3>
          <button type="button" onClick={refreshMeet} disabled={demo || meetBusy} className="btn btn-ghost min-h-10 px-4 text-sm">{meetBusy ? "Đang tải…" : "Làm mới điểm danh"}</button>
        </div>
        <p className="mt-1 text-sm text-ink-soft">Tài khoản giáo viên: hungthai0408@gmail.com · Tự quét sau khi kết thúc cuộc họp, mỗi 15 phút.</p>
        <p className={`mt-1 text-sm font-semibold ${meetFresh ? "text-emerald-800" : "text-amber-800"}`}>{meetLast ? `Lần nhận dữ liệu: ${sessionLabel(meetLast)}${meetFresh ? "" : " · Cần kiểm tra đồng bộ"}` : "Chưa có dữ liệu đồng bộ Meet."}</p>
        {crm.digest?.meetSyncSummary && <p className="mt-1 text-xs text-ink-soft">Đợt có cuộc họp gần nhất: {meetSummary.marked || 0} điểm danh, {meetSummary.created || 0} buổi bổ sung, {meetSummary.review || 0} cần kiểm tra.</p>}
        {meetMessage && <p role="status" className="mt-2 text-sm">{meetMessage}</p>}
      </section>
      <div className="grid gap-3 lg:grid-cols-7">
        {days.map((d, i) => {
          const list = inWeek.filter((s) => s.start.startsWith(d));
          return (
            <section key={d} className={`flex min-h-0 flex-col rounded-[1.25rem] p-2 lg:p-1.5 xl:p-2.5 lg:min-h-[22rem] ${d === today ? "bg-wine/10 ring-2 ring-wine/40" : "glass-strong"}`} aria-label={`${WEEKDAYS[i]} ${dayLabel(d)}`}>
              <h3 className="flex items-baseline justify-between px-1 pb-2">
                <span className={`text-sm font-bold ${d === today ? "text-wine" : ""}`}>
                  <span className="lg:hidden">{WEEKDAYS[i]}</span>
                  <span className="hidden lg:inline">{DOW_SHORT[(i + 1) % 7]}</span>
                </span>
                <span className="text-xs tabular-nums text-ink-soft">{dayLabel(d).slice(0, 5)}</span>
              </h3>
              <button type="button" disabled={demo} onClick={() => onAddEvent(`${d}T20:00`)} className="mb-2 w-full rounded-lg border border-dashed border-wine/40 px-2 py-1.5 text-xs font-semibold text-wine disabled:opacity-50">+ Thêm lịch</button>
              <div className="space-y-1.5">
                {list.length ? (
                  list.map((s) => (
                    <button key={s.sessionId} type="button" onClick={() => onOpenSession(s)} className={`block w-full rounded-xl p-2.5 text-left text-sm transition hover:-translate-y-0.5 ${SESSION_STATUS_STYLE[s.status]} ${s.status === "SCHEDULED" ? "bg-white" : ""}`}>
                      <span className="flex items-center justify-between gap-1 text-xs font-bold tabular-nums">
                        <span>
                          {timeLabel(s.start)} · {s.duration}′
                        </span>
                        {conflictSessionIds.has(s.sessionId) && <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[0.625rem] font-bold text-red-800">Trùng giờ</span>}
                        {s.calendarEventId && (
                          <svg width="12" height="12" viewBox="0 0 20 20" aria-label="Đã có trên Google Calendar" className="shrink-0 opacity-70">
                            <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
                            <path d="M3 8.5h14" stroke="currentColor" strokeWidth="2" />
                          </svg>
                        )}
                      </span>
                      <span className="block text-[0.65rem] font-bold uppercase tracking-wide">{s.eventType === "trial" ? "Học thử" : s.eventType === "test" ? "Test đầu vào" : "Buổi học"}</span>
                      <span className="block font-semibold leading-snug [overflow-wrap:anywhere]">{s.studentName}</span>
                      {s.eventType && s.eventType !== "lesson" ? <span className="block text-xs opacity-80">{s.note || "Chưa có ghi chú"}</span> : <span className="block text-xs opacity-80">Buổi {nums[s.sessionId] || "–"}/{totals(s.studentId)}</span>}
                      {s.meetLog && <span className="mt-1 block text-xs font-medium">{s.meetMinutes !== "" && s.meetMinutes !== undefined ? `Meet: ${s.meetMinutes} phút` : "Có dữ liệu Meet"}{s.status === "SCHEDULED" ? " · Kiểm tra" : ""}</span>}
                    </button>
                  ))
                ) : (
                  <p className="px-1 py-2 text-xs text-ink-soft/70">Trống</p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {conflicts.length > 0 && (
        <div role="alert" className="rounded-[1.25rem] border border-red-200 bg-red-50/90 p-4">
          <p className="font-semibold text-red-900">{conflicts.length} cặp buổi học đang bị trùng giờ trong tuần này</p>
          <p className="mt-1 text-sm text-red-800">Đã tính khoảng dạy theo thời lượng từng buổi (mặc định 60 phút). Bấm vào buổi để đổi giờ.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {conflicts.slice(0, 12).map(([a, b]) => (
              <span key={`${a.sessionId}-${b.sessionId}`} className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-red-900">
                <button type="button" onClick={() => onOpenSession(a)} className="underline">{a.studentName} · {sessionLabel(a.start)}</button>
                <span>trùng với</span>
                <button type="button" onClick={() => onOpenSession(b)} className="underline">{b.studentName} · {sessionLabel(b.start)}</button>
              </span>
            ))}
          </div>
        </div>
      )}

      {overdue.length > 0 && (
        <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50/90 p-4">
          <p className="font-semibold text-amber-900">{overdue.length} buổi đã qua chưa điểm danh</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {overdue.slice(0, 12).map((s) => (
              <button key={s.sessionId} type="button" onClick={() => onOpenSession(s)} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100">
                {s.studentName} · {sessionLabel(s.start)}
              </button>
            ))}
          </div>
        </div>
      )}

      {!crm.sessions.length && (
        <p className="glass-strong rounded-[1.5rem] p-6 text-center text-sm text-ink-soft">
          Chưa có buổi học nào. Mở{" "}
          {crm.students[0] ? (
            <button type="button" className="font-semibold text-wine underline" onClick={() => onOpenStudent(crm.students[0].studentId)}>
              hồ sơ học viên
            </button>
          ) : (
            "hồ sơ học viên"
          )}{" "}
          và bấm “Tạo lịch các buổi còn lại”.
        </p>
      )}

      <CalendarLink crm={crm} api={api} demo={demo} mutate={mutate} />
    </div>
  );
}

function CalendarLink({ crm, api, demo, mutate }: { crm: Crm; api: Api; demo: boolean; mutate: Mutate }) {
  const now = nowVn();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const unsynced = crm.sessions.filter((s) => s.status === "SCHEDULED" && !s.calendarEventId && s.start > now).length;
  const toPlan = crm.students
    .filter((s) => s.status === "ACTIVE" && parseSchedule(s.schedule).length)
    .map((s) => ({ s, st: statsOf(s, crm, now) }))
    .filter(({ st }) => st.unscheduled > 0);
  const digest = crm.digest;

  async function run(key: string, fn: () => Promise<string>) {
    setBusy(key);
    setMsg(null);
    try {
      setMsg({ type: "ok", text: await fn() });
    } catch (e) {
      setMsg({ type: "err", text: errText(e) });
    } finally {
      setBusy("");
    }
  }
  const sync = () =>
    run("sync", async () => {
      const r = await api<{ added: number; errors: number; left: number; sessions: Session[] }>("adminSyncCalendar");
      mutate((c) => ({ ...c, sessions: r.sessions }));
      return `Đã đưa ${r.added} buổi lên Google Calendar.${r.errors ? ` ${r.errors} buổi bị lỗi.` : ""}${r.left ? ` Còn ${r.left} buổi, bấm thêm lần nữa.` : ""}`;
    });
  const planAll = () =>
    run("plan", async () => {
      let total = 0;
      for (const { s, st } of toPlan) {
        const r = await api<{ created: Session[]; student: Student }>("adminGenerateSessions", { studentId: s.studentId, count: st.unscheduled, calendar: true });
        total += r.created.length;
        mutate((c) => ({ ...c, sessions: [...c.sessions, ...r.created], students: c.students.map((x) => (x.studentId === r.student.studentId ? r.student : x)) }));
      }
      return `Đã xếp ${total} buổi cho ${toPlan.length} học viên và đưa lên Google Calendar.`;
    });
  const setDigest = (on: boolean) =>
    run("digest", async () => {
      const r = await api<{ digest: NonNullable<Crm["digest"]> }>("adminDigest", { on });
      mutate((c) => ({ ...c, digest: r.digest }));
      return on ? `Đã bật. Mỗi sáng ${r.digest.hour} giờ, email lịch dạy gửi tới ${r.digest.email}.` : "Đã tắt email lịch dạy mỗi sáng.";
    });
  const setReminders = (on: boolean) =>
    run("remind", async () => {
      const r = await api<{ digest: NonNullable<Crm["digest"]> }>("adminDigest", { studentReminders: on });
      mutate((c) => ({ ...c, digest: r.digest }));
      return on ? `Đã bật. Học viên có email sẽ nhận email nhắc khoảng ${r.digest.reminderMinutes || 30} phút trước mỗi buổi.` : "Đã tắt email nhắc học viên.";
    });
  const setSync = (on: boolean) =>
    run("csync", async () => {
      const r = await api<{ digest: NonNullable<Crm["digest"]> }>("adminDigest", { calendarSync: on });
      mutate((c) => ({ ...c, digest: r.digest }));
      return on ? "Đã bật. Thêm, dời hoặc xóa buổi học trên Google Calendar thì trang này tự cập nhật." : "Đã tắt đồng bộ từ Google Calendar.";
    });
  const syncNow = () =>
    run("cnow", async () => {
      const r = await api<{ created: number; linked: number; moved: number; cancelled: number; crm: Crm }>("adminCalendarSync");
      mutate(() => r.crm);
      const parts = [r.created ? `thêm ${r.created} buổi` : "", r.linked ? `gắn ${r.linked} buổi` : "", r.moved ? `dời giờ ${r.moved} buổi` : "", r.cancelled ? `hủy ${r.cancelled} buổi` : ""].filter(Boolean);
      return parts.length ? `Từ Google Calendar: ${parts.join(", ")}.` : "Trang quản trị đã khớp với Google Calendar.";
    });
  const noEmail = crm.students.filter((s) => s.status === "ACTIVE" && !s.email);
  const test = () =>
    run("test", async () => {
      await api("adminDigest", { test: true });
      return `Đã gửi email lịch dạy hôm nay tới ${digest?.email || "email của Annie"}.`;
    });

  return (
    <section className="glass-strong rounded-[1.5rem] p-4 md:p-5" aria-label="Google Calendar và thông báo">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="font-bold">Google Calendar</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Mỗi buổi học là một sự kiện trên lịch của Annie, có link Meet và nhắc trên điện thoại trước 30 phút. Điểm danh xong, sự kiện đổi màu.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {toPlan.length > 0 && (
              <button type="button" onClick={planAll} disabled={!!busy || demo} className="btn btn-primary min-h-10 px-4 text-sm">
                {busy === "plan" ? "Đang xếp lịch…" : `Xếp lịch cho ${toPlan.length} học viên đang học`}
              </button>
            )}
            <button type="button" onClick={sync} disabled={!!busy || demo || !unsynced} className="btn btn-ghost min-h-10 px-4 text-sm">
              {busy === "sync" ? "Đang đưa lên lịch…" : unsynced ? `Đưa ${unsynced} buổi lên Google Calendar` : "Mọi buổi sắp tới đã có trên lịch"}
            </button>
          </div>
        </div>
        <div className="md:border-l md:border-rose-line/70 md:pl-5">
          <h3 className="font-bold">Email lịch dạy mỗi sáng</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            {digest?.on
              ? `Đang bật: khoảng ${digest.hour} giờ sáng mỗi ngày, gửi tới ${digest.email}. Có lịch hôm nay, ngày mai, học thử và việc cần làm.`
              : "Mỗi sáng nhận 1 email: buổi dạy hôm nay và ngày mai, buổi học thử, buổi chưa điểm danh, khách mới chưa liên hệ, học viên sắp hết khóa."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setDigest(!digest?.on)} disabled={!!busy || demo || !digest} className={`btn min-h-10 px-4 text-sm ${digest?.on ? "btn-ghost" : "btn-primary"}`}>
              {busy === "digest" ? "Đang lưu…" : digest?.on ? "Tắt email mỗi sáng" : "Bật email mỗi sáng"}
            </button>
            <button type="button" onClick={test} disabled={!!busy || demo || !digest} className="btn btn-ghost min-h-10 px-4 text-sm">
              {busy === "test" ? "Đang gửi…" : "Gửi thử ngay"}
            </button>
          </div>
        </div>
      </div>
      <div className="mt-4 border-t border-rose-line/70 pt-4">
        <h3 className="font-bold">Google Calendar → trang quản trị</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          {digest?.calendarSync ? "Đang bật. " : ""}Annie thêm, dời hoặc xóa buổi học ngay trên Google Calendar thì trang này tự cập nhật sau vài giây. Buổi mới được gắn đúng học viên nhờ link Meet riêng hoặc họ tên trong tiêu đề sự kiện.
          {digest?.lastCalendarSync ? ` Lần đồng bộ gần nhất: ${timeLabel(digest.lastCalendarSync)} ${dayLabel(digest.lastCalendarSync.slice(0, 10))}.` : ""}
          {digest?.lastMeetSync ? ` Điểm danh tự động từ Google Meet: lần gần nhất ${timeLabel(digest.lastMeetSync)} ${dayLabel(digest.lastMeetSync.slice(0, 10))}.` : ""}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setSync(!digest?.calendarSync)} disabled={!!busy || demo || !digest} className={`btn min-h-10 px-4 text-sm ${digest?.calendarSync ? "btn-ghost" : "btn-primary"}`}>
            {busy === "csync" ? "Đang lưu…" : digest?.calendarSync ? "Tắt đồng bộ" : "Bật đồng bộ"}
          </button>
          <button type="button" onClick={syncNow} disabled={!!busy || demo || !digest} className="btn btn-ghost min-h-10 px-4 text-sm">
            {busy === "cnow" ? "Đang đồng bộ…" : "Đồng bộ ngay"}
          </button>
        </div>
      </div>

      <div className="mt-4 border-t border-rose-line/70 pt-4">
        <h3 className="font-bold">Email nhắc học viên trước {digest?.reminderMinutes || 30} phút</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          {digest?.studentReminders ? "Đang bật. " : ""}Học viên nhận email gồm giờ học, buổi thứ mấy, chủ đề, bài tập buổi trước và nút vào phòng Google Meet riêng.
          {noEmail.length > 0 && (
            <>
              {" "}
              <b className="text-[#b4320c]">{noEmail.length} học viên đang học chưa có email</b> nên chưa nhận được: {noEmail.map((s) => s.name).join(", ")}.
            </>
          )}
        </p>
        <button type="button" onClick={() => setReminders(!digest?.studentReminders)} disabled={!!busy || demo || !digest} className={`btn mt-3 min-h-10 px-4 text-sm ${digest?.studentReminders ? "btn-ghost" : "btn-primary"}`}>
          {busy === "remind" ? "Đang lưu…" : digest?.studentReminders ? "Tắt email nhắc học viên" : "Bật email nhắc học viên"}
        </button>
      </div>

      {msg && (
        <div className="mt-4">
          <Notice msg={msg} />
        </div>
      )}
    </section>
  );
}

/* ============================== Học phí & doanh thu ============================== */

export function FinancePanel({ crm, onOpenStudent }: { crm: Crm; onOpenStudent: (id: string) => void }) {
  const now = nowVn();
  const month = now.slice(0, 7);
  const rows = crm.students.map((s) => ({ s, st: statsOf(s, crm, now) }));
  const billable = rows.filter(({ s }) => s.status !== "DROPPED");
  const totalFee = billable.reduce((n, { s }) => n + (Number(s.fee) || 0), 0);
  const collected = crm.payments.reduce((n, p) => n + (Number(p.amount) || 0), 0);
  const debt = billable.reduce((n, { st }) => n + Math.max(0, st.debt || 0), 0);
  const thisMonth = crm.payments.filter((p) => p.date.startsWith(month)).reduce((n, p) => n + (Number(p.amount) || 0), 0);
  const noDate = crm.payments.filter((p) => !p.date);
  const activeCount = rows.filter(({ s }) => s.status === "ACTIVE").length;

  // Thực thu 6 tháng gần nhất
  const months: { key: string; label: string; total: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(`${month}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - i);
    const key = d.toISOString().slice(0, 7);
    months.push({ key, label: `Th${Number(key.slice(5))}`, total: crm.payments.filter((p) => p.date.startsWith(key)).reduce((n, p) => n + (Number(p.amount) || 0), 0) });
  }
  const maxM = Math.max(1, ...months.map((m) => m.total));
  const debtors = billable.filter(({ st }) => (st.debt || 0) > 0).sort((a, b) => (b.st.debt || 0) - (a.st.debt || 0));
  const noFee = billable.filter(({ st }) => st.debt === null);
  const renew = rows.filter(({ s, st }) => s.status === "ACTIVE" && Number(s.totalSessions) > 0 && st.remaining <= 3).sort((a, b) => a.st.remaining - b.st.remaining);
  const recent = [...crm.payments].sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt)).slice(0, 8);

  return (
    <div className="space-y-5">
      <h2 className="border-l-4 border-wine pl-2.5 text-lg font-bold">Học phí và doanh thu</h2>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            ["Thực thu", vnd(collected), `${crm.payments.length} lần đóng`, "text-emerald-700"],
            ["Còn phải thu", vnd(debt), `${debtors.length} học viên còn nợ`, "text-red-700"],
            ["Thu tháng này", vnd(thisMonth), `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`, "text-wine"],
            ["Tổng giá trị khóa", vnd(totalFee), `${activeCount} học viên đang học`, "text-ink"],
          ] as const
        ).map(([k, v, sub, tone]) => (
          <div key={k} className="glass-strong rounded-[1.5rem] p-4 md:p-5">
            <p className="text-sm font-semibold text-ink-soft">{k}</p>
            <p className={`mt-2 text-[1.375rem] font-extrabold leading-tight tracking-[-0.02em] tabular-nums md:text-[1.625rem] ${tone}`}>{v}</p>
            <p className="mt-1 text-xs text-ink-soft">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
          <h3 className="font-bold">Thực thu 6 tháng gần nhất</h3>
          <div className="mt-6 flex h-48 items-end gap-3" role="img" aria-label={`Thực thu theo tháng: ${months.map((m) => `${m.label} ${vnd(m.total)}`).join(", ")}`}>
            {months.map((m) => (
              <div key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-xs font-bold tabular-nums">{m.total ? vndShort(m.total) : ""}</span>
                <div className={`w-full max-w-14 rounded-t-xl ${m.key === month ? "bg-wine" : "bg-[#cf4f75]/70"}`} style={{ height: `${(m.total / maxM) * 100}%`, minHeight: m.total ? 6 : 2 }} />
                <span className="text-xs text-ink-soft">{m.label}</span>
              </div>
            ))}
          </div>
          {noDate.length > 0 && <p className="mt-4 text-xs text-ink-soft">{noDate.length} khoản chưa rõ ngày đóng ({vnd(noDate.reduce((n, p) => n + p.amount, 0))}) không hiện trên biểu đồ.</p>}
        </section>

        <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
          <h3 className="font-bold">Sắp hết khóa, nên tư vấn gia hạn</h3>
          <ul className="mt-3 divide-y divide-rose-line/70">
            {renew.length ? (
              renew.map(({ s, st }) => (
                <li key={s.studentId}>
                  <button type="button" onClick={() => onOpenStudent(s.studentId)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-wine">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-sm text-ink-soft">
                      còn <b className="text-wine">{st.remaining}</b> buổi
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="py-2.5 text-sm text-ink-soft">Chưa có học viên nào còn 3 buổi trở xuống.</li>
            )}
          </ul>
        </section>
      </div>

      <section className="glass-strong overflow-hidden rounded-[1.5rem]">
        <h3 className="px-4 pt-4 font-bold md:px-6 md:pt-6">Công nợ theo học viên</h3>
        {debtors.length ? (
          <div className="overflow-x-auto">
            <table className="mt-3 w-full min-w-[36rem] text-sm">
              <thead className="text-left text-ink-soft">
                <tr>
                  <th className="px-4 py-2 font-medium md:px-6">Học viên</th>
                  <th className="px-3 py-2 text-right font-medium">Học phí</th>
                  <th className="px-3 py-2 text-right font-medium">Đã đóng</th>
                  <th className="px-3 py-2 text-right font-medium">Còn nợ</th>
                  <th className="px-4 py-2 font-medium md:px-6">Đã học</th>
                </tr>
              </thead>
              <tbody>
                {debtors.map(({ s, st }) => (
                  <tr key={s.studentId} onClick={() => onOpenStudent(s.studentId)} className="cursor-pointer border-t border-rose-line/70 hover:bg-white/70">
                    <td className="px-4 py-3 font-semibold md:px-6">{s.name}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{vnd(Number(s.fee))}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{vnd(st.paid)}</td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums text-red-700">{vnd(st.debt || 0)}</td>
                    <td className="px-4 py-3 md:px-6">
                      <span className="flex items-center gap-2">
                        <span className="w-20">
                          <Progress value={st.progress} />
                        </span>
                        <span className="text-xs tabular-nums text-ink-soft">
                          {st.used}/{s.totalSessions}
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 pb-5 pt-3 text-sm text-ink-soft md:px-6">Không có học viên nào còn nợ học phí.</p>
        )}
        {noFee.length > 0 && (
          <p className="border-t border-rose-line/70 px-4 py-3 text-sm text-ink-soft md:px-6">
            Chưa nhập học phí khóa:{" "}
            {noFee.map(({ s }, i) => (
              <span key={s.studentId}>
                {i > 0 && ", "}
                <button type="button" className="font-semibold text-wine underline" onClick={() => onOpenStudent(s.studentId)}>
                  {s.name}
                </button>
              </span>
            ))}
          </p>
        )}
      </section>

      <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
        <h3 className="font-bold">Lần đóng tiền gần đây</h3>
        <ul className="mt-3 divide-y divide-rose-line/70">
          {recent.length ? (
            recent.map((p) => (
              <li key={p.paymentId}>
                <button type="button" onClick={() => onOpenStudent(p.studentId)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-wine">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.studentName}</span>
                    <span className="block truncate text-xs text-ink-soft">{[p.date ? dayLabel(p.date) : "Chưa rõ ngày", p.method].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="font-bold tabular-nums text-emerald-700">+{vnd(p.amount)}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="py-2.5 text-sm text-ink-soft">Chưa có khoản đóng tiền nào.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

/* ============================== Chuyển khách đăng ký thành học viên ============================== */

export function ConvertLeadDialog({ lead, api, demo, onClose, onDone }: { lead: Lead; api: Api; demo: boolean; onClose: () => void; onDone: (r: { student: Student; payment: Payment | null; lead: Lead }) => void }) {
  const [f, setF] = useState({ course: "Business English Coaching 1-1", fee: "9.600.000", totalSessions: "24", startDate: nowVn().slice(0, 10), schedule: "", amount: "", method: "Chuyển khoản" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ student: Student; payment: Payment | null; lead: Lead }>("adminConvertLead", {
        leadId: lead.leadId,
        student: { course: f.course, fee: f.fee, totalSessions: f.totalSessions, startDate: f.startDate, schedule: f.schedule },
        payment: f.amount ? { amount: f.amount, method: f.method, date: nowVn().slice(0, 10), note: "Đóng khi đăng ký khóa" } : null,
      });
      onDone(r);
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={`Chuyển ${lead.name} thành học viên`} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-soft">Tên, số điện thoại, email, nghề nghiệp được lấy từ đăng ký học thử. Khách sẽ chuyển sang trạng thái “Đã đóng học phí”.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Khóa học">
            <input value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} className="field" />
          </Field>
          <Field label="Ngày bắt đầu">
            <input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} className="field" />
          </Field>
          <Field label="Học phí khóa (VNĐ)">
            <input inputMode="numeric" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value })} className="field tabular-nums" />
          </Field>
          <Field label="Số buổi">
            <input inputMode="numeric" value={f.totalSessions} onChange={(e) => setF({ ...f, totalSessions: e.target.value })} className="field tabular-nums" />
          </Field>
        </div>
        <Field label="Lịch học cố định" hint={lead.timeSlots ? `Khách muốn: ${lead.timeSlots}` : "Ví dụ: T3 20:30; T5 21:30"}>
          <input value={f.schedule} onChange={(e) => setF({ ...f, schedule: e.target.value })} className="field" placeholder="T3 20:30; T5 21:30" />
          <SchedulePreview text={f.schedule} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Số tiền đã đóng hôm nay" hint="Để trống nếu chưa đóng.">
            <input inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className="field tabular-nums" placeholder="3.600.000" />
          </Field>
          <Field label="Hình thức">
            <select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} className="field">
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
        </div>
        {err && <p className="text-sm font-medium text-[#b4320c]">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy || demo}>
          {busy ? "Đang chuyển…" : "Tạo hồ sơ học viên"}
        </button>
      </form>
    </Modal>
  );
}
