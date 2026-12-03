"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { shouldSkipPitchIntro } from "@/lib/pitch-transition-state";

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
  { id: "doi-ngu", label: "Đội ngũ" },
] as const;

const NAV_OFFSET = 60; // chiều cao thanh trên cùng

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

/**
 * Phần tương tác của trang pitch:
 * - rèm mở đầu lướt màn hình lên;
 * - canvas sao lấp lánh (blink blink) + bung sao theo chuột trên hero/CTA;
 * - dải chữ chạy (marquee) đảo chiều & nghiêng theo tốc độ cuộn;
 * - hiệu ứng đếm số báo cáo khi cuộn tới;
 * - thanh điều hướng dọc, tiến độ cuộn, đèn rọi, nghiêng 3D & nút nam châm.
 */
export function PitchMotion() {
  const router = useRouter();
  const [active, setActive] = useState<string>(PITCH_SECTIONS[0].id);
  const [progress, setProgress] = useState(0);
  const [railProgress, setRailProgress] = useState(0);
  const [introState, setIntroState] = useState<"in" | "out" | "gone">(() =>
    prefersReducedMotion() || shouldSkipPitchIntro() ? "gone" : "in",
  );
  const [curtainReady, setCurtainReady] = useState(() => prefersReducedMotion() || shouldSkipPitchIntro());

  // Phím tắt ẩn F1 để mở cổng Admin Risk Ops (/admin) và tự động đăng nhập.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        router.push("/admin?f1=1");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  // Rèm mở đầu lướt lên mỗi lần tải trang; bỏ qua nếu vừa chuyển cảnh mượt từ /app quay về.
  useEffect(() => {
    if (curtainReady) return;
    const outTimer = window.setTimeout(() => setIntroState("out"), 820);
    const readyTimer = window.setTimeout(() => setCurtainReady(true), 1520);
    const goneTimer = window.setTimeout(() => setIntroState("gone"), 1780);
    return () => {
      window.clearTimeout(outTimer);
      window.clearTimeout(readyTimer);
      window.clearTimeout(goneTimer);
    };
  }, [curtainReady]);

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

  // Section đang xem + thanh tiến độ + vạch rail bám đúng chấm section.
  useEffect(() => {
    const els = PITCH_SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const onScroll = () => {
      const line = NAV_OFFSET + window.innerHeight * 0.35;
      let activeIdx = 0;
      for (let i = 0; i < els.length; i++) {
        if (els[i].getBoundingClientRect().top <= line) activeIdx = i;
      }
      setActive(els[activeIdx]?.id ?? PITCH_SECTIONS[0].id);

      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pageProgress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      setProgress(pageProgress);

      if (els.length > 1) {
        const curEl = els[activeIdx];
        const nextEl = els[activeIdx + 1];
        let within = 0;
        if (nextEl) {
          const span = Math.max(1, nextEl.getBoundingClientRect().top - curEl.getBoundingClientRect().top);
          within = clamp((line - curEl.getBoundingClientRect().top) / span, 0, 1);
        } else {
          within = pageProgress > 0.96 ? 1 : 0;
        }
        setRailProgress(clamp((activeIdx + within) / (els.length - 1), 0, 1));
      } else {
        setRailProgress(pageProgress);
      }
    };
    onScroll();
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

  // Hiện dần khi cuộn tới (chờ rèm mở đầu kéo xong mới chạy animation).
  useEffect(() => {
    const root = document.querySelector(".pp-root");
    if (!root) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      root.classList.remove("pp-anim");
      return;
    }
    if (!curtainReady) return;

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
    const vh = window.innerHeight;
    targets.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        window.setTimeout(() => el.classList.add("pp-in"), 40);
      } else {
        io.observe(el);
      }
    });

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
  }, [curtainReady]);

  // Hiệu ứng đếm số báo cáo khi cuộn tới ([data-count]), chờ rèm kéo xong.
  useEffect(() => {
    if (!curtainReady || prefersReducedMotion() || !("IntersectionObserver" in window)) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
    if (!nodes.length) return;

    const animateCount = (el: HTMLElement) => {
      if (el.dataset.counted === "1") return;
      el.dataset.counted = "1";
      const target = Number(el.dataset.count || "0");
      const decimals = Number(el.dataset.decimals || "0");
      const suffix = el.dataset.suffix || "";
      const duration = 1150;
      const start = performance.now();

      const formatVal = (val: number) => {
        if (decimals > 0) {
          return val.toFixed(decimals).replace(".", ",") + suffix;
        }
        return Math.round(val).toLocaleString("vi-VN") + suffix;
      };

      const step = (now: number) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = formatVal(target * eased);
        if (p < 1) {
          requestAnimationFrame(step);
        } else {
          el.textContent = formatVal(target);
        }
      };
      requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            animateCount(entry.target as HTMLElement);
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.25 },
    );

    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [curtainReady]);

  // Dải chữ chạy (marquee) đảo chiều & nghiêng theo tốc độ cuộn.
  useEffect(() => {
    const band = document.querySelector<HTMLElement>(".pp-marquee");
    const track = band?.querySelector<HTMLElement>(".pp-marqueeTrack");
    if (!band || !track || prefersReducedMotion()) return;

    let x = 0;
    let dir = -1;
    let boost = 0;
    let w = 0;
    let activeBand = true;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let rafId = 0;

    const io =
      "IntersectionObserver" in window
        ? new IntersectionObserver((es) => {
            activeBand = es[0]?.isIntersecting ?? true;
          })
        : null;
    io?.observe(band);

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (dy !== 0) {
        dir = dy > 0 ? -1 : 1;
        boost = clamp(boost + Math.abs(dy) * 7, 0, 1200);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
      lastT = now;
      if (activeBand && !document.hidden) {
        if (!w && track.firstElementChild) {
          w = track.firstElementChild.getBoundingClientRect().width;
        }
        boost *= Math.exp(-dt * 3.2);
        x += dir * (64 + boost) * dt;
        if (w > 0) {
          if (x <= -w) x += w;
          if (x > 0) x -= w;
        }
        const skew = clamp(dir * boost * -0.01, -8, 8);
        track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    rafId = requestAnimationFrame(loop);
    return () => {
      io?.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // Canvas sao lấp lánh (blink blink) + sao bung khi di chuột & click trên các vùng tối MoMo.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const hosts = Array.from(document.querySelectorAll<HTMLElement>("[data-star-canvas]"));
    if (!hosts.length) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const cleanups = hosts.map((host) => {
      const canvas = document.createElement("canvas");
      canvas.className = "pp-starCanvas";
      canvas.setAttribute("aria-hidden", "true");
      host.insertBefore(canvas, host.firstChild);
      const ctx = canvas.getContext("2d");
      if (!ctx) return () => canvas.remove();

      let W = 0;
      let H = 0;
      let dpr = 1;
      let visible = true;
      let running = false;
      let rafId = 0;
      let last = performance.now();
      let pointer: { x: number; y: number } | null = null;
      let trail: { x: number; y: number } | null = null;

      interface Spark {
        x: number;
        y: number;
        vx: number;
        vy: number;
        s: number;
        sp: number;
        ph: number;
        life: number;
        max: number;
      }
      interface PopStar {
        x: number;
        y: number;
        vx: number;
        vy: number;
        s: number;
        life: number;
        max: number;
        c: string;
      }

      const sparks: Spark[] = [];
      const pops: PopStar[] = [];

      const newSpark = (fresh: boolean): Spark => ({
        x: Math.random() * (W || 1200),
        y: fresh ? Math.random() * (H || 700) : (H || 700) + 12,
        vx: (Math.random() - 0.5) * 14,
        vy: -(8 + Math.random() * 20),
        s: 2 + Math.random() * 4.5,
        sp: 2 + Math.random() * 4,
        ph: Math.random() * Math.PI * 2,
        life: fresh ? Math.random() * 5 : 0,
        max: 4 + Math.random() * 6,
      });

      const drawStar = (x: number, y: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      };

      const pop = (x: number, y: number, n: number, power: number) => {
        const cols = ["255,255,255", "255,142,192", "250,116,169", "255,214,232"];
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = power * (0.25 + Math.random());
          pops.push({
            x,
            y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v - power * 0.2,
            s: 3.5 + Math.random() * 8.5,
            life: 0,
            max: 0.55 + Math.random() * 0.8,
            c: cols[i % cols.length],
          });
        }
        if (pops.length > 220) pops.splice(0, pops.length - 220);
      };

      const resize = () => {
        const rect = host.getBoundingClientRect();
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = Math.max(1, Math.round(rect.width));
        H = Math.max(1, Math.round(rect.height));
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!sparks.length) {
          const count = clamp(Math.round((W * H) / 28000), 22, 54);
          for (let i = 0; i < count; i++) sparks.push(newSpark(true));
        }
      };

      const frame = (now: number) => {
        if (!visible || document.hidden) {
          running = false;
          rafId = 0;
          return;
        }
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        const t = now * 0.001;
        ctx.clearRect(0, 0, W, H);

        // Lưới điểm LED phản ứng theo chuột
        const step = 48;
        const cols = Math.ceil(W / step);
        const rows = Math.ceil(H / step);
        for (let r = 0; r <= rows; r++) {
          const y = r * step;
          for (let c = 0; c <= cols; c++) {
            const x = c * step;
            let a = 0.05;
            let size = 1.4;
            if (pointer) {
              const d = Math.hypot(x - pointer.x, y - pointer.y);
              if (d < 220) {
                const k = 1 - d / 220;
                a += k * k * 0.42;
                size += k * 2.1;
              }
            }
            ctx.fillStyle = `rgba(255,150,200,${Math.min(1, a).toFixed(3)})`;
            ctx.fillRect(x - size / 2, y - size / 2, size, size);
          }
        }

        // Sao trôi lấp lánh
        for (let i = 0; i < sparks.length; i++) {
          const p = sparks[i];
          p.life += dt;
          p.x += (p.vx + Math.sin(t * 0.9 + p.ph) * 9) * dt;
          p.y += p.vy * dt;
          if (p.life > p.max || p.y < -20) {
            sparks[i] = newSpark(false);
            continue;
          }
          const tw = 0.5 + 0.5 * Math.sin(t * p.sp + p.ph);
          const fade = Math.min(1, p.life / 1.1) * Math.min(1, (p.max - p.life) / 1.6);
          ctx.fillStyle = `rgba(255,236,245,${((0.35 + tw * 0.6) * fade).toFixed(3)})`;
          drawStar(p.x, p.y, p.s * (0.75 + tw * 0.35));
        }

        // Sao bung khi di chuột / click
        for (let j = pops.length - 1; j >= 0; j--) {
          const q = pops[j];
          q.life += dt;
          if (q.life > q.max) {
            pops.splice(j, 1);
            continue;
          }
          q.vy += 56 * dt;
          q.vx *= 1 - dt * 1.4;
          q.vy *= 1 - dt * 1.4;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          const left = 1 - q.life / q.max;
          ctx.fillStyle = `rgba(${q.c},${(left * 0.95).toFixed(3)})`;
          drawStar(q.x, q.y, q.s * (0.35 + left * 0.75));
        }

        rafId = requestAnimationFrame(frame);
      };

      const kick = () => {
        if (running || !visible || document.hidden) return;
        running = true;
        last = performance.now();
        rafId = requestAnimationFrame(frame);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!fine || (e.pointerType && e.pointerType !== "mouse")) return;
        const r = host.getBoundingClientRect();
        pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
        if (!trail || Math.abs(pointer.x - trail.x) + Math.abs(pointer.y - trail.y) > 22) {
          trail = { x: pointer.x, y: pointer.y };
          pop(pointer.x, pointer.y, 2, 52);
        }
      };
      const onPointerLeave = () => {
        pointer = null;
        trail = null;
      };
      const onPointerDown = (e: PointerEvent) => {
        if ((e.target as Element | null)?.closest?.("a, button")) return;
        const r = host.getBoundingClientRect();
        pop(e.clientX - r.left, e.clientY - r.top, 14, 240);
      };

      const io =
        "IntersectionObserver" in window
          ? new IntersectionObserver((es) => {
              visible = es[0]?.isIntersecting ?? true;
              kick();
            })
          : null;
      io?.observe(host);

      let rt = 0;
      const onResize = () => {
        window.clearTimeout(rt);
        rt = window.setTimeout(resize, 180);
      };

      host.addEventListener("pointermove", onPointerMove, { passive: true });
      host.addEventListener("pointerleave", onPointerLeave);
      host.addEventListener("pointerdown", onPointerDown);
      document.addEventListener("visibilitychange", kick);
      window.addEventListener("resize", onResize);

      resize();
      kick();

      return () => {
        io?.disconnect();
        if (rafId) cancelAnimationFrame(rafId);
        window.clearTimeout(rt);
        host.removeEventListener("pointermove", onPointerMove);
        host.removeEventListener("pointerleave", onPointerLeave);
        host.removeEventListener("pointerdown", onPointerDown);
        document.removeEventListener("visibilitychange", kick);
        window.removeEventListener("resize", onResize);
        canvas.remove();
      };
    });

    return () => cleanups.forEach((fn) => fn());
  }, []);

  // Hiệu ứng di chuột: vòng sáng con trỏ, đèn rọi card, nghiêng 3D, nút nam châm.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;

    const glow = document.querySelector<HTMLElement>(".pp-cursorGlow");
    let tiltEl: HTMLElement | null = null;
    let magEl: HTMLElement | null = null;

    const cur = { x: -999, y: -999, tx: -999, ty: -999, live: false, init: false };
    let rafId = 0;
    let lastT = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
      lastT = now;
      if (glow && cur.live) {
        const k = 1 - Math.exp(-dt * 14);
        cur.x += (cur.tx - cur.x) * k;
        cur.y += (cur.ty - cur.y) * k;
        glow.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
        if (Math.abs(cur.tx - cur.x) + Math.abs(cur.ty - cur.y) > 0.3) {
          rafId = requestAnimationFrame(tick);
        } else {
          cur.live = false;
          rafId = 0;
        }
      } else {
        rafId = 0;
      }
    };

    const resetTilt = () => {
      if (!tiltEl) return;
      tiltEl.classList.remove("is-tilting");
      tiltEl.style.setProperty("--rx", "0deg");
      tiltEl.style.setProperty("--ry", "0deg");
      tiltEl = null;
    };

    const resetMag = () => {
      if (!magEl) return;
      magEl.style.translate = "";
      magEl = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== "mouse") return;

      if (glow) {
        if (!cur.init) {
          cur.x = e.clientX;
          cur.y = e.clientY;
          cur.init = true;
          glow.classList.add("is-visible");
        }
        cur.tx = e.clientX;
        cur.ty = e.clientY;
        if (!cur.live) {
          cur.live = true;
          lastT = performance.now();
          if (!rafId) rafId = requestAnimationFrame(tick);
        }
      }

      const target = e.target instanceof Element ? e.target : null;

      const spot = target?.closest<HTMLElement>("[data-spot]") ?? null;
      if (spot) {
        const sr = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${(e.clientX - sr.left).toFixed(0)}px`);
        spot.style.setProperty("--my", `${(e.clientY - sr.top).toFixed(0)}px`);
      }

      const tilt = target?.closest<HTMLElement>("[data-tilt]") ?? null;
      if (tilt !== tiltEl) resetTilt();
      if (tilt) {
        const tr = tilt.getBoundingClientRect();
        tiltEl = tilt;
        tilt.classList.add("is-tilting");
        tilt.style.setProperty("--ry", `${(((e.clientX - tr.left) / tr.width - 0.5) * 12).toFixed(2)}deg`);
        tilt.style.setProperty("--rx", `${(((e.clientY - tr.top) / tr.height - 0.5) * -10).toFixed(2)}deg`);
      }

      const mag = target?.closest<HTMLElement>("[data-magnet]") ?? null;
      if (mag !== magEl) resetMag();
      if (mag) {
        const mr = mag.getBoundingClientRect();
        magEl = mag;
        const dx = (e.clientX - mr.left - mr.width / 2) * 0.24;
        const dy = (e.clientY - mr.top - mr.height / 2) * 0.34;
        mag.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
      }
    };

    const onPointerLeave = () => {
      resetTilt();
      resetMag();
      if (glow) glow.classList.remove("is-visible");
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
      resetTilt();
      resetMag();
    };
  }, []);

  return (
    <>
      {introState !== "gone" && (
        <div
          className={`pp-intro ${introState === "out" ? "is-out" : ""}`}
          aria-hidden="true"
        >
          <span className="pp-introMark" />
          <span className="pp-introBar" />
        </div>
      )}
      <div
        className="pp-scrollProgress"
        aria-hidden
        style={{ transform: `scaleX(${progress.toFixed(4)})` }}
      />
      <div className="pp-cursorGlow" aria-hidden />
      <nav className="pp-rail" aria-label="Đi tới phần">
        <span className="pp-railTrack" aria-hidden>
          <span className="pp-railFill" style={{ transform: `scaleY(${railProgress.toFixed(4)})` }} />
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
    </>
  );
}
