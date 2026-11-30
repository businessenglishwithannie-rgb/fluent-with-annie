import fs from "node:fs";
import path from "node:path";
import { asset } from "@/lib/site";

/** Trả về đường dẫn ảnh nếu file có trong public/images, ngược lại null (kiểm tra lúc build). */
export function findImage(name: string): string | null {
  for (const ext of ["webp", "jpg", "jpeg", "png"]) {
    const rel = `/images/${name}.${ext}`;
    if (fs.existsSync(path.join(process.cwd(), "public", rel))) return asset(rel);
  }
  return null;
}

type Props = {
  name: string;
  alt: string;
  className?: string;
  priority?: boolean;
  placeholderLabel: string;
  width: number;
  height: number;
};

/**
 * Ảnh thật của Annie. Khi chưa có file ảnh, hiện khung chờ ghi rõ tên file cần thêm
 * (không dùng ảnh AI hay ảnh người khác thay thế).
 */
export default function Portrait({ name, alt, className = "", priority, placeholderLabel, width, height }: Props) {
  const src = findImage(name);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={`${placeholderLabel} (chờ ảnh thật)`}
      className={`flex h-full w-full flex-col items-center justify-end gap-3 bg-[radial-gradient(120%_80%_at_50%_15%,#fce7f3_0%,#f5c9d6_55%,#e8a3b8_100%)] p-6 pb-10 text-center ${className}`}
    >
      <svg viewBox="0 0 120 150" className="w-[42%] max-w-[11rem] text-wine/25" aria-hidden="true">
        <circle cx="60" cy="48" r="30" fill="currentColor" />
        <path d="M8 150c4-38 25-58 52-58s48 20 52 58Z" fill="currentColor" />
      </svg>
      <span className="text-sm font-semibold text-wine-deep">{placeholderLabel}</span>
    </div>
  );
}
