"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";
import { useContact } from "@/lib/useContact";

/** Nút Messenger, Zalo nổi + thanh "Đăng ký học thử" cố định ở cuối màn hình điện thoại. */
export default function FloatingContact() {
  const c = useContact();
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    const form = document.getElementById("dang-ky");
    let formVisible = false;
    const io = form
      ? new IntersectionObserver(([e]) => {
          formVisible = e.isIntersecting;
          update();
        })
      : null;
    if (form && io) io.observe(form);
    function update() {
      setShowBar(window.scrollY > window.innerHeight * 0.7 && !formVisible);
    }
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", update);
      io?.disconnect();
    };
  }, []);

  return (
    <>
      <div
        className={`fixed right-4 z-40 flex flex-col gap-3 transition-[bottom] duration-300 md:right-6 md:bottom-6 ${
          showBar ? "bottom-[5.75rem]" : "bottom-5"
        }`}
      >
        {c.zaloLink && (
          <a
            href={c.zaloLink}
            target="_blank"
            rel="noopener"
            aria-label="Nhắn Zalo cho Annie"
            onClick={() => track("Contact", { method: "zalo" })}
            className="grid h-14 w-14 place-items-center rounded-full bg-[#0068FF] text-[0.8125rem] font-extrabold text-white shadow-[0_12px_28px_-10px_rgb(0_0_0/0.45)] transition-transform hover:scale-105"
          >
            Zalo
          </a>
        )}
        {c.messengerUrl && (
          <a
            href={c.messengerUrl}
            target="_blank"
            rel="noopener"
            aria-label="Nhắn Messenger cho Annie"
            onClick={() => track("Contact", { method: "messenger" })}
            className="grid h-14 w-14 place-items-center rounded-full bg-white shadow-[0_12px_28px_-10px_rgb(0_0_0/0.45)] transition-transform hover:scale-105"
          >
            <svg width="30" height="30" viewBox="0 0 36 36" aria-hidden="true">
              <defs>
                <linearGradient id="msg-g" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0" stopColor="#0099FF" />
                  <stop offset=".6" stopColor="#A033FF" />
                  <stop offset=".9" stopColor="#FF5280" />
                  <stop offset="1" stopColor="#FF7061" />
                </linearGradient>
              </defs>
              <path
                fill="url(#msg-g)"
                d="M18 2C9.2 2 2 8.7 2 17c0 4.6 2.2 8.7 5.6 11.4V34l5.4-3c1.6.4 3.2.7 5 .7 8.8 0 16-6.7 16-15S26.8 2 18 2Z"
              />
              <path fill="#fff" d="m8.4 21.6 4.8-7.6a2.4 2.4 0 0 1 3.5-.6l3.8 2.8a1 1 0 0 0 1.2 0l5.1-3.9c.7-.5 1.6.3 1.1 1l-4.8 7.6a2.4 2.4 0 0 1-3.5.6l-3.8-2.8a1 1 0 0 0-1.2 0l-5.1 3.9c-.7.5-1.6-.3-1.1-1Z" />
            </svg>
          </a>
        )}
      </div>

      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-rose-line bg-cream/95 p-3 backdrop-blur transition-transform duration-300 md:hidden ${
          showBar ? "translate-y-0" : "translate-y-full"
        }`}
        aria-hidden={!showBar}
      >
        <a href="#dang-ky" tabIndex={showBar ? 0 : -1} className="btn btn-primary w-full">
          Đăng ký học thử miễn phí
        </a>
      </div>
    </>
  );
}
