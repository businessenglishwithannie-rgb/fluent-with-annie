"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Logo from "@/components/Logo";
import { ApiError, apiConfigured, callApi, normalizePhone } from "@/lib/api";
import { asset } from "@/lib/site";
import { downloadCsv } from "./csv";
import { demoCrm, demoLeads, demoSettings } from "./demo";
import { ConvertLeadDialog, FinancePanel, SchedulePanel, SessionDialog, StudentDrawer, StudentsPanel } from "./CrmPanels";
import { nowVn, type Crm, type Session } from "./crm";
import { BOOKED_OR_LATER, STATUSES, STATUS_LABEL, STATUS_STYLE, TRIALED_OR_LATER, type Lead, type Settings } from "./types";

const TOKEN_KEY = "fwa_admin_token";
const SLOW_ACTIONS = new Set(["adminImportLegacy", "adminSyncCalendar", "adminGenerateSessions", "adminDigest"]);

type Tab = "overview" | "leads" | "students" | "schedule" | "finance" | "settings";

const vnToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const fmtDate = (s: string) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)} ${s.slice(11, 16)}` : "");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "0%");

/* ------------------------------------------------------------------ */

export default function AdminApp() {
  const [token, setToken] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      setToken(sessionStorage.getItem(TOKEN_KEY));
    } catch {}
    setReady(true);
  }, []);

  const logout = useCallback((msg = "") => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {}
    setToken(null);
    setDemo(false);
    setNotice(msg);
  }, []);

  if (!ready) return null;
  if (!token && !demo)
    return (
      <Login
        notice={notice}
        onLogin={(t) => {
          try {
            sessionStorage.setItem(TOKEN_KEY, t);
          } catch {}
          setNotice("");
          setToken(t);
        }}
        onDemo={() => setDemo(true)}
      />
    );
  return <Console token={token} demo={demo} onLogout={logout} />;
}

/* ------------------------------------------------------------------ */

function Login({ onLogin, onDemo, notice }: { onLogin: (t: string) => void; onDemo: () => void; notice: string }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(notice);
  const configured = apiConfigured();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true);
    setErr("");
    try {
      const r = await callApi<{ token: string }>("adminLogin", { password: pw });
      onLogin(r.token);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Không đăng nhập được.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-16">
      <div className="scene" aria-hidden="true" />
      <div className="glass w-full max-w-md rounded-[2rem] p-7 md:p-10">
        <Logo />
        <h1 className="mt-10 text-3xl font-extrabold tracking-[-0.02em]">Trang quản trị</h1>
        <p className="mt-2 text-ink-soft">Quản lý khách đăng ký học thử.</p>
        {configured ? (
          <form onSubmit={submit} className="mt-8">
            <label htmlFor="pw" className="mb-2 block font-semibold">
              Mật khẩu
            </label>
            <input id="pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className="field" autoFocus />
            {err && (
              <p role="alert" className="mt-3 text-sm font-medium text-[#b4320c]">
                {err}
              </p>
            )}
            <button className="btn btn-primary mt-6 w-full" disabled={busy}>
              {busy ? "Đang đăng nhập…" : "Đăng nhập"}
            </button>
          </form>
        ) : (
          <div className="glass-strong mt-8 rounded-2xl p-5">
            <p className="font-semibold">Chưa kết nối backend</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Điền link Apps Script vào <code className="rounded bg-blush px-1">apiUrl</code> trong <code className="rounded bg-blush px-1">config/site.json</code> theo hướng dẫn README để đăng nhập.
            </p>
          </div>
        )}
        <button type="button" onClick={onDemo} className="mt-6 text-sm font-semibold text-wine underline underline-offset-4">
          Xem thử giao diện với dữ liệu mẫu
        </button>
        <p className="mt-10 text-sm">
          <a href={asset("/")} className="text-ink-soft hover:text-wine">
            Về trang chủ
          </a>
        </p>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */

function Console({ token, demo, onLogout }: { token: string | null; demo: boolean; onLogout: (msg?: string) => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [leads, setLeads] = useState<Lead[]>(demo ? demoLeads : []);
  const [sheetUrl, setSheetUrl] = useState("");
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [crm, setCrm] = useState<Crm>(demo ? demoCrm : { students: [], sessions: [], payments: [] });
  const [crmError, setCrmError] = useState("");
  const [openStudent, setOpenStudent] = useState<string | null>(null);
  const [openSession, setOpenSession] = useState<Session | null>(null);
  const [convertId, setConvertId] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState("");
  const [importing, setImporting] = useState(false);
  const mutate = useCallback((fn: (c: Crm) => Crm) => setCrm((c) => fn(c)), []);

  const api = useCallback(
    async <T,>(action: string, payload: Record<string, unknown> = {}): Promise<T> => {
      if (demo) throw new ApiError("demo", "Đây là chế độ xem thử, thay đổi không được lưu.");
      try {
        return await callApi<T>(action, { ...payload, token }, SLOW_ACTIONS.has(action) ? 300000 : 25000);
      } catch (e) {
        if (e instanceof ApiError && e.code === "unauthorized") onLogout(e.message);
        throw e;
      }
    },
    [demo, token, onLogout],
  );

  const load = useCallback(async () => {
    if (demo) return;
    setLoading(true);
    setError("");
    setCrmError("");
    try {
      const [r, c] = await Promise.all([
        api<{ leads: Lead[]; sheetUrl: string }>("adminList"),
        api<Crm>("adminCrm").catch((e: unknown) => {
          setCrmError(e instanceof ApiError && e.code === "unknown_action" ? "Máy chủ chưa được cập nhật phần quản lý học viên. Làm theo README mục “Cập nhật backend”." : e instanceof ApiError ? e.message : "Không tải được dữ liệu học viên.");
          return null;
        }),
      ]);
      setLeads(r.leads);
      setSheetUrl(r.sheetUrl);
      if (c) setCrm({ students: c.students, sessions: c.sessions, payments: c.payments, digest: c.digest });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không tải được dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, [api, demo]);

  useEffect(() => {
    load();
  }, [load]);

  const replaceLead = (l: Lead) => setLeads((cur) => cur.map((x) => (x.leadId === l.leadId ? l : x)));
  const open = leads.find((l) => l.leadId === openId) || null;
  const newCount = leads.filter((l) => l.status === "NEW").length;
  const today = nowVn().slice(0, 10);
  const todaySessions = crm.sessions.filter((s) => s.start.startsWith(today) && s.status !== "CANCELLED").length;
  const overdueCount = crm.sessions.filter((s) => s.status === "SCHEDULED" && s.start < nowVn()).length;
  const convertLead = leads.find((l) => l.leadId === convertId) || null;

  async function importLegacy() {
    setImporting(true);
    setImportMsg("Đang đọc file quản lý cũ, mất khoảng 30–60 giây…");
    try {
      const r = await api<{ summary: { students: number; updated: number; sessions: number; sessionsUpdated: number; payments: number; skipped: string[] } }>("adminImportLegacy");
      const s = r.summary;
      const parts = [
        s.students ? `thêm ${s.students} học viên` : "",
        s.sessions ? `thêm ${s.sessions} buổi học` : "",
        s.sessionsUpdated ? `cập nhật ${s.sessionsUpdated} buổi (điểm danh, nội dung, giờ học)` : "",
        s.payments ? `thêm ${s.payments} khoản đóng tiền` : "",
      ].filter(Boolean);
      setImportMsg(`${parts.length ? `Đã ${parts.join(", ")}.` : "Dữ liệu đã khớp với file cũ, không có gì mới."} Đã đối chiếu ${s.students + s.updated} hồ sơ.${s.skipped.length ? ` Bỏ qua: ${s.skipped.join(", ")}.` : ""}`);
      await load();
    } catch (e) {
      setImportMsg(e instanceof ApiError ? e.message : "Không cập nhật được dữ liệu.");
    } finally {
      setImporting(false);
    }
  }

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  const greeting = hour < 11 ? "Chào buổi sáng" : hour < 14 ? "Chào buổi trưa" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";

  return (
    <div className="relative min-h-screen pb-24 lg:pb-0">
      <div className="scene" aria-hidden="true" />
      <div className="mx-auto flex max-w-[100rem] gap-4 p-3 md:gap-5 md:p-5">
        <Sidebar tab={tab} setTab={setTab} onLogout={() => onLogout()} demo={demo} newCount={newCount} overdue={overdueCount} />

        <div className="glass min-w-0 flex-1 rounded-[2rem] p-4 md:p-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-[1.625rem] font-extrabold tracking-[-0.02em]">
                {greeting}, <span className="text-wine">Annie</span>
              </h1>
              <p className="mt-0.5 text-sm text-ink-soft">
                {[
                  newCount ? `${newCount} khách mới chờ liên hệ` : "Không có khách mới cần liên hệ",
                  todaySessions ? `hôm nay có ${todaySessions} buổi dạy` : "",
                  overdueCount ? `${overdueCount} buổi chưa điểm danh` : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
                .
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="glass-chip flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full px-4 md:w-80 md:flex-none">
                <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 text-ink-soft">
                  <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="m13.5 13.5 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <span className="sr-only">Tìm khách hàng</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (e.target.value) setTab("leads");
                  }}
                  placeholder="Tìm tên, số điện thoại, email…"
                  className="w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-ink-soft/70"
                />
              </label>
              {!demo && (
                <button type="button" onClick={load} className="glass-chip grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-white" aria-label="Làm mới dữ liệu" title="Làm mới">
                  <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className={loading ? "animate-spin" : ""}>
                    <path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3h-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {demo && (
            <p className="mt-5 rounded-2xl bg-amber-100/90 px-4 py-3 text-sm font-medium text-amber-900">
              Đang xem thử với dữ liệu mẫu. Không có khách hàng thật nào ở đây, mọi thay đổi không được lưu.
            </p>
          )}
          {error && (
            <div role="alert" className="mt-5 flex items-center justify-between gap-4 rounded-2xl bg-[#fff1ec] px-4 py-3 text-[#7a2a12]">
              <span>{error}</span>
              <button type="button" onClick={load} className="font-semibold underline">
                Tải lại
              </button>
            </div>
          )}

          {crmError && ["students", "schedule", "finance"].includes(tab) && <p className="mt-5 rounded-2xl bg-amber-100/90 px-4 py-3 text-sm font-medium text-amber-900">{crmError}</p>}
          {importMsg && tab === "students" && <p className="mt-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">{importMsg}</p>}

          <div className="mt-6">
            {loading && !leads.length ? (
              <p className="py-24 text-center text-ink-soft">Đang tải dữ liệu…</p>
            ) : tab === "overview" ? (
              <Overview leads={leads} onOpen={setOpenId} />
            ) : tab === "leads" ? (
              <LeadsTable leads={leads} onOpen={setOpenId} query={query} setQuery={setQuery} />
            ) : tab === "students" ? (
              <StudentsPanel crm={crm} onOpen={setOpenStudent} onNew={() => setOpenStudent("new")} onImport={importLegacy} importing={importing} demo={demo} />
            ) : tab === "schedule" ? (
              <SchedulePanel crm={crm} api={api} demo={demo} mutate={mutate} onOpenSession={setOpenSession} onOpenStudent={setOpenStudent} />
            ) : tab === "finance" ? (
              <FinancePanel crm={crm} onOpenStudent={setOpenStudent} />
            ) : (
              <SettingsPanel api={api} demo={demo} />
            )}
          </div>
        </div>

        <RightRail leads={leads} onOpen={setOpenId} sheetUrl={sheetUrl} />
      </div>

      {open && (
        <LeadDrawer
          lead={open}
          api={api}
          demo={demo}
          onClose={() => setOpenId(null)}
          onSaved={replaceLead}
          studentId={crm.students.find((s) => s.leadId === open.leadId)?.studentId}
          onConvert={() => setConvertId(open.leadId)}
          onOpenStudent={(id) => {
            setOpenId(null);
            setTab("students");
            setOpenStudent(id);
          }}
        />
      )}
      {convertLead && (
        <ConvertLeadDialog
          lead={convertLead}
          api={api}
          demo={demo}
          onClose={() => setConvertId(null)}
          onDone={(r) => {
            mutate((c) => ({ ...c, students: [...c.students, r.student], payments: r.payment ? [...c.payments, r.payment] : c.payments }));
            replaceLead(r.lead);
            setConvertId(null);
            setOpenId(null);
            setTab("students");
            setOpenStudent(r.student.studentId);
          }}
        />
      )}
      {openStudent && (
        <StudentDrawer
          key={openStudent}
          student={openStudent === "new" ? null : crm.students.find((s) => s.studentId === openStudent) || null}
          crm={crm}
          api={api}
          demo={demo}
          mutate={mutate}
          onClose={() => setOpenStudent(null)}
          onOpenSession={setOpenSession}
        />
      )}
      {openSession && <SessionDialog key={openSession.sessionId || "new"} session={openSession} crm={crm} api={api} demo={demo} mutate={mutate} onClose={() => setOpenSession(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */

const NAV_ICONS: Record<Tab, React.ReactNode> = {
  overview: (
    <>
      <rect x="3" y="3" width="6" height="6" rx="2" fill="currentColor" />
      <rect x="11" y="3" width="6" height="6" rx="2" fill="currentColor" />
      <rect x="3" y="11" width="6" height="6" rx="2" fill="currentColor" />
      <rect x="11" y="11" width="6" height="6" rx="2" fill="currentColor" />
    </>
  ),
  leads: (
    <>
      <circle cx="8" cy="7" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M2.5 17c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M13 4.5a3 3 0 0 1 0 5.5M15 12.8c1.3.6 2.2 1.9 2.5 4.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  students: (
    <>
      <path d="M10 3 2 7l8 4 8-4-8-4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M5 9v4c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8V9M18 7v5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  schedule: (
    <>
      <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 8.5h14M7 2.5v3.5M13 2.5v3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="7.5" cy="12.5" r="1.2" fill="currentColor" />
      <circle cx="12.5" cy="12.5" r="1.2" fill="currentColor" />
    </>
  ),
  finance: (
    <>
      <rect x="2.5" y="5" width="15" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="10" cy="10" r="2.3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5.5 8v4M14.5 8v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  settings: (
    <>
      <circle cx="10" cy="10" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
};

const NAV: [Tab, string][] = [
  ["overview", "Tổng quan"],
  ["leads", "Khách đăng ký"],
  ["students", "Học viên"],
  ["schedule", "Lịch dạy"],
  ["finance", "Học phí"],
  ["settings", "Cài đặt"],
];

function Sidebar({ tab, setTab, onLogout, demo, newCount, overdue }: { tab: Tab; setTab: (t: Tab) => void; onLogout: () => void; demo: boolean; newCount: number; overdue: number }) {
  const item = (k: Tab, label: string, compact = false) => (
    <button
      key={k}
      type="button"
      onClick={() => setTab(k)}
      aria-current={tab === k ? "page" : undefined}
      title={label}
      className={`relative grid place-items-center rounded-2xl transition-colors ${compact ? "h-12 flex-1" : "h-12 w-12"} ${
        tab === k ? "bg-wine text-white shadow-[0_10px_24px_-10px_rgb(159_18_57/0.8)]" : "text-ink-soft hover:bg-white/70 hover:text-wine"
      }`}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        {NAV_ICONS[k]}
      </svg>
      <span className="sr-only">{label}</span>
      {k === "leads" && newCount > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-wine px-1 text-[0.6875rem] font-bold text-white ring-2 ring-white">
          {newCount}
        </span>
      )}
      {k === "schedule" && overdue > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[0.6875rem] font-bold text-white ring-2 ring-white" title={`${overdue} buổi chưa điểm danh`}>
          {overdue}
        </span>
      )}
    </button>
  );

  const logoutIcon = (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M8 4H5a1.5 1.5 0 0 0-1.5 1.5v9A1.5 1.5 0 0 0 5 16h3M12.5 6.5 16 10l-3.5 3.5M16 10H8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <>
      <aside className="glass sticky top-5 hidden h-[calc(100vh-2.5rem)] w-20 shrink-0 flex-col items-center rounded-[2rem] py-5 lg:flex" aria-label="Mục quản trị">
        <a href={asset("/")} title="Về trang chủ" className="mb-8">
          <svg width="30" height="34" viewBox="0 0 30 34" aria-hidden="true">
            <path d="M15 1C7.3 1 1 7.3 1 15v18h28V15C29 7.3 22.7 1 15 1Z" fill="#9F1239" />
            <path d="M9.4 26 15 10.5 20.6 26M11.4 20.6h7.2" fill="none" stroke="#FFF8F5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sr-only">Fluent with Annie</span>
        </a>
        <nav className="flex flex-col gap-3">{NAV.map(([k, label]) => item(k, label))}</nav>
        <button type="button" onClick={onLogout} title={demo ? "Thoát xem thử" : "Đăng xuất"} className="mt-auto grid h-12 w-12 place-items-center rounded-2xl text-ink-soft hover:bg-white/70 hover:text-wine">
          {logoutIcon}
          <span className="sr-only">{demo ? "Thoát xem thử" : "Đăng xuất"}</span>
        </button>
      </aside>

      <nav className="glass-strong fixed inset-x-3 bottom-3 z-40 flex gap-1 rounded-[1.5rem] p-1.5 lg:hidden" aria-label="Mục quản trị">
        {NAV.map(([k, label]) => item(k, label, true))}
        <button type="button" onClick={onLogout} title="Đăng xuất" className="grid h-12 flex-1 place-items-center rounded-2xl text-ink-soft">
          {logoutIcon}
          <span className="sr-only">{demo ? "Thoát xem thử" : "Đăng xuất"}</span>
        </button>
      </nav>
    </>
  );
}

/* ------------------------------------------------------------------ */

function RightRail({ leads, onOpen, sheetUrl }: { leads: Lead[]; onOpen: (id: string) => void; sheetUrl: string }) {
  const today = vnToday();
  const countSince = (days: number) => {
    const from = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() - (days - 1) * 86400000));
    return leads.filter((l) => l.createdAt.slice(0, 10) >= from).length;
  };
  const [month, setMonth] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { y, m };
  });

  const trials = leads.filter((l) => l.status === "TRIAL_BOOKED" && l.trialAt);
  const trialDays = new Set(trials.map((l) => l.trialAt.slice(0, 10)));
  const leadDays = new Set(leads.map((l) => l.createdAt.slice(0, 10)));
  const upcoming = trials.filter((l) => l.trialAt.slice(0, 10) >= today).sort((a, b) => a.trialAt.localeCompare(b.trialAt));

  const first = new Date(Date.UTC(month.y, month.m - 1, 1));
  const daysInMonth = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // tuần bắt đầu thứ Hai
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const key = (d: number) => `${month.y}-${String(month.m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const shift = (n: number) =>
    setMonth(({ y, m }) => {
      const t = m + n;
      return t < 1 ? { y: y - 1, m: 12 } : t > 12 ? { y: y + 1, m: 1 } : { y, m: t };
    });

  return (
    <aside className="glass sticky top-5 hidden h-fit w-[22rem] shrink-0 flex-col gap-4 rounded-[2rem] p-5 xl:flex" aria-label="Lịch và số liệu nhanh">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/images/annie-avatar.webp")} alt="" width={48} height={48} className="h-12 w-12 rounded-full border-2 border-white object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Coach Annie</span>
          <span className="block truncate text-sm text-ink-soft">businessenglishwithannie@gmail.com</span>
        </span>
      </div>

      <div className="glass-night grid grid-cols-3 rounded-2xl py-4 text-center text-cream">
        {(
          [
            ["Hôm nay", countSince(1)],
            ["7 ngày", countSince(7)],
            ["30 ngày", countSince(30)],
          ] as const
        ).map(([label, n], i) => (
          <div key={label} className={i ? "border-l border-white/15" : ""}>
            <p className="text-xl font-extrabold tabular-nums">{n}</p>
            <p className="text-xs text-cream/65">{label}</p>
          </div>
        ))}
      </div>
      <p className="-mt-2 text-center text-xs text-ink-soft">Số khách đăng ký mới</p>

      <div className="glass-strong rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="font-bold">
            Tháng {month.m}/{month.y}
          </p>
          <div className="flex gap-1">
            <button type="button" onClick={() => shift(-1)} className="grid h-8 w-8 place-items-center rounded-full border border-rose-line hover:bg-blush" aria-label="Tháng trước">
              ‹
            </button>
            <button type="button" onClick={() => shift(1)} className="grid h-8 w-8 place-items-center rounded-full border border-rose-line hover:bg-blush" aria-label="Tháng sau">
              ›
            </button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-sm">
          {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
            <span key={d} className="py-1 text-xs font-semibold text-ink-soft">
              {d}
            </span>
          ))}
          {cells.map((d, i) =>
            d === null ? (
              <span key={`e${i}`} />
            ) : (
              <span key={i} className="grid place-items-center">
                <span
                  className={`grid h-8 w-8 place-items-center rounded-full tabular-nums ${
                    trialDays.has(key(d))
                      ? "bg-wine font-bold text-white"
                      : key(d) === today
                        ? "font-bold text-wine ring-2 ring-wine"
                        : leadDays.has(key(d))
                          ? "bg-blush font-semibold text-wine-deep"
                          : "text-ink/80"
                  }`}
                  title={trialDays.has(key(d)) ? "Có lịch học thử" : leadDays.has(key(d)) ? "Có khách đăng ký" : undefined}
                >
                  {d}
                </span>
              </span>
            ),
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-wine" /> Học thử
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blush ring-1 ring-wine/20" /> Có đăng ký
          </span>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h2 className="border-l-4 border-wine pl-2.5 font-bold">Học thử sắp tới</h2>
          <span className="text-sm text-ink-soft">{upcoming.length}</span>
        </div>
        <ul className="mt-3 space-y-2">
          {upcoming.length ? (
            upcoming.slice(0, 5).map((l) => (
              <li key={l.leadId}>
                <button type="button" onClick={() => onOpen(l.leadId)} className="glass-strong flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-white">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blush text-center leading-none text-wine">
                    <span>
                      <span className="block text-sm font-extrabold">{l.trialAt.slice(8, 10)}</span>
                      <span className="block text-[0.625rem] font-semibold">Th{Number(l.trialAt.slice(5, 7))}</span>
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{l.name}</span>
                    <span className="block truncate text-xs text-ink-soft">{l.goal || l.job || "Học thử 1-1"}</span>
                  </span>
                  <span className="text-sm font-bold tabular-nums">{l.trialAt.slice(11, 16)}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="rounded-2xl bg-white/50 p-4 text-sm text-ink-soft">Chưa có lịch học thử nào sắp tới.</li>
          )}
        </ul>
      </div>

      {sheetUrl && (
        <a href={sheetUrl} target="_blank" rel="noopener" className="btn btn-ghost min-h-11 w-full text-sm">
          Mở Google Sheet
        </a>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ */

function KpiCard({ label, value, unit, icon, tint, children }: { label: string; value: string | number; unit?: string; icon: React.ReactNode; tint: string; children?: React.ReactNode }) {
  return (
    <div className="glass-strong flex flex-col rounded-[1.5rem] p-4 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-snug">{label}</p>
        <span className={`icon-dot h-8 w-8 ${tint}`} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 20 20">
            {icon}
          </svg>
        </span>
      </div>
      <div className="mt-auto pt-4">{children}</div>
      <p className="mt-3 text-[1.75rem] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
        {value}
        {unit && <span className="ml-1 text-sm font-semibold text-ink-soft">{unit}</span>}
      </p>
    </div>
  );
}

function MiniBars({ values, color = "bg-wine" }: { values: number[]; color?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-12 items-end justify-between" aria-hidden="true">
      {values.map((v, i) => (
        <span key={i} className={`w-1.5 rounded-full ${color}`} style={{ height: `${Math.max(12, (v / max) * 100)}%`, opacity: v ? 1 : 0.22 }} />
      ))}
    </div>
  );
}

function Ring({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="28" cy="28" r={r} fill="none" stroke="#FCE7F3" strokeWidth="7" />
      <circle cx="28" cy="28" r={r} fill="none" stroke="#9F1239" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, value))} transform="rotate(-90 28 28)" />
    </svg>
  );
}

/** Đường cong mượt cho biểu đồ đăng ký theo ngày */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

function Overview({ leads, onOpen }: { leads: Lead[]; onOpen: (id: string) => void }) {
  const today = vnToday();
  const total = leads.length;
  const newToday = leads.filter((l) => l.createdAt.startsWith(today)).length;
  const booked = leads.filter((l) => BOOKED_OR_LATER.includes(l.status)).length;
  const trialed = leads.filter((l) => TRIALED_OR_LATER.includes(l.status)).length;
  const paid = leads.filter((l) => l.status === "PAID").length;

  const bySource = useMemo(() => {
    const m = new Map<string, { total: number; booked: number; paid: number }>();
    for (const l of leads) {
      const k = l.source || "Trực tiếp";
      const v = m.get(k) || { total: 0, booked: 0, paid: 0 };
      v.total++;
      if (BOOKED_OR_LATER.includes(l.status)) v.booked++;
      if (l.status === "PAID") v.paid++;
      m.set(k, v);
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [leads]);

  const days = useMemo(() => {
    const out: { day: string; label: string; n: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() - i * 86400000));
      out.push({ day: key, label: `${key.slice(8, 10)}/${key.slice(5, 7)}`, n: leads.filter((l) => l.createdAt.startsWith(key)).length });
    }
    return out;
  }, [leads]);
  const last14 = days.slice(-14).map((d) => d.n);

  // Biểu đồ đường 30 ngày
  const W = 640;
  const H = 220;
  const pad = { l: 28, r: 12, t: 28, b: 28 };
  const maxN = Math.max(2, Math.ceil(Math.max(...days.map((d) => d.n)) * 1.25));
  const pts: [number, number][] = days.map((d, i) => [pad.l + (i * (W - pad.l - pad.r)) / (days.length - 1), pad.t + (1 - d.n / maxN) * (H - pad.t - pad.b)]);
  const peak = days.reduce((best, d, i) => (d.n > days[best].n ? i : best), 0);
  const ticks = [...new Set([0, Math.round(maxN / 2), maxN])];
  const labelX = (x: number) => Math.min(Math.max(x, pad.l + 36), W - pad.r - 36);

  const fresh = leads.filter((l) => l.status === "NEW").slice(0, 5);
  const funnel = [
    ["Đăng ký", total],
    ["Đặt lịch học thử", booked],
    ["Đã học thử", trialed],
    ["Đóng học phí", paid],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <KpiCard label="Tổng khách đăng ký" value={total} tint="bg-wine text-white" icon={NAV_ICONS.leads}>
          <MiniBars values={last14} />
        </KpiCard>
        <KpiCard label="Lead mới hôm nay" value={newToday} tint="bg-amber-400 text-white" icon={<path d="M10 3v14M3 10h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />}>
          <MiniBars values={last14.slice(-7)} color="bg-amber-400" />
        </KpiCard>
        <KpiCard label="Tỷ lệ chuyển đổi" value={pct(paid, total)} tint="bg-emerald-500 text-white" icon={<path d="m4 14 4-4 3 3 5-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}>
          <div className="flex items-center gap-3">
            <Ring value={total ? paid / total : 0} />
            <span className="text-xs leading-snug text-ink-soft">Đóng học phí trên tổng đăng ký</span>
          </div>
        </KpiCard>
        <KpiCard label="Đã đặt lịch học thử" value={booked} unit="khách" tint="bg-sky-500 text-white" icon={<path d="M4 5h12v11H4zM4 8.5h12M7.5 3v3M12.5 3v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />} />
        <KpiCard label="Đã hoàn thành học thử" value={trialed} unit="khách" tint="bg-indigo-500 text-white" icon={<path d="m5 10.4 3.2 3.2L15 6.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />} />
        <KpiCard label="Đã đóng học phí" value={paid} unit="học viên" tint="bg-emerald-600 text-white" icon={<path d="M10 3v14M13.5 6.5c-.6-1.2-1.9-1.8-3.5-1.8-2 0-3.3 1-3.3 2.5 0 3.6 7 1.9 7 5.4 0 1.6-1.5 2.6-3.7 2.6-1.8 0-3.2-.7-3.8-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />} />
      </div>

      <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Khách đăng ký 30 ngày gần nhất</h2>
          <span className="glass-chip rounded-full px-3 py-1 text-xs font-semibold">Theo ngày</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`Số khách đăng ký mỗi ngày trong 30 ngày, nhiều nhất ${days[peak].n} khách ngày ${days[peak].label}`}>
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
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
          <path d={`${smoothPath(pts)} L${pts[pts.length - 1][0]},${H - pad.b} L${pts[0][0]},${H - pad.b} Z`} fill="url(#area)" />
          <path d={smoothPath(pts)} fill="none" stroke="#9F1239" strokeWidth="3" strokeLinecap="round" />
          {days[peak].n > 0 && (
            <g>
              <circle cx={pts[peak][0]} cy={pts[peak][1]} r="6" fill="#9F1239" stroke="#fff" strokeWidth="3" />
              <rect x={labelX(pts[peak][0]) - 34} y={pts[peak][1] - 34} width="68" height="22" rx="11" fill="#fff" stroke="#9F1239" />
              <text x={labelX(pts[peak][0])} y={pts[peak][1] - 19} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#9F1239">
                {days[peak].n} khách
              </text>
            </g>
          )}
          {days.map((d, i) =>
            i % 5 === 4 || i === 0 ? (
              <text key={d.day} x={pts[i][0]} y={H - 6} textAnchor="middle" fontSize="11" fill="#8a7a7c">
                {d.label}
              </text>
            ) : null,
          )}
        </svg>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
          <h2 className="font-bold">Phễu chuyển đổi</h2>
          <ol className="mt-5 space-y-4">
            {funnel.map(([label, n], i) => (
              <li key={label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold">{label}</span>
                  <span className="tabular-nums text-ink-soft">
                    <b className="text-ink">{n}</b>
                    {i > 0 && ` (${pct(n, funnel[i - 1][1])} bước trước)`}
                  </span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-blush">
                  <div className="h-full rounded-full bg-gradient-to-r from-wine to-[#cf4f75]" style={{ width: total ? `${Math.max(2, (n / total) * 100)}%` : "0%" }} />
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="glass-strong rounded-[1.5rem] p-4 md:p-6">
          <h2 className="font-bold">Nguồn khách hàng</h2>
          {bySource.length ? (
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th className="py-2 font-medium">Nguồn</th>
                  <th className="py-2 text-right font-medium">Đăng ký</th>
                  <th className="py-2 text-right font-medium">Đặt lịch</th>
                  <th className="py-2 text-right font-medium">Đóng phí</th>
                </tr>
              </thead>
              <tbody>
                {bySource.map(([s, v]) => (
                  <tr key={s} className="border-t border-rose-line/80">
                    <td className="py-2.5 font-medium">{s}</td>
                    <td className="py-2.5 text-right tabular-nums">{v.total}</td>
                    <td className="py-2.5 text-right tabular-nums">{v.booked}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {v.paid} <span className="text-ink-soft">({pct(v.paid, v.total)})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">Chưa có đăng ký nào.</p>
          )}
        </section>
      </div>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="border-l-4 border-wine pl-2.5 text-lg font-bold">Khách mới chưa liên hệ</h2>
          <span className="text-sm text-ink-soft">{leads.filter((l) => l.status === "NEW").length} khách</span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {fresh.length ? (
            fresh.map((l, i) => (
              <button
                key={l.leadId}
                type="button"
                onClick={() => onOpen(l.leadId)}
                className={`flex flex-col rounded-[1.5rem] p-4 text-left transition-transform hover:-translate-y-0.5 ${i === 0 ? "glass-wine text-cream" : "glass-strong"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-bold">{l.name}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold ${i === 0 ? "bg-white/20" : "bg-blush text-wine-deep"}`}>{l.source}</span>
                </span>
                <span className={`mt-1 text-sm ${i === 0 ? "text-cream/80" : "text-ink-soft"}`}>{[l.job, l.goal].filter(Boolean).join(" · ") || "Chưa có thông tin thêm"}</span>
                <span className={`mt-4 inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${i === 0 ? "bg-white text-wine" : "border border-wine/40 text-wine"}`}>
                  {l.phone} · {fmtDate(l.createdAt).slice(0, 5)}
                </span>
              </button>
            ))
          ) : (
            <p className="glass-strong rounded-[1.5rem] p-5 text-sm text-ink-soft sm:col-span-2">Đã liên hệ hết khách mới.</p>
          )}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StatusBadge({ s }: { s: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[s] || "bg-zinc-100"}`}>{STATUS_LABEL[s] || s}</span>;
}

function LeadsTable({ leads, onOpen, query: q, setQuery: setQ }: { leads: Lead[]; onOpen: (id: string) => void; query: string; setQuery: (v: string) => void }) {
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const sources = useMemo(() => [...new Set(leads.map((l) => l.source || "Trực tiếp"))].sort(), [leads]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    return leads.filter((l) => {
      if (status && l.status !== status) return false;
      if (source && (l.source || "Trực tiếp") !== source) return false;
      if (!needle) return true;
      return (
        l.name.toLowerCase().includes(needle) ||
        l.email.toLowerCase().includes(needle) ||
        l.leadId.toLowerCase().includes(needle) ||
        l.job.toLowerCase().includes(needle) ||
        (digits.length >= 3 && l.phone.includes(digits))
      );
    });
  }, [leads, q, status, source]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="border-l-4 border-wine pl-2.5 text-lg font-bold">Khách hàng</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => downloadCsv(filtered)} className="btn btn-ghost min-h-10 px-4 text-sm" disabled={!filtered.length}>
            Xuất Excel (CSV)
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-[1fr_14rem_14rem]">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, số điện thoại, email, Lead ID…" className="field" aria-label="Tìm khách hàng" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="field" aria-label="Lọc theo trạng thái">
          <option value="">Mọi trạng thái</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select value={source} onChange={(e) => setSource(e.target.value)} className="field" aria-label="Lọc theo nguồn">
          <option value="">Mọi nguồn</option>
          {sources.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-3 text-sm text-ink-soft">
        {filtered.length} / {leads.length} khách
      </p>

      <div className="glass-strong mt-3 overflow-hidden rounded-[1.5rem]">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-white/60 text-left text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Ngày đăng ký</th>
                <th className="px-4 py-3 font-medium">Khách hàng</th>
                <th className="px-4 py-3 font-medium">Số điện thoại</th>
                <th className="px-4 py-3 font-medium">Mục tiêu</th>
                <th className="px-4 py-3 font-medium">Nguồn</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3 font-medium">Học thử</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.leadId} onClick={() => onOpen(l.leadId)} className="cursor-pointer border-t border-rose-line/70 hover:bg-white/70">
                  <td className="px-4 py-3 tabular-nums text-ink-soft">{fmtDate(l.createdAt)}</td>
                  <td className="px-4 py-3">
                    <button type="button" className="text-left font-semibold hover:text-wine" onClick={() => onOpen(l.leadId)}>
                      {l.name}
                    </button>
                    <span className="block text-xs text-ink-soft">{l.leadId}</span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{l.phone}</td>
                  <td className="px-4 py-3">{l.goal}</td>
                  <td className="px-4 py-3">{l.source}</td>
                  <td className="px-4 py-3">
                    <StatusBadge s={l.status} />
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink-soft">{fmtDate(l.trialAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="divide-y divide-rose-line/70 md:hidden">
          {filtered.map((l) => (
            <li key={l.leadId}>
              <button type="button" onClick={() => onOpen(l.leadId)} className="w-full px-4 py-3.5 text-left">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{l.name}</span>
                  <StatusBadge s={l.status} />
                </span>
                <span className="mt-1 block text-sm text-ink-soft">
                  {l.phone} · {l.source} · {fmtDate(l.createdAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!filtered.length && <p className="px-4 py-10 text-center text-ink-soft">{leads.length ? "Không có khách nào khớp bộ lọc." : "Chưa có khách đăng ký. Khi có, họ sẽ hiện ở đây."}</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

type Api = <T>(action: string, payload?: Record<string, unknown>) => Promise<T>;

function LeadDrawer({
  lead,
  api,
  demo,
  onClose,
  onSaved,
  studentId,
  onConvert,
  onOpenStudent,
}: {
  lead: Lead;
  api: Api;
  demo: boolean;
  onClose: () => void;
  onSaved: (l: Lead) => void;
  studentId?: string;
  onConvert: () => void;
  onOpenStudent: (id: string) => void;
}) {
  const [form, setForm] = useState(lead);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [when, setWhen] = useState(lead.trialAt ? lead.trialAt.slice(0, 16) : "");
  const [duration, setDuration] = useState(60);
  const [notify, setNotify] = useState(true);
  const [conflicts, setConflicts] = useState<{ title: string; start: string; end: string }[] | null>(null);

  useEffect(() => {
    setForm(lead);
    setWhen(lead.trialAt ? lead.trialAt.slice(0, 16) : "");
  }, [lead]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const set = (k: keyof Lead) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ type: "err", text: e instanceof ApiError ? e.message : "Có lỗi xảy ra." });
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    run("save", async () => {
      if (!normalizePhone(form.phone)) throw new ApiError("invalid", "Số điện thoại không hợp lệ.");
      const changes: Record<string, string> = {};
      (["name", "phone", "email", "job", "level", "goal", "challenge", "timeSlots", "status"] as const).forEach((k) => {
        if (form[k] !== lead[k]) changes[k] = form[k];
      });
      if (!Object.keys(changes).length && !note.trim()) {
        setMsg({ type: "ok", text: "Không có thay đổi nào." });
        return;
      }
      const r = await api<{ lead: Lead }>("adminUpdate", { leadId: lead.leadId, changes, note: note.trim() });
      onSaved(r.lead);
      setNote("");
      setMsg({ type: "ok", text: "Đã lưu." });
    });

  const schedule = (force = false) =>
    run("schedule", async () => {
      if (!when) throw new ApiError("invalid", "Chọn ngày giờ học thử trước.");
      try {
        const r = await api<{ lead: Lead; meetLink: string; emailed: boolean; meetCreated: boolean }>("adminSchedule", {
          leadId: lead.leadId,
          start: when,
          duration,
          notifyStudent: notify,
          force,
        });
        onSaved(r.lead);
        setConflicts(null);
        setMsg({
          type: "ok",
          text: `Đã tạo lịch học thử ${fmtDate(r.lead.trialAt)}.${r.meetCreated ? " Đã có link Google Meet." : " Chưa tạo được link Meet, xem README để bật Calendar API."}${r.emailed ? " Đã gửi email xác nhận cho học viên." : ""}`,
        });
      } catch (e) {
        if (e instanceof ApiError && e.code === "conflict") {
          const d = e.data as { data?: { conflicts?: { title: string; start: string; end: string }[] } };
          setConflicts(d?.data?.conflicts || []);
          return;
        }
        throw e;
      }
    });

  const cancelTrial = () =>
    run("cancel", async () => {
      const r = await api<{ lead: Lead }>("adminCancelTrial", { leadId: lead.leadId });
      onSaved(r.lead);
      setMsg({ type: "ok", text: "Đã hủy lịch học thử và xóa sự kiện trên Google Calendar." });
    });

  const zalo = lead.phone ? `https://zalo.me/${lead.phone}` : "";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-wine-night/30 p-0 backdrop-blur-sm md:p-4" role="dialog" aria-modal="true" aria-labelledby="drawer-title" onClick={onClose}>
      <div className="glass-strong h-full w-full max-w-xl overflow-y-auto bg-cream/90 md:rounded-[2rem]" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-rose-line/70 bg-cream/85 px-5 py-4 backdrop-blur-xl md:px-7">
          <div>
            <h2 id="drawer-title" className="text-xl font-extrabold tracking-[-0.015em]">
              {lead.name}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              {lead.leadId} · đăng ký {fmtDate(lead.createdAt)}
              {Number(lead.submissions) > 1 && ` · ${lead.submissions} lần`}
            </p>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-blush" aria-label="Đóng">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-8 px-5 py-6 md:px-7">
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${lead.phone}`} className="btn btn-primary min-h-10 px-4 text-sm">
              Gọi {lead.phone}
            </a>
            {zalo && (
              <a href={zalo} target="_blank" rel="noopener" className="btn btn-ghost min-h-10 px-4 text-sm">
                Nhắn Zalo
              </a>
            )}
            {lead.email && (
              <a href={`mailto:${lead.email}`} className="btn btn-ghost min-h-10 px-4 text-sm">
                Gửi email
              </a>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-wine/15 bg-blush/70 p-4">
            {studentId ? (
              <>
                <span className="text-sm">
                  Đã là học viên <b>{studentId}</b>.
                </span>
                <button type="button" onClick={() => onOpenStudent(studentId)} className="btn btn-ghost min-h-10 px-4 text-sm">
                  Mở hồ sơ học viên
                </button>
              </>
            ) : (
              <>
                <span className="text-sm leading-snug">Khách đã chốt học? Tạo hồ sơ học viên để điểm danh và theo dõi học phí.</span>
                <button type="button" onClick={onConvert} className="btn btn-primary min-h-10 shrink-0 px-4 text-sm">
                  Chuyển thành học viên
                </button>
              </>
            )}
          </div>

          {msg && (
            <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-[#fff1ec] text-[#7a2a12]"}`}>
              {msg.text}
            </p>
          )}

          <section>
            <h3 className="font-bold">Trạng thái và ghi chú</h3>
            <label className="mt-3 block text-sm font-semibold" htmlFor="st">
              Trạng thái
            </label>
            <select id="st" value={form.status} onChange={set("status")} className="field mt-1.5">
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            <label className="mt-4 block text-sm font-semibold" htmlFor="note">
              Thêm ghi chú tư vấn
            </label>
            <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="field mt-1.5" placeholder="Ví dụ: đã gọi, khách muốn học tối thứ Năm" />
            {lead.notes && <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl bg-white p-3 font-sans text-sm leading-relaxed text-ink/80">{lead.notes}</pre>}
          </section>

          <section>
            <h3 className="font-bold">Thông tin khách hàng</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["name", "Họ và tên"],
                  ["phone", "Số điện thoại/Zalo"],
                  ["email", "Email"],
                  ["job", "Nghề nghiệp/Chức vụ"],
                  ["level", "Trình độ"],
                  ["goal", "Mục tiêu"],
                ] as [keyof Lead, string][]
              ).map(([k, label]) => (
                <label key={k} className="block text-sm font-semibold">
                  {label}
                  <input value={form[k]} onChange={set(k)} className="field mt-1.5 font-normal" />
                </label>
              ))}
            </div>
            <label className="mt-3 block text-sm font-semibold">
              Khó khăn hiện tại
              <textarea rows={3} value={form.challenge} onChange={set("challenge")} className="field mt-1.5 font-normal" />
            </label>
            <label className="mt-3 block text-sm font-semibold">
              Khung giờ mong muốn
              <input value={form.timeSlots} onChange={set("timeSlots")} className="field mt-1.5 font-normal" />
            </label>
            <button type="button" onClick={save} disabled={!!busy} className="btn btn-primary mt-5 w-full">
              {busy === "save" ? "Đang lưu…" : "Lưu thay đổi"}
            </button>
          </section>

          <section className="rounded-[1.5rem] border border-white bg-white/70 p-5">
            <h3 className="font-bold">Lịch học thử</h3>
            {lead.trialAt && (
              <div className="mt-3 rounded-xl bg-sky-50 p-4 text-sm">
                <p>
                  Đã xác nhận: <b>{fmtDate(lead.trialAt)}</b>
                </p>
                {lead.meetLink && (
                  <p className="mt-1 break-all">
                    Google Meet:{" "}
                    <a href={lead.meetLink} target="_blank" rel="noopener" className="font-semibold text-wine underline">
                      {lead.meetLink}
                    </a>
                  </p>
                )}
              </div>
            )}
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Khách muốn: {lead.timeSlots || "chưa chọn khung giờ"}. Chỉ xác nhận lịch sau khi đã thống nhất với khách. Hệ thống sẽ kiểm tra lịch Google Calendar của Annie trước khi tạo.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_9rem]">
              <label className="block text-sm font-semibold">
                Ngày giờ (giờ Việt Nam)
                <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="field mt-1.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Thời lượng
                <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="field mt-1.5 font-normal">
                  {[30, 45, 60, 90].map((m) => (
                    <option key={m} value={m}>
                      {m} phút
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-3 flex items-start gap-3 text-sm">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#9F1239]" />
              Gửi email xác nhận và lời mời lịch cho học viên {lead.email ? `(${lead.email})` : "(khách chưa có email)"}
            </label>

            {conflicts && (
              <div role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">Khung giờ này trùng lịch khác của Annie:</p>
                <ul className="mt-2 list-disc pl-5">
                  {conflicts.map((c, i) => (
                    <li key={i}>
                      {c.title || "(không tiêu đề)"}: {c.start}–{c.end}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setConflicts(null)} className="btn btn-ghost min-h-10 px-4 text-sm">
                    Chọn giờ khác
                  </button>
                  <button type="button" onClick={() => schedule(true)} className="rounded-full px-4 py-2 text-sm font-semibold text-amber-900 underline">
                    Vẫn tạo lịch
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => schedule(false)} disabled={!!busy || demo} className="btn btn-primary min-h-11 flex-1 px-5 text-sm">
                {busy === "schedule" ? "Đang kiểm tra lịch…" : lead.trialAt ? "Đổi lịch học thử" : "Kiểm tra lịch và xác nhận"}
              </button>
              {lead.trialAt && (
                <button type="button" onClick={cancelTrial} disabled={!!busy || demo} className="btn btn-ghost min-h-11 px-5 text-sm">
                  {busy === "cancel" ? "Đang hủy…" : "Hủy lịch"}
                </button>
              )}
            </div>
          </section>

          <section>
            <h3 className="font-bold">Nguồn khách</h3>
            <dl className="mt-3 grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              {(
                [
                  ["Nguồn", lead.source],
                  ["Nguồn lần đầu", lead.firstSource],
                  ["utm_campaign", lead.utm_campaign],
                  ["utm_content", lead.utm_content],
                  ["utm_term", lead.utm_term],
                  ["Referrer", lead.referrer],
                  ["Trang đích", lead.landingPage],
                ] as [string, string][]
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-soft">{k}</dt>
                    <dd className="break-all">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>

          {lead.history && (
            <section>
              <h3 className="font-bold">Lịch sử</h3>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-soft">{lead.history}</pre>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SettingsPanel({ api, demo }: { api: Api; demo: boolean }) {
  const [s, setS] = useState<Settings | null>(demo ? demoSettings : null);
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });

  useEffect(() => {
    if (demo) return;
    api<{ settings: Settings }>("adminSettingsGet")
      .then((r) => setS({ ...r.settings, adminUrl: r.settings.adminUrl || window.location.href.split("#")[0] }))
      .catch((e) => setMsg({ type: "err", text: e instanceof ApiError ? e.message : "Không tải được cài đặt." }));
  }, [api, demo]);

  if (!s) return <p className="py-20 text-center text-ink-soft">{msg?.text || "Đang tải cài đặt…"}</p>;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!s) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ settings: Settings }>("adminSettingsSet", {
        settings: {
          zaloPhone: s.zaloPhone,
          messengerUrl: s.messengerUrl,
          notifyEmail: s.notifyEmail,
          sendStudentEmail: s.sendStudentEmail,
          adminUrl: s.adminUrl,
          metaPixelId: s.metaPixelId,
          metaTestEventCode: s.metaTestEventCode,
          ...(token ? { metaCapiToken: token } : {}),
        },
      });
      setS(r.settings);
      setToken("");
      setMsg({ type: "ok", text: "Đã lưu cài đặt. Số Zalo và link Messenger mới hiện trên website ngay." });
    } catch (e) {
      setMsg({ type: "err", text: e instanceof ApiError ? e.message : "Không lưu được." });
    } finally {
      setBusy(false);
    }
  }

  async function changePw(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api("adminChangePassword", pw);
      setPw({ current: "", next: "" });
      setMsg({ type: "ok", text: "Đã đổi mật khẩu." });
    } catch (e) {
      setMsg({ type: "err", text: e instanceof ApiError ? e.message : "Không đổi được mật khẩu." });
    }
  }

  const field = (k: keyof Settings, label: string, hint?: string, type = "text") => (
    <label className="block text-sm font-semibold">
      {label}
      <input type={type} value={String(s[k] ?? "")} onChange={(e) => setS({ ...s, [k]: e.target.value })} className="field mt-1.5 font-normal" />
      {hint && <span className="mt-1 block text-xs font-normal text-ink-soft">{hint}</span>}
    </label>
  );

  return (
    <div className="max-w-3xl space-y-6">
      <h2 className="border-l-4 border-wine pl-2.5 text-lg font-bold">Cài đặt</h2>
      {msg && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-[#fff1ec] text-[#7a2a12]"}`}>
          {msg.text}
        </p>
      )}

      <form onSubmit={save} className="space-y-6">
        <section className="glass-strong rounded-[1.5rem] p-5 md:p-6">
          <h2 className="font-bold">Liên hệ trên website</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {field("zaloPhone", "Số Zalo", "Hiện ở nút Zalo nổi và chân trang. Để trống để ẩn nút Zalo.")}
            {field("messengerUrl", "Link Messenger", "Dạng https://m.me/tên-trang")}
          </div>
        </section>

        <section className="glass-strong rounded-[1.5rem] p-5 md:p-6">
          <h2 className="font-bold">Email</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {field("notifyEmail", "Email nhận thông báo lead mới")}
            {field("adminUrl", "Link trang quản trị", "Gắn vào email thông báo để mở nhanh.")}
          </div>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" checked={s.sendStudentEmail} onChange={(e) => setS({ ...s, sendStudentEmail: e.target.checked })} className="mt-0.5 h-5 w-5 accent-[#9F1239]" />
            Gửi email xác nhận đã nhận đăng ký cho học viên
          </label>
          <p className="mt-3 text-xs text-ink-soft">
            Gmail cá nhân gửi được khoảng 100 email/ngày qua Apps Script. Hôm nay còn: {s.mailQuotaLeft ?? "?"} email.
          </p>
        </section>

        <section className="glass-strong rounded-[1.5rem] p-5 md:p-6">
          <h2 className="font-bold">Meta Conversions API</h2>
          <p className="mt-1 text-sm text-ink-soft">Gửi sự kiện Lead và Schedule từ máy chủ sang Meta để đo quảng cáo chính xác hơn. Để trống nếu chưa dùng.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {field("metaPixelId", "Pixel ID (Dataset ID)")}
            {field("metaTestEventCode", "Test event code", "Chỉ điền khi đang thử trong Events Manager.")}
          </div>
          <label className="mt-4 block text-sm font-semibold">
            Access token
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} className="field mt-1.5 font-normal" placeholder={s.metaCapiTokenSet ? "Đã lưu. Nhập token mới để thay." : "Dán token từ Events Manager"} autoComplete="off" />
            <span className="mt-1 block text-xs font-normal text-ink-soft">Token chỉ lưu trên Apps Script, không hiện lại trên trình duyệt.</span>
          </label>
        </section>

        <p className="text-sm text-ink-soft">
          Google Meet tự động: {s.calendarMeet ? "đang bật" : "chưa bật (lịch vẫn tạo trên Calendar nhưng không có link Meet, xem README)"}.
        </p>
        <button className="btn btn-primary" disabled={busy || demo}>
          {busy ? "Đang lưu…" : "Lưu cài đặt"}
        </button>
      </form>

      <form onSubmit={changePw} className="glass-strong rounded-[1.5rem] p-5 md:p-6">
        <h2 className="font-bold">Đổi mật khẩu admin</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Mật khẩu hiện tại
            <input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className="field mt-1.5 font-normal" />
          </label>
          <label className="block text-sm font-semibold">
            Mật khẩu mới (ít nhất 8 ký tự)
            <input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="field mt-1.5 font-normal" />
          </label>
        </div>
        <button className="btn btn-ghost mt-5" disabled={demo || !pw.current || pw.next.length < 8}>
          Đổi mật khẩu
        </button>
      </form>
    </div>
  );
}
