"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizePhone = normalizePhone;
exports.isDirectChat = isDirectChat;
exports.resolveContactName = resolveContactName;
exports.resolvePhoneNumber = resolvePhoneNumber;
exports.formatPhoneForExcel = formatPhoneForExcel;
exports.messageInWindow = messageInWindow;
exports.buildMessageRow = buildMessageRow;
exports.buildContactRows = buildContactRows;
const dayjs_1 = __importDefault(require("dayjs"));
function normalizePhone(chatId) {
    if (!chatId)
        return '';
    const userPart = String(chatId).split('@')[0];
    return userPart.replace(/[^0-9]/g, '');
}
function digitsOnly(value) {
    return String(value || '').replace(/[^0-9]/g, '');
}
function isDirectChat(chat) {
    const serialized = chat?.id?._serialized;
    if (!serialized)
        return false;
    if (chat.isGroup)
        return false;
    if (serialized === 'status@broadcast')
        return false;
    if (serialized.endsWith('@broadcast'))
        return false;
    if (serialized.includes('@newsletter'))
        return false;
    return true;
}
function resolveContactName(chat, contact) {
    return (contact?.name ||
        contact?.pushname ||
        chat?.name ||
        normalizePhone(chat?.id?._serialized) ||
        'Sem nome');
}
function resolvePhoneNumber(chat, contact) {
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
        if (normalized)
            return normalized;
    }
    return '';
}
function formatPhoneForExcel(phone) {
    let digits = digitsOnly(phone);
    if (!digits)
        return '';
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
function messageInWindow(timestampSec, cutoffUnix) {
    if (!Number.isFinite(timestampSec))
        return false;
    return timestampSec >= cutoffUnix;
}
function buildMessageRow(input) {
    const { chat, contactName, phoneNumber, msg } = input;
    const rawText = (typeof msg.body === 'string' && msg.body) ||
        (typeof msg.caption === 'string' && msg.caption) ||
        '';
    const text = rawText.trim();
    if (!text)
        return null;
    return {
        messageId: msg.id?._serialized || '',
        chatId: chat.id?._serialized || '',
        contactName,
        phoneNumber,
        direction: msg.fromMe ? 'Enviada' : 'Recebida',
        text,
        sentAt: dayjs_1.default.unix(msg.timestamp).toDate()
    };
}
function buildContactRows(messageRows) {
    const grouped = new Map();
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
        const current = grouped.get(key);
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
