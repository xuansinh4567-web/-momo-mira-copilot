import Link from "next/link";

/** Nút nhỏ ngoài khung điện thoại để quay về trang giới thiệu (pitch). */
export function BackToPitch() {
  return (
    <Link
      href="/"
      className="fixed left-3 top-3 z-[9999] inline-flex items-center gap-1.5 rounded-full bg-[#151515]/85 px-3.5 py-2 text-[13px] font-semibold text-white shadow-lg backdrop-blur transition hover:bg-[#A50064] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A50064] max-sm:left-2 max-sm:top-auto max-sm:bottom-24 max-sm:px-3 max-sm:py-1.5 max-sm:text-[12px] max-sm:opacity-80"
    >
      <span aria-hidden>←</span>
      <span>Xem giới thiệu</span>
    </Link>
  );
}
