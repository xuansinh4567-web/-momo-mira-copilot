import type { Metadata } from 'next';
import { AdminConsole } from '@/components/admin/AdminConsole';

export const metadata: Metadata = {
  title: 'MoMo MIRA · Admin & Risk Ops',
  description: 'Cổng quản trị nội bộ hồ sơ tài khoản, tuổi tài khoản, số dư và rủi ro MIRA.',
};

export default function AdminPage() {
  return <AdminConsole />;
}
