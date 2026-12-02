'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { AppLang, PhoneContact, WalletState } from '@/types/wallet';
import { getContactInitials, normalizePhoneNumber } from '@/lib/contacts';
import { cn } from '@/lib/utils';
import { IosHomeIndicator } from './IosHomeIndicator';

interface PhoneContactsAppProps {
  lang: AppLang;
  wallet: WalletState;
  onUpdateWallet: (updater: (prev: WalletState) => WalletState) => void;
  onGoHome: () => void;
  onTransferViaMoMo: (contact: PhoneContact) => void;
}

const AVATAR_COLORS = [
  'bg-rose-500',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-indigo-500',
  'bg-pink-500',
];

function getLetterGroup(name: string): string {
  const first = name
    .trim()
    .charAt(0)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

/**
 * Ứng dụng Danh Bạ (iOS Contacts) tách rời hoàn toàn khỏi app MoMo.
 * Người dùng thêm/sửa/xóa SĐT và quản lý quyền chia sẻ danh bạ cho MoMo tại đây.
 */
export function PhoneContactsApp({
  lang,
  wallet,
  onUpdateWallet,
  onGoHome,
  onTransferViaMoMo,
}: PhoneContactsAppProps) {
  const isEn = lang === 'en';
  const contacts = useMemo(() => wallet.phone_contacts ?? [], [wallet.phone_contacts]);
  const permissionGranted = wallet.contacts_permission_status === 'granted';

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<null | { type: 'create' } | { type: 'edit'; contact: PhoneContact }>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formError, setFormError] = useState('');

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === selectedId) ?? null,
    [contacts, selectedId]
  );

  const groupedContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = normalizePhoneNumber(query);
    const filtered = contacts.filter((c) => {
      if (!q) return true;
      const matchName = c.name.toLowerCase().includes(q);
      const matchPhone =
        c.phone.toLowerCase().includes(q) ||
        (qDigits.length >= 2 && normalizePhoneNumber(c.phone).includes(qDigits));
      const matchNote = (c.note ?? '').toLowerCase().includes(q);
      return matchName || matchPhone || matchNote;
    });

    const sorted = [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    const groups = new Map<string, PhoneContact[]>();
    for (const c of sorted) {
      const letter = getLetterGroup(c.name);
      const list = groups.get(letter) ?? [];
      list.push(c);
      groups.set(letter, list);
    }
    return Array.from(groups.entries());
  }, [contacts, query]);

  const openCreateModal = () => {
    setFormName('');
    setFormPhone('');
    setFormNote('');
    setFormError('');
    setEditorMode({ type: 'create' });
  };

  const openEditModal = (contact: PhoneContact) => {
    setFormName(contact.name);
    setFormPhone(contact.phone);
    setFormNote(contact.note ?? '');
    setFormError('');
    setEditorMode({ type: 'edit', contact });
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const normalizedPhone = normalizePhoneNumber(formPhone);
    const cleanNote = formNote.trim();

    if (cleanName.length < 2) {
      setFormError(isEn ? 'Please enter a contact name (at least 2 chars).' : 'Vui lòng nhập tên liên hệ (tối thiểu 2 ký tự).');
      return;
    }
    if (normalizedPhone.length < 8 || normalizedPhone.length > 12) {
      setFormError(isEn ? 'Please enter a valid phone number (8–12 digits).' : 'Vui lòng nhập số điện thoại hợp lệ (8–12 chữ số).');
      return;
    }

    const editingId = editorMode?.type === 'edit' ? editorMode.contact.id : null;
    const duplicate = contacts.find(
      (c) => c.id !== editingId && normalizePhoneNumber(c.phone) === normalizedPhone
    );
    if (duplicate) {
      setFormError(
        isEn
          ? `This phone number is already saved under "${duplicate.name}".`
          : `Số điện thoại này đã được lưu cho "${duplicate.name}".`
      );
      return;
    }

    if (editingId) {
      onUpdateWallet((prev) => ({
        ...prev,
        phone_contacts: (prev.phone_contacts ?? []).map((c) =>
          c.id === editingId
            ? { ...c, name: cleanName, phone: normalizedPhone, note: cleanNote || undefined }
            : c
        ),
      }));
    } else {
      const newContact: PhoneContact = {
        id: `pc_${Date.now()}`,
        name: cleanName,
        phone: normalizedPhone,
        note: cleanNote || undefined,
        avatar_color: AVATAR_COLORS[contacts.length % AVATAR_COLORS.length],
      };
      onUpdateWallet((prev) => ({
        ...prev,
        phone_contacts: [newContact, ...(prev.phone_contacts ?? [])],
      }));
      setSelectedId(newContact.id);
    }
    setEditorMode(null);
  };

  const handleDeleteContact = (contactId: string) => {
    onUpdateWallet((prev) => ({
      ...prev,
      phone_contacts: (prev.phone_contacts ?? []).filter((c) => c.id !== contactId),
    }));
    if (selectedId === contactId) {
      setSelectedId(null);
    }
  };

  const handleToggleMoMoPermission = () => {
    onUpdateWallet((prev) => ({
      ...prev,
      contacts_permission_status:
        prev.contacts_permission_status === 'granted' ? 'denied' : 'granted',
    }));
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-[#F2F2F7] text-slate-900">
      {selectedContact ? (
        /* Màn hình chi tiết 1 liên hệ */
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-4 py-2.5">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-[#007AFF] hover:opacity-75"
            >
              <ArrowLeft className="size-4" />
              <span>{isEn ? 'Contacts' : 'Danh bạ'}</span>
            </button>
            <button
              type="button"
              onClick={() => openEditModal(selectedContact)}
              className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-[#007AFF] hover:opacity-75"
            >
              <Pencil className="size-3.5" />
              <span>{isEn ? 'Edit' : 'Sửa'}</span>
            </button>
          </div>

          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3">
            <div className="flex flex-col items-center text-center">
              <span
                className={cn(
                  'flex size-20 items-center justify-center rounded-full text-2xl font-extrabold text-white shadow-md',
                  selectedContact.avatar_color ?? 'bg-slate-500'
                )}
              >
                {getContactInitials(selectedContact.name)}
              </span>
              <h2 className="mt-3 text-xl font-bold text-slate-950">{selectedContact.name}</h2>
              {selectedContact.note && (
                <p className="mt-0.5 text-xs font-medium text-slate-500">{selectedContact.note}</p>
              )}
            </div>

            <div className="mt-5 rounded-2xl bg-white p-3.5 shadow-xs">
              <p className="text-[11px] font-medium text-slate-500">
                {isEn ? 'mobile' : 'di động'}
              </p>
              <p className="mt-0.5 flex items-center gap-2 text-base font-semibold text-[#007AFF]">
                <Phone className="size-4" />
                <span>{selectedContact.phone}</span>
              </p>
            </div>

            <div className="mt-3 rounded-2xl bg-white p-3.5 shadow-xs">
              <p className="text-[11px] font-bold text-slate-700">
                {isEn ? 'MoMo Recognition Status' : 'Trạng thái nhận diện trên MoMo'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {permissionGranted
                  ? isEn
                    ? 'MoMo can read this contact and recognizes it as a known phone number (not a stranger).'
                    : 'MoMo đang được phép đọc danh bạ và sẽ nhận diện đây là Người quen trong danh bạ.'
                  : isEn
                    ? 'MoMo currently does NOT have permission to read Contacts, so this number will still be treated as unverified.'
                    : 'MoMo chưa được cấp quyền đọc danh bạ, nên số này vẫn bị đánh dấu chưa xác minh khi chuyển.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onTransferViaMoMo(selectedContact)}
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#D82D8B] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#b82073]"
            >
              <span>{isEn ? 'Send Money via MoMo' : 'Chuyển tiền qua MoMo'}</span>
              <ArrowUpRight className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => handleDeleteContact(selectedContact.id)}
              className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-sm font-semibold text-rose-600 shadow-xs transition hover:bg-rose-50"
            >
              <Trash2 className="size-4" />
              <span>{isEn ? 'Delete Contact' : 'Xóa liên hệ'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Màn hình danh sách Danh bạ iOS */
        <>
          <div className="shrink-0 px-4 pb-2 pt-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onGoHome}
                className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#007AFF] hover:opacity-75"
              >
                <ArrowLeft className="size-3.5" />
                <span>{isEn ? 'Home' : 'Màn hình chính'}</span>
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                aria-label={isEn ? 'Add new contact' : 'Thêm liên hệ mới'}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-[#007AFF] transition hover:bg-slate-200/70"
              >
                <Plus className="size-5" />
              </button>
            </div>

            <div className="mt-1 flex items-baseline justify-between">
              <h1 className="text-[28px] font-extrabold tracking-tight text-slate-950">
                {isEn ? 'Contacts' : 'Danh bạ'}
              </h1>
              <span className="text-xs font-semibold text-slate-500">
                {contacts.length} {isEn ? 'contacts' : 'liên hệ'}
              </span>
            </div>

            {/* Ô tìm kiếm chuẩn iOS */}
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-slate-200/80 px-3 py-1.5 text-slate-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#007AFF]/40">
              <Search className="size-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isEn ? 'Search name or phone' : 'Tìm tên hoặc số điện thoại'}
                className="w-full bg-transparent text-[13px] text-slate-900 outline-none placeholder:text-slate-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Xóa tìm kiếm"
                  className="cursor-pointer text-slate-400 hover:text-slate-600"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {/* Bật/tắt quyền đọc danh bạ cho app MoMo */}
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-xl',
                    permissionGranted
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  )}
                >
                  {permissionGranted ? (
                    <ShieldCheck className="size-4" />
                  ) : (
                    <ShieldOff className="size-4" />
                  )}
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {isEn ? 'Share Contacts with MoMo' : 'Cho phép MoMo đọc Danh bạ'}
                  </p>
                  <p className="text-[10.5px] text-slate-500">
                    {permissionGranted
                      ? isEn
                        ? 'MoMo can verify known contacts'
                        : 'Đang bật — MoMo nhận diện được người quen'
                      : isEn
                        ? 'Off — MoMo flags unknown numbers'
                        : 'Đang tắt — MoMo không đọc được danh bạ'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={permissionGranted}
                aria-label={isEn ? 'Toggle MoMo Contacts permission' : 'Bật tắt quyền MoMo đọc danh bạ'}
                onClick={handleToggleMoMoPermission}
                className={cn(
                  'relative h-6 w-11 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors',
                  permissionGranted ? 'bg-emerald-500' : 'bg-slate-300'
                )}
              >
                <span
                  className={cn(
                    'block size-5 rounded-full bg-white shadow-sm transition-transform',
                    permissionGranted ? 'translate-x-5' : 'translate-x-0'
                  )}
                />
              </button>
            </div>

            {/* Thẻ của tôi */}
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-xs">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-extrabold text-slate-700">
                {getContactInitials(wallet.profile.full_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-950">{wallet.profile.full_name}</p>
                <p className="text-[11px] font-medium text-slate-500">
                  {isEn ? 'My Card' : 'Thẻ của tôi'} · {wallet.profile.phone}
                </p>
              </div>
            </div>

            {/* Danh sách liên hệ nhóm A-Z */}
            {groupedContacts.length === 0 ? (
              <div className="rounded-2xl bg-white p-6 text-center shadow-xs">
                <UserPlus className="mx-auto size-8 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">
                  {query
                    ? isEn
                      ? 'No matching contacts found.'
                      : 'Không tìm thấy liên hệ phù hợp.'
                    : isEn
                      ? 'No contacts saved yet.'
                      : 'Danh bạ điện thoại đang trống.'}
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-3 cursor-pointer rounded-xl bg-[#007AFF] px-3.5 py-2 text-xs font-bold text-white"
                >
                  {isEn ? 'Add Contact' : 'Thêm số liên hệ'}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {groupedContacts.map(([letter, items]) => (
                  <div key={letter}>
                    <p className="px-2 pb-1 text-[11px] font-bold text-slate-500">{letter}</p>
                    <div className="overflow-hidden rounded-2xl bg-white shadow-xs divide-y divide-slate-100">
                      {items.map((contact) => (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => setSelectedId(contact.id)}
                          className="flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-slate-50"
                        >
                          <span
                            className={cn(
                              'flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white',
                              contact.avatar_color ?? 'bg-slate-500'
                            )}
                          >
                            {getContactInitials(contact.name)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-bold text-slate-900">
                              {contact.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {contact.phone}
                              {contact.note ? ` · ${contact.note}` : ''}
                            </p>
                          </div>
                          <ChevronRight className="size-4 shrink-0 text-slate-300" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal thêm / sửa liên hệ */}
      {editorMode && (
        <div
          className="absolute inset-0 z-30 flex flex-col justify-end bg-slate-950/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveContact}
            className="mira-sheet-in rounded-t-[26px] bg-[#F2F2F7] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3">
              <button
                type="button"
                onClick={() => setEditorMode(null)}
                className="cursor-pointer text-sm font-medium text-[#007AFF]"
              >
                {isEn ? 'Cancel' : 'Hủy'}
              </button>
              <h2 className="text-sm font-extrabold text-slate-900">
                {editorMode.type === 'create'
                  ? isEn
                    ? 'New Contact'
                    : 'Liên hệ mới'
                  : isEn
                    ? 'Edit Contact'
                    : 'Sửa liên hệ'}
              </h2>
              <button
                type="submit"
                className="cursor-pointer text-sm font-bold text-[#007AFF]"
              >
                {isEn ? 'Done' : 'Lưu'}
              </button>
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl bg-white p-3.5 shadow-xs">
              <div>
                <label htmlFor="pc-name" className="text-[11px] font-bold text-slate-500">
                  {isEn ? 'Name' : 'Họ và tên'}
                </label>
                <input
                  id="pc-name"
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    setFormError('');
                  }}
                  placeholder={isEn ? 'e.g. Anh Nam' : 'VD: Anh Hùng Hàng Xóm'}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#007AFF] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="pc-phone" className="text-[11px] font-bold text-slate-500">
                  {isEn ? 'Phone number' : 'Số điện thoại'}
                </label>
                <input
                  id="pc-phone"
                  type="text"
                  inputMode="numeric"
                  value={formPhone}
                  onChange={(e) => {
                    setFormPhone(e.target.value);
                    setFormError('');
                  }}
                  placeholder="0912345678"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#007AFF] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="pc-note" className="text-[11px] font-bold text-slate-500">
                  {isEn ? 'Label / Note (optional)' : 'Ghi chú (tùy chọn)'}
                </label>
                <input
                  id="pc-note"
                  type="text"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder={isEn ? 'Family, Work...' : 'Gia đình, Đồng nghiệp...'}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#007AFF] focus:bg-white"
                />
              </div>
            </div>

            {formError && (
              <p className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="mt-3 w-full cursor-pointer rounded-2xl bg-[#007AFF] py-3 text-sm font-bold text-white shadow-xs hover:brightness-95"
            >
              {editorMode.type === 'create'
                ? isEn
                  ? 'Save to Phone Contacts'
                  : 'Lưu vào Danh bạ điện thoại'
                : isEn
                  ? 'Save Changes'
                  : 'Lưu thay đổi'}
            </button>
          </form>
        </div>
      )}

      <div className="shrink-0 border-t border-slate-200/80 bg-[#F2F2F7]">
        <IosHomeIndicator onPress={onGoHome} />
      </div>
    </div>
  );
}
