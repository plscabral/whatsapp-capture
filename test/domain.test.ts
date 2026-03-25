import test from 'node:test';
import assert from 'node:assert/strict';
import dayjs from 'dayjs';
import {
  normalizePhone,
  resolvePhoneNumber,
  formatPhoneForExcel,
  isDirectChat,
  messageInWindow,
  buildMessageRow,
  buildContactRows
} from '../src/domain';

test('normalizePhone removes non numeric characters', () => {
  assert.equal(normalizePhone('55-11-99999-0000@c.us'), '5511999990000');
});

test('resolvePhoneNumber prioritizes contact fields over chat id', () => {
  const phone = resolvePhoneNumber(
    { id: { user: '5511000000000', _serialized: '5511000000000@c.us' } },
    { number: '55 11 98888-7777', id: { user: '5511777777777' } }
  );

  assert.equal(phone, '5511988887777');
});

test('formatPhoneForExcel removes 55 and formats as DDD 9 xxxx-xxxx', () => {
  assert.equal(formatPhoneForExcel('5521998765432'), '21 9 9876-5432');
});

test('isDirectChat accepts only direct chats', () => {
  assert.equal(isDirectChat({ id: { _serialized: '5511999990000@c.us' }, isGroup: false }), true);
  assert.equal(isDirectChat({ id: { _serialized: 'group-123@g.us' }, isGroup: true }), false);
  assert.equal(isDirectChat({ id: { _serialized: 'status@broadcast' }, isGroup: false }), false);
});

test('messageInWindow keeps only messages on or after cutoff', () => {
  const cutoff = dayjs('2026-03-10T12:00:00Z').unix();
  assert.equal(messageInWindow(cutoff - 1, cutoff), false);
  assert.equal(messageInWindow(cutoff, cutoff), true);
  assert.equal(messageInWindow(cutoff + 1, cutoff), true);
});

test('buildMessageRow ignores empty messages', () => {
  const row = buildMessageRow({
    chat: { id: { _serialized: '5511988887777@c.us' } },
    contactName: 'Ana',
    phoneNumber: '5511988887777',
    msg: { body: '   ', timestamp: dayjs().unix(), fromMe: false, id: { _serialized: 'abc' } }
  });

  assert.equal(row, null);
});

test('buildContactRows aggregates count and first/last message dates', () => {
  const t1 = new Date('2026-03-20T10:00:00Z');
  const t2 = new Date('2026-03-21T10:00:00Z');
  const t3 = new Date('2026-03-22T10:00:00Z');

  const contacts = buildContactRows([
    { chatId: '1@c.us', contactName: 'A', phoneNumber: '1', sentAt: t1, text: 'oi', messageId: '1', direction: 'Recebida' },
    { chatId: '1@c.us', contactName: 'A', phoneNumber: '1', sentAt: t3, text: 'ola', messageId: '2', direction: 'Enviada' },
    { chatId: '2@c.us', contactName: 'B', phoneNumber: '2', sentAt: t2, text: 'x', messageId: '3', direction: 'Recebida' }
  ]);

  assert.equal(contacts.length, 2);
  assert.equal(contacts[0].chatId, '1@c.us');
  assert.equal(contacts[0].count, 2);
  assert.equal(contacts[0].firstMessageAt, t1);
  assert.equal(contacts[0].lastMessageAt, t3);
});
