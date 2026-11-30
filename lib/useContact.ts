"use client";

import { useEffect, useState } from "react";
import { getPublicConfig } from "@/lib/api";
import { site, zaloUrl } from "@/lib/site";

let cache: Promise<{ zaloPhone?: string; messengerUrl?: string }> | null = null;

/** Link Messenger/Zalo: lấy từ trang quản trị nếu Annie đã cập nhật, nếu không dùng config/site.json. */
export function useContact() {
  const [state, setState] = useState({ messengerUrl: site.messengerUrl, zaloPhone: site.zaloPhone });
  useEffect(() => {
    cache = cache || getPublicConfig();
    let alive = true;
    cache.then((c) => {
      if (!alive) return;
      setState((s) => ({
        messengerUrl: c.messengerUrl || s.messengerUrl,
        zaloPhone: c.zaloPhone || s.zaloPhone,
      }));
    });
    return () => {
      alive = false;
    };
  }, []);
  return { ...state, zaloLink: zaloUrl(state.zaloPhone) };
}
