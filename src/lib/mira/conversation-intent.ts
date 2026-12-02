import { normalizeNoAccent } from '@/lib/risk-engine';

export type ConversationIntent = 'faq' | 'contact' | 'transfer' | 'ambiguous' | 'wallet' | 'unsupported' | 'general';

// Classify the question before extracting transaction fields; a transfer keyword is not consent.
export function classifyConversationIntent(message: string): ConversationIntent {
  const q = normalizeNoAccent(message).trim();
  if (/\b(lich su|chi tieu|da chuyen|da thanh toan|giao dich truoc|giao dich gan|so du|balance|history|spending)\b/.test(q)) return 'wallet';
  if (/\b(fibonacci|thuat toan|lap trinh|hoc phi|ojt|toan hoc|khoa hoc|dinh nghia)\b/.test(q)) return 'general';
  if (/\b(khuyen mai|uu dai|phi|mat bao lau|bao lau|han muc|chinh sach|cach|huong dan|lam sao|nhu the nao|co duoc|duoc khong|co the|how |how long|fee|promotion|limit)\b/.test(q)) return 'faq';
  if (/\b(danh ba|danh sach|tim lien he|so dien thoai cua|nguoi nhan|contacts)\b/.test(q) && !/^(?:chuyen|gui tien|transfer|send)\s/.test(q)) return 'contact';
  if (/\b(khong chuyen|dung chuyen|huy chuyen|do not transfer|cancel transfer)\b/.test(q)) return 'ambiguous';
  if (/^(?:(?:mira|ban|oi|hay|vui long|giup minh|giup toi)\s+)*(?:(?:toi|minh)\s+(?:muon|can)\s+)?(?:chuyen(?: tien| khoan)?|gui tien|transfer|send)(?:\s|$)/.test(q)) return 'transfer';
  if (/\b(xoa tai khoan ho|dang nhap ho|truy cap tai khoan nguoi khac)\b/.test(q)) return 'unsupported';
  if (/^\+?\d[\d\s-]{5,}$/.test(q) || /^(?:chuyen tien|chuyen khoan)$/.test(q)) return 'ambiguous';
  if (/^\p{Lu}\p{L}*(?:\s+\p{Lu}\p{L}*){0,3}$/u.test(message.trim()) && !/\b(fibonacci|chao|hello|hi|alo|mira|cam on|thanks|ok|oke)\b/.test(q) && !/\b(la gi|what|why|giai thich|dinh nghia)\b/.test(q)) return 'ambiguous';
  return 'general';
}

export function buildFaqReply(message: string, english = false): string {
  const q = normalizeNoAccent(message);
  if (/giao dich|thanh toan/.test(q) && /ty|trieu|luu y|chu y/.test(q)) {
    return english
      ? 'Check your account limits, required biometric verification and the verified recipient name before a large payment. I do not have a verified current limit for your account.'
      : 'Với giao dịch lớn, bạn cần kiểm tra hạn mức tài khoản, yêu cầu xác thực sinh trắc học và tên chủ tài khoản nhận trước khi thanh toán. Mình chưa có hạn mức hiện hành được xác thực cho tài khoản của bạn.';
  }
  if (/them.*danh ba|add.*contact/.test(q)) {
    return english
      ? 'In this simulator, recipients are saved in recent contacts after a successful transfer. There is no separate manual contact editor.'
      : 'Trong bản ví giả lập này, người nhận được lưu vào danh bạ gần đây sau giao dịch thành công. Hiện chưa có chức năng thêm liên hệ thủ công riêng.';
  }
  if (/khuyen mai|uu dai|promotion|offer|voucher/.test(q)) {
    return english
      ? "I can't verify today's transfer promotions. Check Offers in your MoMo wallet for eligible vouchers and terms. What else can I help you with?"
      : 'Mình chưa có dữ liệu xác thực về khuyến mãi chuyển tiền hôm nay. Bạn xem mục Ưu đãi trong ví để kiểm tra voucher và điều kiện áp dụng nhé. Bạn cần mình hỗ trợ thêm gì không?';
  }
  if (/bao lau|how long|thoi gian/.test(q)) {
    return english
      ? "Transfer time depends on the channel, receiving bank and transaction status. I don't have a verified processing time for your transfer. Which channel or bank are you asking about?"
      : 'Thời gian nhận tiền phụ thuộc kênh chuyển, ngân hàng nhận và trạng thái giao dịch. Mình chưa có thời gian xử lý được xác thực cho trường hợp của bạn. Bạn đang hỏi chuyển qua MoMo hay ngân hàng nào ạ?';
  }
  if (/phi|fee/.test(q)) {
    return english
      ? 'Fees depend on the service and applicable terms. Check the fee shown before confirming; I do not have a verified current fee schedule. Which service are you asking about?'
      : 'Phí phụ thuộc dịch vụ và điều kiện áp dụng. Bạn kiểm tra mức phí hiển thị trước khi xác nhận nhé; mình chưa có biểu phí hiện hành được xác thực. Bạn đang hỏi phí dịch vụ nào ạ?';
  }
  if (/han muc|limit/.test(q)) {
    return english
      ? 'Limits depend on your verification status and service. Check your account limits in MoMo. Which service limit do you need?'
      : 'Hạn mức phụ thuộc trạng thái xác thực và dịch vụ bạn dùng. Bạn kiểm tra hạn mức tài khoản trong MoMo nhé. Bạn muốn hỏi hạn mức dịch vụ nào ạ?';
  }
  return english
    ? 'Which service or step do you need help with? I can explain it before you decide whether to proceed.'
    : 'Bạn cần hướng dẫn dịch vụ hoặc bước thao tác nào cụ thể ạ? Mình sẽ giải thích trước để bạn quyết định có thực hiện hay không.';
}
