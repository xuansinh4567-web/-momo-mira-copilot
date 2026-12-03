import type { Metadata } from "next";
import { MoMoSimulatorApp } from "@/components/wallet/MoMoSimulatorApp";
import { BackToPitch } from "@/components/pitch/BackToPitch";

export const metadata: Metadata = {
  title: "MoMo MIRA · Dùng thử",
  description:
    "Ví MoMo giả lập có MIRA: kiểm tra tài khoản người nhận và cảnh báo lừa đảo ngay trên màn hình chuyển tiền.",
};

export default function ProductPage() {
  return (
    <>
      <BackToPitch />
      <MoMoSimulatorApp />
    </>
  );
}
