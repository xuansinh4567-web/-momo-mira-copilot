import type { Metadata } from "next";
import { PitchPage } from "@/components/pitch/PitchPage";

export const metadata: Metadata = {
  title: "MoMo MIRA · Team VeryHuman",
  description:
    "MIRA kiểm tra tài khoản người nhận và đặt bằng chứng lừa đảo trước mặt người dùng, ngay trước nút Xác nhận chuyển tiền.",
};

export default function HomePage() {
  return <PitchPage />;
}
