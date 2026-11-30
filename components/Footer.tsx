"use client";

import Logo from "@/components/Logo";
import { asset, site } from "@/lib/site";
import { track } from "@/lib/track";
import { useContact } from "@/lib/useContact";

export default function Footer() {
  const c = useContact();
  const year = new Date().getFullYear();
  return (
    <footer className="wrap pb-28 md:pb-8">
      <div className="glass-night rounded-[2rem] px-6 pb-8 pt-12 text-cream md:rounded-[2.5rem] md:px-12">
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo tone="light" />
          <p className="mt-5 max-w-sm leading-relaxed text-cream/70">
            Business English Coaching 1-1 cho người đi làm tại Việt Nam, cùng Coach Annie.
          </p>
        </div>

        <div className="md:col-span-4">
          <h2 className="font-semibold">Liên hệ</h2>
          <ul className="mt-4 space-y-2.5 text-cream/80">
            <li>
              <a href={`mailto:${site.email}`} className="hover:text-cream" onClick={() => track("Contact", { method: "email" })}>
                {site.email}
              </a>
            </li>
            <li>
              <a href={site.facebookUrl} target="_blank" rel="noopener" className="hover:text-cream">
                Fanpage Fluent with Annie
              </a>
            </li>
            {c.messengerUrl && (
              <li>
                <a href={c.messengerUrl} target="_blank" rel="noopener" className="hover:text-cream" onClick={() => track("Contact", { method: "messenger" })}>
                  Nhắn Messenger
                </a>
              </li>
            )}
            {c.zaloLink && (
              <li>
                <a href={c.zaloLink} target="_blank" rel="noopener" className="hover:text-cream" onClick={() => track("Contact", { method: "zalo" })}>
                  Zalo: {c.zaloPhone}
                </a>
              </li>
            )}
          </ul>
        </div>

        <div className="md:col-span-3">
          <h2 className="font-semibold">Thông tin</h2>
          <ul className="mt-4 space-y-2.5 text-cream/80">
            <li>
              <a href="#hoc-phi" className="hover:text-cream">
                Học phí
              </a>
            </li>
            <li>
              <a href="#faq" className="hover:text-cream">
                Câu hỏi thường gặp
              </a>
            </li>
            <li>
              <a href={asset("/chinh-sach-bao-mat/")} className="hover:text-cream">
                Chính sách bảo mật thông tin
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="mt-12 border-t border-cream/10 pt-6 text-sm text-cream/50">© {year} Fluent with Annie.</div>
      </div>
    </footer>
  );
}
