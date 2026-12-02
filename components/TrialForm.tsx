"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, apiConfigured, callApi, normalizePhone } from "@/lib/api";
import { getAttribution } from "@/lib/attribution";
import { goals, levels, timeSlots } from "@/lib/content";
import { newEventId, track } from "@/lib/track";
import { useContact } from "@/lib/useContact";
import { PAINS_EVENT } from "@/components/Pains";
import { asset } from "@/lib/site";

type Props = { contactImage?: string | null; avatar?: string | null };

const steps = [
  "Bạn gửi đăng ký trong 1 phút",
  "Annie liên hệ để xác nhận lịch phù hợp",
  "Kiểm tra đầu vào và học thử 1-1 qua Google Meet",
  "Annie tư vấn lộ trình, bạn quyết định có học tiếp hay không",
];

type Errors = Partial<Record<"name" | "phone" | "email" | "consent", string>>;

const emailOk = (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

export default function TrialForm({ contactImage, avatar }: Props) {
  const contact = useContact();
  const startedAt = useRef(Date.now());
  const started = useRef(false);
  const challengeTouched = useRef(false);
  const [challenge, setChallenge] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [serverMsg, setServerMsg] = useState("");

  // Nhận các vấn đề khách đã chọn ở phần "Bạn có đang gặp những vấn đề này?"
  useEffect(() => {
    const fill = (list: string[]) => {
      if (challengeTouched.current) return;
      setChallenge(list.length ? list.map((x) => `- ${x}`).join("\n") : "");
    };
    try {
      const saved = JSON.parse(sessionStorage.getItem("fwa_pains") || "[]");
      if (Array.isArray(saved)) fill(saved);
    } catch {}
    const onPains = (e: Event) => fill((e as CustomEvent<string[]>).detail || []);
    window.addEventListener(PAINS_EVENT, onPains);
    return () => window.removeEventListener(PAINS_EVENT, onPains);
  }, []);

  const onFirstTouch = () => {
    if (started.current) return;
    started.current = true;
    track("FormStart", { form_name: "dang-ky-hoc-thu" });
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending" || status === "done") return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    const phoneRaw = String(fd.get("phone") || "").trim();
    const phone = normalizePhone(phoneRaw);
    const email = String(fd.get("email") || "").trim();
    const consent = fd.get("consent") === "on";

    const errs: Errors = {};
    if (name.length < 2) errs.name = "Bạn nhập họ và tên giúp Annie nhé.";
    if (!phone) errs.phone = "Số điện thoại chưa đúng. Ví dụ: 0912 345 678.";
    if (!emailOk(email)) errs.email = "Email chưa đúng định dạng.";
    if (!consent) errs.consent = "Bạn cần đồng ý để Annie liên hệ tư vấn.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      const key = Object.keys(errs)[0];
      (form.elements.namedItem(key) as HTMLInputElement | null)?.focus();
      return;
    }

    try {
      const last = Number(localStorage.getItem("fwa_last_submit") || 0);
      if (Date.now() - last < 60_000) {
        setStatus("done");
        return;
      }
    } catch {}

    setStatus("sending");
    setServerMsg("");
    const eventId = newEventId("lead");
    try {
      const res = await callApi<{ ok: true; isNew: boolean; leadId?: string }>("submitLead", {
        lead: {
          name,
          phone,
          email,
          job: String(fd.get("job") || "").trim(),
          level: String(fd.get("level") || ""),
          goal: String(fd.get("goal") || ""),
          challenge: challenge.trim(),
          timeSlots: fd.getAll("timeSlots").map(String),
          timeNote: String(fd.get("timeNote") || "").trim(),
          consent,
        },
        meta: {
          ...getAttribution(),
          eventId,
          pageUrl: window.location.href,
          userAgent: navigator.userAgent,
        },
        website: String(fd.get("website") || ""),
        elapsedMs: Date.now() - startedAt.current,
      });
      try {
        localStorage.setItem("fwa_last_submit", String(Date.now()));
      } catch {}
      if (res.isNew) track("Lead", { content_name: "dang-ky-hoc-thu", currency: "VND", value: 0 }, { eventId });
      setStatus("done");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.code === "not_configured"
            ? "Form đăng ký đang được bảo trì. Bạn nhắn Annie qua Messenger hoặc Zalo giúp mình nhé."
            : err.message
          : "Có lỗi xảy ra. Bạn thử lại sau ít phút.";
      setServerMsg(msg);
      setStatus("error");
    }
  }

  const fieldErr = (k: keyof Errors) =>
    errors[k] ? (
      <p id={`${k}-err`} className="mt-1.5 text-sm font-medium text-[#b4320c]">
        {errors[k]}
      </p>
    ) : null;

  return (
    <section id="dang-ky" className="wrap py-6 md:py-10" aria-labelledby="form-title">
      <div className="glass-wine grid gap-12 rounded-[2rem] p-5 text-cream md:rounded-[2.5rem] md:p-12 lg:grid-cols-12 lg:gap-14">
        <div className="flex flex-col lg:col-span-5">
          <h2 id="form-title" className="h2">
            Bắt đầu hành trình tiếng Anh của bạn cùng Annie.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-cream/85">Miễn phí kiểm tra đầu vào và buổi học đầu tiên.</p>
          <ol className="mt-10 space-y-5">
            {steps.map((s, i) => (
              <li key={s} className="flex items-start gap-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cream text-[0.9375rem] font-bold text-wine">
                  {i + 1}
                </span>
                <span className="pt-1.5 text-[1.0625rem] leading-snug">{s}</span>
              </li>
            ))}
          </ol>
          {(contact.messengerUrl || contact.zaloLink) && (
            <p className="mt-10 text-cream/80">
              Muốn hỏi trước?{" "}
              {contact.messengerUrl && (
                <a className="font-semibold text-cream underline underline-offset-4" href={contact.messengerUrl} target="_blank" rel="noopener" onClick={() => track("Contact", { method: "messenger" })}>
                  Nhắn Messenger
                </a>
              )}
              {contact.messengerUrl && contact.zaloLink && " hoặc "}
              {contact.zaloLink && (
                <a className="font-semibold text-cream underline underline-offset-4" href={contact.zaloLink} target="_blank" rel="noopener" onClick={() => track("Contact", { method: "zalo" })}>
                  Zalo
                </a>
              )}
              .
            </p>
          )}
          {contactImage && (
            <figure className="relative mt-10 hidden lg:mt-auto lg:block">
              <div className="overflow-hidden rounded-[1.75rem] border-[5px] border-white/25 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={contactImage} alt="Coach Annie" width={720} height={900} loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover object-top" />
              </div>
              <figcaption className="glass-strong absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-2xl p-3.5 text-ink">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-wine text-white" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 20 20">
                    <path d="M6.6 3.5 8.4 7a1 1 0 0 1-.2 1.2L7 9.3a10 10 0 0 0 3.7 3.7l1.1-1.2a1 1 0 0 1 1.2-.2l3.5 1.8a1 1 0 0 1 .5 1.1l-.5 2.1a1.5 1.5 0 0 1-1.6 1.1C8.4 17.2 2.8 11.6 2.4 5.1A1.5 1.5 0 0 1 3.5 3.5l2.1-.5a1 1 0 0 1 1 .5Z" fill="currentColor" />
                  </svg>
                </span>
                <span className="leading-snug">
                  <span className="block text-[0.9375rem] font-bold">Annie sẽ gọi để chốt lịch với bạn</span>
                  <span className="block text-sm text-ink-soft">Qua điện thoại hoặc Zalo</span>
                </span>
              </figcaption>
            </figure>
          )}
          {avatar && (
            <div className="mt-8 flex items-center gap-3 lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatar} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 rounded-full border-2 border-white/70 object-cover" />
              <p className="text-sm leading-snug text-cream/85">Annie sẽ gọi để chốt lịch kiểm tra đầu vào và học thử với bạn.</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <div className="glass-strong rounded-[1.75rem] bg-cream/95 p-5 text-ink md:p-9">
            {status === "done" ? (
              <div role="status" className="py-10 text-center md:py-16">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blush">
                  <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
                    <path d="m8 15.5 4.5 4.5L22.5 10" fill="none" stroke="#9F1239" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="mx-auto mt-6 max-w-md text-xl font-semibold leading-snug">
                  Cảm ơn bạn đã đăng ký! Annie sẽ liên hệ để xác nhận lịch kiểm tra đầu vào và buổi học thử phù hợp.
                </p>
              </div>
            ) : (
              <form noValidate onSubmit={onSubmit} onFocusCapture={onFirstTouch} aria-describedby="form-note">
                {!apiConfigured() && (
                  <p className="mb-6 rounded-xl bg-blush px-4 py-3 text-sm text-wine-deep">
                    Chưa kết nối máy chủ đăng ký (thiếu apiUrl trong config/site.json). Form vẫn hiển thị để duyệt giao diện.
                  </p>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="name" className="mb-2 block font-semibold">
                      Họ và tên <span className="text-wine">*</span>
                    </label>
                    <input id="name" name="name" autoComplete="name" required maxLength={80} className="field" aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-err" : undefined} placeholder="Nguyễn Minh Anh" />
                    {fieldErr("name")}
                  </div>
                  <div>
                    <label htmlFor="phone" className="mb-2 block font-semibold">
                      Số điện thoại/Zalo <span className="text-wine">*</span>
                    </label>
                    <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} className="field" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "phone-err" : undefined} placeholder="0912 345 678" />
                    {fieldErr("phone")}
                  </div>
                  <div>
                    <label htmlFor="email" className="mb-2 block font-semibold">
                      Email
                    </label>
                    <input id="email" name="email" type="email" autoComplete="email" maxLength={120} className="field" aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-err" : undefined} placeholder="ban@congty.com" />
                    {fieldErr("email")}
                  </div>
                  <div>
                    <label htmlFor="job" className="mb-2 block font-semibold">
                      Nghề nghiệp hoặc chức vụ
                    </label>
                    <input id="job" name="job" autoComplete="organization-title" maxLength={120} className="field" placeholder="Kế toán, trưởng nhóm sales..." />
                  </div>
                </div>

                <fieldset className="mt-7">
                  <legend className="mb-3 font-semibold">Trình độ tiếng Anh hiện tại</legend>
                  <div className="flex flex-wrap gap-2">
                    {levels.map((l) => (
                      <label key={l} className="chip">
                        <input type="radio" name="level" value={l} className="sr-only" />
                        {l}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="mt-7">
                  <legend className="mb-3 font-semibold">Mục tiêu học</legend>
                  <div className="flex flex-wrap gap-2">
                    {goals.map((g) => (
                      <label key={g} className="chip">
                        <input type="radio" name="goal" value={g} className="sr-only" />
                        {g}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="mt-7">
                  <label htmlFor="challenge" className="mb-2 block font-semibold">
                    Khó khăn hiện tại
                  </label>
                  <textarea
                    id="challenge"
                    name="challenge"
                    rows={4}
                    maxLength={1500}
                    value={challenge}
                    onChange={(e) => {
                      challengeTouched.current = true;
                      setChallenge(e.target.value);
                    }}
                    className="field resize-y leading-relaxed"
                    placeholder="Ví dụ: hiểu khi đọc email nhưng không nói được trong cuộc họp với khách nước ngoài."
                  />
                </div>

                <fieldset className="mt-7">
                  <legend className="mb-3 font-semibold">Khung giờ mong muốn học thử</legend>
                  <div className="flex flex-wrap gap-2">
                    {timeSlots.map((t) => (
                      <label key={t} className="chip">
                        <input type="checkbox" name="timeSlots" value={t} className="sr-only" />
                        {t}
                      </label>
                    ))}
                  </div>
                  <input name="timeNote" maxLength={200} className="field mt-3" placeholder="Ghi thêm nếu cần, ví dụ: tối thứ Năm sau 20:30" aria-label="Ghi chú thêm về khung giờ" />
                </fieldset>

                {/* Bẫy spam: người thật không thấy ô này */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label htmlFor="website">Website</label>
                  <input id="website" name="website" tabIndex={-1} autoComplete="off" />
                </div>

                <div className="mt-8">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      name="consent"
                      required
                      className="mt-1 h-5 w-5 shrink-0 accent-[#9F1239]"
                      aria-invalid={!!errors.consent}
                      aria-describedby={errors.consent ? "consent-err" : undefined}
                    />
                    <span className="leading-relaxed">
                      Tôi đồng ý để Annie liên hệ tư vấn qua điện thoại, Zalo hoặc email. <span className="text-wine">*</span>
                    </span>
                  </label>
                  {fieldErr("consent")}
                </div>

                {status === "error" && (
                  <div role="alert" className="mt-6 rounded-xl border border-[#f1b7a5] bg-[#fff1ec] px-4 py-3 text-[0.9375rem] text-[#7a2a12]">
                    <p className="font-semibold">Chưa gửi được đăng ký.</p>
                    <p className="mt-1">{serverMsg}</p>
                    {(contact.messengerUrl || contact.zaloLink) && (
                      <p className="mt-2">
                        Bạn cũng có thể{" "}
                        {contact.messengerUrl && (
                          <a href={contact.messengerUrl} target="_blank" rel="noopener" className="font-semibold underline">
                            nhắn Messenger
                          </a>
                        )}
                        {contact.messengerUrl && contact.zaloLink && " hoặc "}
                        {contact.zaloLink && (
                          <a href={contact.zaloLink} target="_blank" rel="noopener" className="font-semibold underline">
                            nhắn Zalo
                          </a>
                        )}{" "}
                        cho Annie.
                      </p>
                    )}
                  </div>
                )}

                <button type="submit" disabled={status === "sending"} className="btn btn-primary mt-8 w-full text-[1.0625rem]" aria-busy={status === "sending"}>
                  {status === "sending" ? (
                    <>
                      <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
                        <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                      Đang gửi đăng ký…
                    </>
                  ) : (
                    "Đăng ký học thử miễn phí"
                  )}
                </button>
                <p id="form-note" className="mt-4 text-center text-sm text-ink-soft">
                  Chỉ cần họ tên và số điện thoại. Thông tin của bạn được bảo mật theo{" "}
                  <a href={asset("/chinh-sach-bao-mat/")} className="underline underline-offset-2">
                    chính sách bảo mật
                  </a>
                  .
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
