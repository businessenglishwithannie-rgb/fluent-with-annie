"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Logo from "@/components/Logo";
import { ApiError, apiConfigured, callApi, normalizePhone } from "@/lib/api";
import { asset } from "@/lib/site";
import { downloadCsv } from "./csv";
import { demoLeads, demoSettings } from "./demo";
import { BOOKED_OR_LATER, STATUSES, STATUS_LABEL, STATUS_STYLE, TRIALED_OR_LATER, type Lead, type Settings } from "./types";

const TOKEN_KEY = "fwa_admin_token";
type Tab = "overview" | "leads" | "settings";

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
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <div className="w-full max-w-sm">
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
          <div className="mt-8 rounded-2xl border border-rose-line bg-white p-5">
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

  const api = useCallback(
    async <T,>(action: string, payload: Record<string, unknown> = {}): Promise<T> => {
      if (demo) throw new ApiError("demo", "Đây là chế độ xem thử, thay đổi không được lưu.");
      try {
        return await callApi<T>(action, { ...payload, token });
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
    try {
      const r = await api<{ leads: Lead[]; sheetUrl: string }>("adminList");
      setLeads(r.leads);
      setSheetUrl(r.sheetUrl);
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

  const tabs: [Tab, string][] = [
    ["overview", "Tổng quan"],
    ["leads", "Khách hàng"],
    ["settings", "Cài đặt"],
  ];

  return (
    <div className="min-h-screen bg-[#fbf3f0]">
      <header className="sticky top-0 z-30 border-b border-rose-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            {sheetUrl && (
              <a href={sheetUrl} target="_blank" rel="noopener" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-wine hover:bg-blush sm:inline-block">
                Mở Google Sheet
              </a>
            )}
            <button type="button" onClick={() => onLogout()} className="rounded-full px-4 py-2 text-sm font-semibold text-ink-soft hover:bg-blush">
              {demo ? "Thoát xem thử" : "Đăng xuất"}
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 md:px-6" aria-label="Mục quản trị">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              aria-current={tab === k ? "page" : undefined}
              className={`border-b-2 px-4 py-3 text-[0.9375rem] font-semibold whitespace-nowrap ${tab === k ? "border-wine text-wine" : "border-transparent text-ink-soft hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {demo && (
        <p className="mx-auto mt-4 max-w-7xl px-4 md:px-6">
          <span className="block rounded-xl bg-amber-100 px-4 py-3 text-sm font-medium text-amber-900">
            Đang xem thử với dữ liệu mẫu. Không có khách hàng thật nào ở đây, mọi thay đổi không được lưu.
          </span>
        </p>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
        {error && (
          <div role="alert" className="mb-6 flex items-center justify-between gap-4 rounded-xl bg-[#fff1ec] px-4 py-3 text-[#7a2a12]">
            <span>{error}</span>
            <button type="button" onClick={load} className="font-semibold underline">
              Tải lại
            </button>
          </div>
        )}
        {loading ? (
          <p className="py-20 text-center text-ink-soft">Đang tải dữ liệu…</p>
        ) : tab === "overview" ? (
          <Overview leads={leads} onOpen={setOpenId} onRefresh={load} demo={demo} />
        ) : tab === "leads" ? (
          <LeadsTable leads={leads} onOpen={setOpenId} onRefresh={load} />
        ) : (
          <SettingsPanel api={api} demo={demo} />
        )}
      </main>

      {open && <LeadDrawer lead={open} api={api} demo={demo} onClose={() => setOpenId(null)} onSaved={replaceLead} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-rose-line bg-white p-5">
      <p className="text-sm font-medium text-ink-soft">{label}</p>
      <p className="mt-2 text-3xl font-extrabold tracking-[-0.02em] tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

function Overview({ leads, onOpen, onRefresh, demo }: { leads: Lead[]; onOpen: (id: string) => void; onRefresh: () => void; demo: boolean }) {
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
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
      out.push({ day: key, label: `${key.slice(8, 10)}/${key.slice(5, 7)}`, n: leads.filter((l) => l.createdAt.startsWith(key)).length });
    }
    return out;
  }, [leads]);
  const maxDay = Math.max(1, ...days.map((d) => d.n));

  const upcoming = leads
    .filter((l) => l.status === "TRIAL_BOOKED" && l.trialAt)
    .sort((a, b) => a.trialAt.localeCompare(b.trialAt));
  const fresh = leads.filter((l) => l.status === "NEW").slice(0, 6);

  const funnel = [
    ["Đăng ký", total],
    ["Đặt lịch học thử", booked],
    ["Đã học thử", trialed],
    ["Đóng học phí", paid],
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Tổng quan</h1>
        {!demo && (
          <button type="button" onClick={onRefresh} className="rounded-full px-4 py-2 text-sm font-semibold text-wine hover:bg-blush">
            Làm mới
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Tổng khách đăng ký" value={total} />
        <Kpi label="Lead mới hôm nay" value={newToday} />
        <Kpi label="Đã đặt lịch học thử" value={booked} hint="Gồm cả đã học thử, đã đóng phí" />
        <Kpi label="Đã hoàn thành học thử" value={trialed} />
        <Kpi label="Đã đóng học phí" value={paid} />
        <Kpi label="Tỷ lệ chuyển đổi" value={pct(paid, total)} hint="Đóng học phí / tổng đăng ký" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
          <h2 className="font-bold">Phễu chuyển đổi</h2>
          <ol className="mt-5 space-y-4">
            {funnel.map(([label, n], i) => (
              <li key={label}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold">{label}</span>
                  <span className="tabular-nums text-ink-soft">
                    <b className="text-ink">{n}</b> {i > 0 && `· ${pct(n, funnel[i - 1][1])} so với bước trước`}
                  </span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-blush">
                  <div className="h-full rounded-full bg-wine" style={{ width: total ? `${Math.max(2, (n / total) * 100)}%` : "0%" }} />
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
          <h2 className="font-bold">Đăng ký 14 ngày gần nhất</h2>
          <div className="mt-6 flex h-40 items-end gap-1.5" role="img" aria-label="Biểu đồ số đăng ký mỗi ngày trong 14 ngày">
            {days.map((d) => (
              <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[0.6875rem] font-semibold tabular-nums text-ink-soft">{d.n || ""}</span>
                <div className="w-full rounded-t-md bg-wine" style={{ height: `${(d.n / maxDay) * 100}%`, minHeight: d.n ? 4 : 1, opacity: d.n ? 1 : 0.15 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5 text-[0.625rem] text-ink-soft">
            {days.map((d, i) => (
              <span key={d.day} className="flex-1 text-center tabular-nums">
                {i % 2 === 0 ? d.label : ""}
              </span>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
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
                  <tr key={s} className="border-t border-rose-line">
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

        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
          <h2 className="font-bold">Việc cần làm</h2>
          <h3 className="mt-4 text-sm font-semibold text-ink-soft">Lịch học thử sắp tới ({upcoming.length})</h3>
          <ul className="mt-2 divide-y divide-rose-line">
            {upcoming.length ? (
              upcoming.map((l) => (
                <li key={l.leadId}>
                  <button type="button" onClick={() => onOpen(l.leadId)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-wine">
                    <span className="font-medium">{l.name}</span>
                    <span className="text-sm tabular-nums text-ink-soft">{fmtDate(l.trialAt)}</span>
                  </button>
                </li>
              ))
            ) : (
              <li className="py-2.5 text-sm text-ink-soft">Chưa có lịch nào.</li>
            )}
          </ul>
          <h3 className="mt-5 text-sm font-semibold text-ink-soft">Khách mới chưa liên hệ</h3>
          <ul className="mt-2 divide-y divide-rose-line">
            {fresh.length ? (
              fresh.map((l) => (
                <li key={l.leadId}>
                  <button type="button" onClick={() => onOpen(l.leadId)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-wine">
                    <span className="font-medium">{l.name}</span>
                    <span className="text-sm text-ink-soft">{l.phone}</span>
                  </button>
                </li>
              ))
            ) : (
              <li className="py-2.5 text-sm text-ink-soft">Đã liên hệ hết khách mới.</li>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StatusBadge({ s }: { s: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[s] || "bg-zinc-100"}`}>{STATUS_LABEL[s] || s}</span>;
}

function LeadsTable({ leads, onOpen, onRefresh }: { leads: Lead[]; onOpen: (id: string) => void; onRefresh: () => void }) {
  const [q, setQ] = useState("");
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
        <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Khách hàng</h1>
        <div className="flex gap-2">
          <button type="button" onClick={onRefresh} className="rounded-full px-4 py-2 text-sm font-semibold text-wine hover:bg-blush">
            Làm mới
          </button>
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

      <div className="mt-3 overflow-hidden rounded-2xl border border-rose-line bg-white">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-cream text-left text-ink-soft">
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
                <tr key={l.leadId} onClick={() => onOpen(l.leadId)} className="cursor-pointer border-t border-rose-line hover:bg-cream">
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
        <ul className="divide-y divide-rose-line md:hidden">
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

function LeadDrawer({ lead, api, demo, onClose, onSaved }: { lead: Lead; api: Api; demo: boolean; onClose: () => void; onSaved: (l: Lead) => void }) {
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
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" role="dialog" aria-modal="true" aria-labelledby="drawer-title" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-cream shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-rose-line bg-cream px-5 py-4 md:px-7">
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

          <section className="rounded-2xl border border-rose-line bg-white p-5">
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
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Cài đặt</h1>
      {msg && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-[#fff1ec] text-[#7a2a12]"}`}>
          {msg.text}
        </p>
      )}

      <form onSubmit={save} className="space-y-6">
        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
          <h2 className="font-bold">Liên hệ trên website</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {field("zaloPhone", "Số Zalo", "Hiện ở nút Zalo nổi và chân trang. Để trống để ẩn nút Zalo.")}
            {field("messengerUrl", "Link Messenger", "Dạng https://m.me/tên-trang")}
          </div>
        </section>

        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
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

        <section className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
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

      <form onSubmit={changePw} className="rounded-2xl border border-rose-line bg-white p-5 md:p-6">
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
