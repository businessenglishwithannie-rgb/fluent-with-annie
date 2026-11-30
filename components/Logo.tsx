export default function Logo({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const ink = tone === "dark" ? "text-ink" : "text-cream";
  return (
    <span className={`inline-flex items-center gap-2.5 ${ink}`}>
      <svg width="30" height="34" viewBox="0 0 30 34" aria-hidden="true" className="shrink-0">
        <path d="M15 1C7.3 1 1 7.3 1 15v18h28V15C29 7.3 22.7 1 15 1Z" fill="#9F1239" />
        <path d="M9.4 26 15 10.5 20.6 26M11.4 20.6h7.2" fill="none" stroke="#FFF8F5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="leading-none">
        <span className="block text-[1.0625rem] font-extrabold tracking-[-0.02em]">Fluent with Annie</span>
        <span className={`mt-1 block text-[0.6875rem] font-medium tracking-[0.01em] ${tone === "dark" ? "text-ink-soft" : "text-cream/70"}`}>
          Business English Coaching
        </span>
      </span>
    </span>
  );
}
