import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";

/** Các nút điều hướng gọn ngoài khung điện thoại (/app): quay về giới thiệu và mở cổng Quản trị Admin. */
export function BackToPitch() {
  return (
    <>
      <Link
        href="/"
        className="fixed left-3 top-3 z-[9000] inline-flex items-center gap-1.5 rounded-full bg-[#151515]/85 px-3.5 py-2 text-[13px] font-semibold text-white shadow-lg backdrop-blur transition hover:bg-[#A50064] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A50064] max-sm:left-2 max-sm:top-auto max-sm:bottom-24 max-sm:px-3 max-sm:py-1.5 max-sm:text-[12px] max-sm:opacity-80"
      >
        <span aria-hidden>←</span>
        <span>Xem giới thiệu</span>
      </Link>

      <a
        href="/admin?f1=1"
        target="_blank"
        rel="noopener noreferrer"
        title="Mở trang Quản trị Rủi ro (/admin) ở tab mới — tự động đăng nhập"
        className="fixed right-3 top-3 z-[9000] inline-flex items-center gap-1.5 rounded-full border border-pink-300/35 bg-[#151515]/85 px-3.5 py-2 text-[13px] font-semibold text-white shadow-lg backdrop-blur transition hover:border-pink-300/70 hover:bg-[#A50064] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A50064] max-sm:right-2 max-sm:top-auto max-sm:bottom-24 max-sm:px-3 max-sm:py-1.5 max-sm:text-[12px] max-sm:opacity-85"
      >
        <ShieldCheck className="size-4 text-pink-300" aria-hidden="true" />
        <span>Quản trị Admin</span>
        <ExternalLink className="size-3.5 opacity-80" aria-hidden="true" />
      </a>
    </>
  );
}
