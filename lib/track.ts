// Một chỗ duy nhất để bắn sự kiện sang Meta Pixel, GA4, GTM (dataLayer) và TikTok Pixel.
// Mỗi công cụ chỉ chạy khi đã điền ID trong config/site.json.

type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    ttq?: { track: (event: string, params?: Params, opts?: Params) => void; page: () => void };
  }
}

export type TrackEvent = "ViewContent" | "FormStart" | "Contact" | "Lead";

const GA4_NAME: Record<TrackEvent, string> = {
  ViewContent: "view_item",
  FormStart: "form_start",
  Contact: "contact",
  Lead: "generate_lead",
};

const TIKTOK_NAME: Partial<Record<TrackEvent, string>> = {
  ViewContent: "ViewContent",
  Contact: "Contact",
  Lead: "SubmitForm",
};

const once = new Set<string>();

export function newEventId(prefix = "ev") {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${rand}`;
}

export function track(event: TrackEvent, params: Params = {}, opts: { eventId?: string; onceKey?: string } = {}) {
  if (typeof window === "undefined") return;
  if (opts.onceKey) {
    if (once.has(opts.onceKey)) return;
    once.add(opts.onceKey);
  }
  const eventId = opts.eventId;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, event_id: eventId, ...params });

  if (window.fbq) {
    const standard = event !== "FormStart";
    window.fbq(standard ? "track" : "trackCustom", event, params, eventId ? { eventID: eventId } : undefined);
  }
  if (window.gtag) window.gtag("event", GA4_NAME[event], params);
  const tt = TIKTOK_NAME[event];
  if (window.ttq && tt) window.ttq.track(tt, params, eventId ? { event_id: eventId } : undefined);
}
