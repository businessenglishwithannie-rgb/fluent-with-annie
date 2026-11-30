import config from "@/config/site.json";

export const site = config;

/** Base path when the site lives in a GitHub Pages sub-folder, e.g. /fluent-with-annie */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Prefix a file in /public with the base path so it works on GitHub Pages. */
export const asset = (path: string) => `${basePath}${path.startsWith("/") ? path : `/${path}`}`;

export const zaloUrl = (phone: string) => (phone ? `https://zalo.me/${phone.replace(/\D/g, "")}` : "");

export const formatVnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

export const PRICE_PER_HOUR = 300000;
export const SESSIONS = 24;
