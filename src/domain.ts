import dayjs from 'dayjs';

export type ChatLike = {
  isGroup?: boolean;
  name?: string;
  id?: {
    user?: string;
    _serialized?: string;
  };
};

export type ContactLike = {
  name?: string;
  pushname?: string;
  number?: string;
  phoneNumber?: string;
  userid?: string;
  id?: {
    user?: string;
    _serialized?: string;
  };
};

export type MessageLike = {
  body?: string;
  caption?: string;
  timestamp: number;
  fromMe?: boolean;
  id?: {
    _serialized?: string;
  };
};

export type MessageRow = {
  messageId: string;
  chatId: string;
  contactName: string;
  phoneNumber: string;
  direction: 'Enviada' | 'Recebida';
  text: string;
  sentAt: Date;
};

export type ContactRow = {
  chatId: string;
  contactName: string;
  phoneNumber: string;
  count: number;
  firstMessageAt: Date;
  lastMessageAt: Date;
};

export function normalizePhone(chatId?: string): string {
  if (!chatId) return '';
  const userPart = String(chatId).split('@')[0];
  return userPart.replace(/[^0-9]/g, '');
}

function digitsOnly(value: unknown): string {
  return String(value || '').replace(/[^0-9]/g, '');
}

export function isDirectChat(chat: ChatLike): boolean {
  const serialized = chat?.id?._serialized;
  if (!serialized) return false;
  if (chat.isGroup) return false;
  if (serialized === 'status@broadcast') return false;
  if (serialized.endsWith('@broadcast')) return false;
  if (serialized.includes('@newsletter')) return false;
  return true;
}

export function resolveContactName(chat: ChatLike, contact: ContactLike | null): string {
  return (
    contact?.name ||
    contact?.pushname ||
    chat?.name ||
    normalizePhone(chat?.id?._serialized) ||
    'Sem nome'
  );
}

export function resolvePhoneNumber(chat: ChatLike, contact: ContactLike | null): string {
  const candidates = [
    contact?.number,
    contact?.phoneNumber,
    contact?.userid,
    contact?.id?.user,
    contact?.id?._serialized,
    chat?.id?.user,
    chat?.id?._serialized
  ];

  for (const candidate of candidates) {
    const normalized = digitsOnly(candidate);
    if (normalized) return normalized;
  }

  return '';
}

export function formatPhoneForExcel(phone: string): string {
  let digits = digitsOnly(phone);
  if (!digits) return '';

  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2);
  }

  if (digits.length === 11 && digits[2] === '9') {
    return `${digits.slice(0, 2)} ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
  }

  if (digits.length === 10) {
    return `${digits.slice(0, 2)} ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return digits;
}

export function messageInWindow(timestampSec: number, cutoffUnix: number): boolean {
  if (!Number.isFinite(timestampSec)) return false;
  return timestampSec >= cutoffUnix;
}

export function buildMessageRow(input: {
  chat: ChatLike;
  contactName: string;
  phoneNumber: string;
  msg: MessageLike;
}): MessageRow | null {
  const { chat, contactName, phoneNumber, msg } = input;

  const rawText =
    (typeof msg.body === 'string' && msg.body) ||
    (typeof msg.caption === 'string' && msg.caption) ||
    '';
  const text = rawText.trim();
  if (!text) return null;

  return {
    messageId: msg.id?._serialized || '',
    chatId: chat.id?._serialized || '',
    contactName,
    phoneNumber,
    direction: msg.fromMe ? 'Enviada' : 'Recebida',
    text,
    sentAt: dayjs.unix(msg.timestamp).toDate()
  };
}

export function buildContactRows(messageRows: MessageRow[]): ContactRow[] {
  const grouped = new Map<string, ContactRow>();

  for (const row of messageRows) {
    const key = row.chatId;
    if (!grouped.has(key)) {
      grouped.set(key, {
        chatId: row.chatId,
        contactName: row.contactName,
        phoneNumber: row.phoneNumber,
        count: 0,
        firstMessageAt: row.sentAt,
        lastMessageAt: row.sentAt
      });
    }

    const current = grouped.get(key)!;
    current.count += 1;

    if (row.sentAt < current.firstMessageAt) {
      current.firstMessageAt = row.sentAt;
    }

    if (row.sentAt > current.lastMessageAt) {
      current.lastMessageAt = row.sentAt;
    }
  }

  return Array.from(grouped.values()).sort((a, b) => b.count - a.count);
}
