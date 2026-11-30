"use client";

import { useEffect } from "react";
import { captureAttribution } from "@/lib/attribution";
import { track } from "@/lib/track";

/** Ghi nguồn khách, hiệu ứng xuất hiện khi cuộn và sự kiện ViewContent. */
export default function ClientEffects() {
  useEffect(() => {
    captureAttribution();

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              e.target.classList.add("is-in");
              io.unobserve(e.target);
            }
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      items.forEach((el) => io.observe(el));
    }

    // ViewContent: khi khách xem tới phần lộ trình hoặc học phí
    const watch = Array.from(document.querySelectorAll<HTMLElement>("[data-view-content]"));
    const vio = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const name = (e.target as HTMLElement).dataset.viewContent || "section";
            track("ViewContent", { content_name: name, content_category: "Business English Coaching" }, { onceKey: `vc-${name}` });
            vio.unobserve(e.target);
          }
        }
      },
      { threshold: 0.4 },
    );
    watch.forEach((el) => vio.observe(el));

    return () => vio.disconnect();
  }, []);

  return null;
}
