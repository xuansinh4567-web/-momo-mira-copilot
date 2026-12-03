"use client";

import { useEffect, useState } from "react";

/** Các section chính, theo thứ tự trên trang (id phải khớp với PitchPage). */
export const PITCH_SECTIONS = [
  { id: "mo-dau", label: "Mở đầu" },
  { id: "van-de", label: "Vấn đề" },
  { id: "vi-sao", label: "Vì sao hụt" },
  { id: "kiem-tra", label: "MIRA kiểm tra" },
  { id: "san-pham", label: "Sản phẩm" },
  { id: "co-che", label: "Cơ chế" },
  { id: "ai", label: "Luật · AI" },
  { id: "kiem-thu", label: "Kiểm thử" },
  { id: "lo-trinh", label: "Lộ trình" },
  { id: "dung-thu", label: "Dùng thử" },
] as const;

const NAV_OFFSET = 60; // chiều cao thanh trên cùng

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Phần tương tác của trang pitch:
 * - thanh điều hướng dọc ở lề phải, sáng lên theo section đang xem;
 * - bấm link "#..." thì cuộn mượt tới section;
 * - phần tử có data-reveal / data-stagger hiện dần khi cuộn tới.
 */
export function PitchMotion() {
  const [active, setActive] = useState<string>(PITCH_SECTIONS[0].id);
  const [progress, setProgress] = useState(0);

  // Cuộn mượt cho mọi link nội trang trong trang pitch.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a || !a.closest(".pp-root")) return;
      const id = a.getAttribute("href")!.slice(1);
      const target = id === "top" ? document.body : document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      const y = id === "top" ? 0 : target.getBoundingClientRect().top + window.scrollY - NAV_OFFSET + 1;
      window.scrollTo({ top: y, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      history.replaceState(null, "", id === "top" ? location.pathname : `#${id}`);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Section đang xem + thanh tiến độ.
  useEffect(() => {
    const els = PITCH_SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const onScroll = () => {
      const line = NAV_OFFSET + window.innerHeight * 0.35;
      let current = els[0]?.id ?? PITCH_SECTIONS[0].id;
      for (const el of els) {
        if (el.getBoundingClientRect().top <= line) current = el.id;
      }
      setActive(current);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    onScroll();
    // Mở trang kèm #section: trình duyệt nhảy tới sau khi trang tải, nên đo lại.
    const late = window.setTimeout(onScroll, 350);
    window.addEventListener("load", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("load", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Hiện dần khi cuộn tới.
  useEffect(() => {
    const root = document.querySelector(".pp-root");
    if (!root) return;
    // Không có hiệu ứng: hiện tất cả ngay.
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      root.classList.remove("pp-anim");
      return;
    }

    // Con của data-stagger hiện lần lượt.
    root.querySelectorAll<HTMLElement>("[data-stagger]").forEach((parent) => {
      Array.from(parent.children).forEach((child, i) => {
        const el = child as HTMLElement;
        el.setAttribute("data-reveal", el.getAttribute("data-reveal") || "");
        el.style.setProperty("--pp-i", String(Math.min(i, 8)));
      });
    });

    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("pp-in");
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    // Phần đang nằm trong màn hình lúc mở trang thì hiện luôn (vẫn có hiệu ứng vào).
    const vh = window.innerHeight;
    targets.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        window.setTimeout(() => el.classList.add("pp-in"), 40);
      } else {
        io.observe(el);
      }
    });

    // Dự phòng: nếu trình duyệt trì hoãn IntersectionObserver (tab nền, webview...),
    // khi cuộn vẫn hiện những phần đã vào màn hình để nội dung không bị kẹt ở trạng thái ẩn.
    let timer = 0;
    const sweep = () => {
      timer = 0;
      const limit = window.innerHeight * 0.95;
      for (const el of targets) {
        if (el.classList.contains("pp-in")) continue;
        const r = el.getBoundingClientRect();
        if (r.top < limit && r.bottom > 0) {
          el.classList.add("pp-in");
          io.unobserve(el);
        }
      }
    };
    const onScroll = () => {
      if (!timer) timer = window.setTimeout(sweep, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("load", onScroll);
    const late = window.setTimeout(sweep, 350);
    return () => {
      io.disconnect();
      window.clearTimeout(late);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("load", onScroll);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  return (
    <nav className="pp-rail" aria-label="Đi tới phần">
      <span className="pp-railTrack" aria-hidden>
        <span className="pp-railFill" style={{ transform: `scaleY(${progress})` }} />
      </span>
      <ol>
        {PITCH_SECTIONS.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>
              <span className="pp-railDot" aria-hidden />
              <span className="pp-railLabel">{s.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
