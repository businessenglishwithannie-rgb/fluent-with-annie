"use client";

import { useEffect, useState } from "react";
import Logo from "@/components/Logo";

const links = [
  { href: "#top", label: "Trang chủ" },
  { href: "#ve-annie", label: "Về Annie" },
  { href: "#khoa-hoc", label: "Khóa học" },
  { href: "#lo-trinh", label: "Lộ trình" },
  { href: "#hoc-phi", label: "Học phí" },
  { href: "#faq", label: "FAQ" },
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-300 ${
        scrolled || open ? "bg-cream/95 shadow-[0_1px_0_#efd9d6] backdrop-blur" : "bg-transparent"
      }`}
    >
      <nav className="wrap flex h-[4.5rem] items-center justify-between gap-6" aria-label="Điều hướng chính">
        <a href="#top" aria-label="Fluent with Annie, về đầu trang" onClick={() => setOpen(false)}>
          <Logo />
        </a>

        <ul className="hidden items-center gap-7 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="text-[0.9375rem] font-medium text-ink/80 transition-colors hover:text-wine">
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <a href="#dang-ky" className="btn btn-primary hidden min-h-11 px-5 text-[0.9375rem] sm:inline-flex">
            Đăng ký học thử
          </a>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full text-ink lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Đóng menu" : "Mở menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              {open ? (
                <path d="M5 5l12 12M17 5 5 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M3 7h16M3 15h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      <div
        id="mobile-menu"
        hidden={!open}
        className="h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-rose-line bg-cream lg:hidden"
      >
        <ul className="wrap flex flex-col py-4">
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={() => setOpen(false)}
                className="block border-b border-rose-line py-4 text-[1.375rem] font-semibold tracking-[-0.01em]"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="wrap pb-8">
          <a href="#dang-ky" onClick={() => setOpen(false)} className="btn btn-primary w-full">
            Đăng ký học thử miễn phí
          </a>
        </div>
      </div>
    </header>
  );
}
