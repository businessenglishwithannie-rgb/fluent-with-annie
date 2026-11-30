import { site } from "@/lib/site";

export class ApiError extends Error {
  code: string;
  data?: unknown;
  constructor(code: string, message: string, data?: unknown) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

export const apiConfigured = () => Boolean(site.apiUrl);

/**
 * Gọi Google Apps Script web app. Dùng Content-Type text/plain để trình duyệt
 * không gửi preflight CORS (Apps Script không trả lời OPTIONS).
 */
export async function callApi<T = Record<string, unknown>>(action: string, payload: Record<string, unknown> = {}, timeoutMs = 25000): Promise<T> {
  if (!site.apiUrl) throw new ApiError("not_configured", "Hệ thống đăng ký chưa được kết nối (thiếu apiUrl trong config/site.json).");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(site.apiUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload }),
      signal: controller.signal,
    });
    const json = (await res.json()) as { ok: boolean; error?: string; message?: string } & T;
    if (!json.ok) throw new ApiError(json.error || "error", json.message || "Có lỗi xảy ra.", json);
    return json;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === "AbortError") throw new ApiError("timeout", "Máy chủ phản hồi quá lâu. Bạn thử gửi lại sau vài giây.");
    throw new ApiError("network", "Không kết nối được máy chủ. Kiểm tra mạng rồi gửi lại.");
  } finally {
    clearTimeout(timer);
  }
}

export async function getPublicConfig(): Promise<{ zaloPhone?: string; messengerUrl?: string }> {
  if (!site.apiUrl) return {};
  try {
    const res = await fetch(`${site.apiUrl}?action=config`, { redirect: "follow" });
    const json = await res.json();
    return json.ok ? json.config || {} : {};
  } catch {
    return {};
  }
}

/** Chuẩn hóa số điện thoại Việt Nam về dạng 0xxxxxxxxx. Trả về "" nếu không hợp lệ. */
export function normalizePhone(input: string): string {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+84")) d = "0" + d.slice(3);
  else if (d.startsWith("84") && d.length >= 11) d = "0" + d.slice(2);
  d = d.replace(/\D/g, "");
  return /^0\d{9,10}$/.test(d) ? d : "";
}
