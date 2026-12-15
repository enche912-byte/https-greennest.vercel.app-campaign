import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupportQuestion,
  consolidateRequests,
  validatePhoneInput,
} from './qaSupport';
import { AdminRequestRecord, StoreOrder, SupportMessageRecord } from '../data/greennestData';

test('validatePhoneInput accepts valid Vietnamese and international phone numbers', () => {
  assert.equal(validatePhoneInput('0968 240 126').valid, true);
  assert.equal(validatePhoneInput('+84 912-345-678').valid, true);
  assert.equal(validatePhoneInput('09123456').valid, true);
});

test('validatePhoneInput rejects empty or invalid phone numbers', () => {
  assert.equal(validatePhoneInput('').valid, false);
  assert.equal(validatePhoneInput('12345').valid, false);
  assert.equal(validatePhoneInput('abc-def-ghij').valid, false);
  assert.equal(validatePhoneInput('091234567890123456').valid, false);
});

test('buildSupportQuestion combines selected topics and custom question', () => {
  const resultVi = buildSupportQuestion({
    selectedTopics: ['smile-box', 'b2b-quote'],
    customQuestion: 'Gửi giúp mình bảng giá 500 cây.',
    lang: 'vi',
  });
  assert.match(resultVi, /Thông tin cần nhận:/);
  assert.match(resultVi, /Smile Box/);
  assert.match(resultVi, /Báo giá B2B/);
  assert.match(resultVi, /Gửi giúp mình bảng giá 500 cây\./);

  const fallbackEn = buildSupportQuestion({
    selectedTopics: [],
    customQuestion: '   ',
    lang: 'en',
  });
  assert.equal(
    fallbackEn,
    'Requesting consultation & product information via phone.',
  );
});

test('consolidateRequests merges orders, Q&A inquiries, and access requests sorted newest first', () => {
  const orders: StoreOrder[] = [
    {
      id: 'GN-100001',
      orderCode: 'GN-100001',
      type: 'B2C Subscription',
      customerName: 'Lan Anh',
      contact: '0901112222',
      summary: 'Smile Box ×1 (3m)',
      totalVnd: 84150,
      pointsEarned: 84,
      status: 'Confirmed',
      createdAt: '2026-12-14 10:00',
    },
    {
      id: 'B2B-20001',
      orderCode: 'B2B-20001',
      type: 'B2B Hotel Kit',
      customerName: 'Hanoi Heritage Hotel',
      contact: 'ops@heritage.vn',
      summary: '300 pcs · Laser',
      totalVnd: 5985000,
      pointsEarned: 0,
      status: 'Mockup Sent',
      createdAt: '2026-12-14 12:00',
    },
  ];
  const supportMessages: SupportMessageRecord[] = [
    {
      id: 'MSG-1',
      channel: 'Phone',
      customerName: 'Minh Tâm',
      customerContact: '0988777666',
      question: 'Nhận thông tin Smile Box',
      status: 'Open',
      createdAt: '2026-12-14 14:30',
    },
  ];
  const adminRequests: AdminRequestRecord[] = [
    {
      uid: 'u1',
      email: 'staff@greennest.vn',
      displayName: 'Thảo Vy',
      status: 'pending',
      createdAt: '2026-12-14 09:00',
      updatedAt: '2026-12-14 11:00',
    },
  ];

  const { items, counts } = consolidateRequests({
    orders,
    supportMessages,
    adminRequests,
  });

  assert.equal(counts.all, 4);
  assert.equal(counts.b2c, 1);
  assert.equal(counts.b2b, 1);
  assert.equal(counts.qa, 1);
  assert.equal(counts.access, 1);
  assert.equal(counts.pending, 3);
  assert.equal(items[0].id, 'qa-MSG-1');
  assert.equal(items[1].id, 'order-B2B-20001');
  assert.equal(items[2].id, 'access-u1');
  assert.equal(items[3].id, 'order-GN-100001');
});

test('consolidateRequests handles empty arrays and missing optional fields safely', () => {
  const empty = consolidateRequests({
    orders: [],
    supportMessages: [],
    adminRequests: [],
  });
  assert.equal(empty.counts.all, 0);
  assert.equal(empty.counts.pending, 0);
  assert.deepEqual(empty.items, []);

  const malformedOrder = {
    id: 'GN-LEGACY',
    orderCode: 'GN-LEGACY',
    type: undefined as unknown as StoreOrder['type'],
    customerName: '',
    contact: '',
    summary: '',
    totalVnd: Number.NaN,
    pointsEarned: 0,
    status: 'Confirmed' as const,
    createdAt: '',
  };
  const res = consolidateRequests({
    orders: [malformedOrder],
    supportMessages: [],
    adminRequests: [],
  });
  assert.equal(res.counts.b2c, 1);
  assert.equal(res.items[0].amountVnd, 0);
  assert.equal(res.items[0].title, '—');
});
