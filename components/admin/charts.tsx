"use client";

export function KpiCard({ label, value, unit, icon, tint, children }: { label: string; value: string | number; unit?: string; icon: React.ReactNode; tint: string; children?: React.ReactNode }) {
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

export function MiniBars({ values, color = "bg-wine" }: { values: number[]; color?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-12 items-end justify-between" aria-hidden="true">
      {values.map((v, i) => (
        <span key={i} className={`w-1.5 rounded-full ${color}`} style={{ height: `${Math.max(12, (v / max) * 100)}%`, opacity: v ? 1 : 0.22 }} />
      ))}
    </div>
  );
}

export function Ring({ value }: { value: number }) {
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
export function smoothPath(pts: [number, number][]) {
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

