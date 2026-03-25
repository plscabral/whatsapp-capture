"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const dayjs_1 = __importDefault(require("dayjs"));
const domain_1 = require("../src/domain");
(0, node_test_1.default)('normalizePhone removes non numeric characters', () => {
    strict_1.default.equal((0, domain_1.normalizePhone)('55-11-99999-0000@c.us'), '5511999990000');
});
(0, node_test_1.default)('resolvePhoneNumber prioritizes contact fields over chat id', () => {
    const phone = (0, domain_1.resolvePhoneNumber)({ id: { user: '5511000000000', _serialized: '5511000000000@c.us' } }, { number: '55 11 98888-7777', id: { user: '5511777777777' } });
    strict_1.default.equal(phone, '5511988887777');
});
(0, node_test_1.default)('formatPhoneForExcel removes 55 and formats as DDD 9 xxxx-xxxx', () => {
    strict_1.default.equal((0, domain_1.formatPhoneForExcel)('5521998765432'), '21 9 9876-5432');
});
(0, node_test_1.default)('isDirectChat accepts only direct chats', () => {
    strict_1.default.equal((0, domain_1.isDirectChat)({ id: { _serialized: '5511999990000@c.us' }, isGroup: false }), true);
    strict_1.default.equal((0, domain_1.isDirectChat)({ id: { _serialized: 'group-123@g.us' }, isGroup: true }), false);
    strict_1.default.equal((0, domain_1.isDirectChat)({ id: { _serialized: 'status@broadcast' }, isGroup: false }), false);
});
(0, node_test_1.default)('messageInWindow keeps only messages on or after cutoff', () => {
    const cutoff = (0, dayjs_1.default)('2026-03-10T12:00:00Z').unix();
    strict_1.default.equal((0, domain_1.messageInWindow)(cutoff - 1, cutoff), false);
    strict_1.default.equal((0, domain_1.messageInWindow)(cutoff, cutoff), true);
    strict_1.default.equal((0, domain_1.messageInWindow)(cutoff + 1, cutoff), true);
});
(0, node_test_1.default)('buildMessageRow ignores empty messages', () => {
    const row = (0, domain_1.buildMessageRow)({
        chat: { id: { _serialized: '5511988887777@c.us' } },
        contactName: 'Ana',
        phoneNumber: '5511988887777',
        msg: { body: '   ', timestamp: (0, dayjs_1.default)().unix(), fromMe: false, id: { _serialized: 'abc' } }
    });
    strict_1.default.equal(row, null);
});
(0, node_test_1.default)('buildContactRows aggregates count and first/last message dates', () => {
    const t1 = new Date('2026-03-20T10:00:00Z');
    const t2 = new Date('2026-03-21T10:00:00Z');
    const t3 = new Date('2026-03-22T10:00:00Z');
    const contacts = (0, domain_1.buildContactRows)([
        { chatId: '1@c.us', contactName: 'A', phoneNumber: '1', sentAt: t1, text: 'oi', messageId: '1', direction: 'Recebida' },
        { chatId: '1@c.us', contactName: 'A', phoneNumber: '1', sentAt: t3, text: 'ola', messageId: '2', direction: 'Enviada' },
        { chatId: '2@c.us', contactName: 'B', phoneNumber: '2', sentAt: t2, text: 'x', messageId: '3', direction: 'Recebida' }
    ]);
    strict_1.default.equal(contacts.length, 2);
    strict_1.default.equal(contacts[0].chatId, '1@c.us');
    strict_1.default.equal(contacts[0].count, 2);
    strict_1.default.equal(contacts[0].firstMessageAt, t1);
    strict_1.default.equal(contacts[0].lastMessageAt, t3);
});
