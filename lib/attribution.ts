// Lưu nguồn khách (UTM, click id, referrer) ngay khi vào trang để gửi kèm form đăng ký.

const KEY_FIRST = "fwa_first_touch";
const KEY_LAST = "fwa_last_touch";
const KEY_REF = "fwa_ref";

function readRef(): string {
  try {
    const v = JSON.parse(localStorage.getItem(KEY_REF) || "null") as { ref: string; at: number } | null;
    return v && Date.now() - v.at < 60 * 864e5 ? v.ref : "";
  } catch {
    return "";
  }
}
const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "ttclid"] as const;

export type Touch = Partial<Record<(typeof PARAMS)[number], string>> & {
  referrer?: string;
  landing_page?: string;
  at?: string;
};

function read(key: string): Touch | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Touch) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: Touch) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* trình duyệt chặn bộ nhớ: bỏ qua */
  }
}

export function captureAttribution() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const touch: Touch = {
    referrer: document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : "",
    landing_page: url.pathname + url.search,
    at: new Date().toISOString(),
  };
  let hasCampaign = false;
  for (const p of PARAMS) {
    const v = url.searchParams.get(p);
    if (v) {
      touch[p] = v.slice(0, 200);
      hasCampaign = true;
    }
  }
  // Link giới thiệu của học viên: ?ref=hv0003 (giữ 60 ngày)
  const ref = (url.searchParams.get("ref") || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
  if (ref) {
    try {
      localStorage.setItem(KEY_REF, JSON.stringify({ ref, at: Date.now() }));
    } catch {
      /* bỏ qua */
    }
  }
  if (!read(KEY_FIRST)) write(KEY_FIRST, touch);
  if (hasCampaign || touch.referrer || !read(KEY_LAST)) write(KEY_LAST, touch);

  // Cookie _fbc cho Conversions API khi khách đến từ quảng cáo Facebook
  const fbclid = url.searchParams.get("fbclid");
  if (fbclid && !getCookie("_fbc")) {
    const value = `fb.1.${Date.now()}.${fbclid}`;
    document.cookie = `_fbc=${value}; path=/; max-age=${60 * 60 * 24 * 90}; SameSite=Lax`;
  }
}

export function getCookie(name: string) {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : "";
}

/** Mô tả nguồn khách dễ đọc cho Annie: "facebook / cpc", "google (organic)", "trực tiếp"... */
export function describeSource(t: Touch | null): string {
  if (!t) return "Trực tiếp";
  if (t.utm_source) return [t.utm_source, t.utm_medium].filter(Boolean).join(" / ");
  if (t.fbclid) return "facebook / ads";
  if (t.gclid) return "google / ads";
  if (t.ttclid) return "tiktok / ads";
  if (t.referrer) {
    try {
      return `${new URL(t.referrer).hostname.replace(/^www\./, "")} (giới thiệu)`;
    } catch {
      return "Giới thiệu";
    }
  }
  return "Trực tiếp";
}

export function getAttribution() {
  const first = read(KEY_FIRST);
  const last = read(KEY_LAST) || first;
  return {
    source: describeSource(last),
    first_source: describeSource(first),
    utm_source: last?.utm_source || "",
    utm_medium: last?.utm_medium || "",
    utm_campaign: last?.utm_campaign || "",
    utm_content: last?.utm_content || "",
    utm_term: last?.utm_term || "",
    fbclid: last?.fbclid || "",
    gclid: last?.gclid || "",
    ttclid: last?.ttclid || "",
    referrer: last?.referrer || "",
    landing_page: last?.landing_page || "",
    fbp: getCookie("_fbp"),
    fbc: getCookie("_fbc"),
    ref: readRef(),
  };
}
