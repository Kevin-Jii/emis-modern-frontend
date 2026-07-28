import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyNotificationStreamUpdate,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeNotificationRecord,
  parseNotificationSseEventBlock,
  parseNotificationStreamUpdate,
  type NotificationApiContext,
  type NotificationCenterItem
} from '../src/components/notification-center-api';

test('消息中心归一化五类通知与常见未读字段', () => {
  const cases = [
    ['CRITICAL_VALUE', 'critical'],
    ['consultation_pending', 'consultation'],
    ['BED_CHANGED', 'bed'],
    ['检查完成', 'exam'],
    ['PENDING_REVIEW', 'review']
  ] as const;
  cases.forEach(([type, category], index) => {
    const item = normalizeNotificationRecord({id: index + 1, type, title: type, isRead: index === 2 ? 1 : 0}, index);
    assert.equal(item?.category, category);
    assert.equal(item?.read, index === 2);
  });
});

test('消息列表和已读操作使用用户通知接口与鉴权头', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const requests: Array<{url: string; method: string; authorization: string}> = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {location: {origin: 'http://localhost'}}
  });
  globalThis.fetch = (async (input, init) => {
    const headers = new Headers(init?.headers);
    requests.push({
      url: String(input),
      method: init?.method || 'GET',
      authorization: headers.get('Authorization') || ''
    });
    return new Response(JSON.stringify({
      code: 200,
      data: {
        records: [{id: 'n-1', notificationType: 'CRITICAL_VALUE', content: '钾 6.8 mmol/L'}],
        unreadTotal: 7,
        categoryCounts: {CRITICAL_VALUE: 2, CONSULTATION: 1, BED: 1, EXAM_COMPLETED: 1, PENDING_REVIEW: 2}
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;

  try {
    const context: NotificationApiContext = {apiBaseUrl: '/api', accessToken: 'test-token'};
    const result = await listNotifications(context, 'critical');
    await markNotificationRead(context, 'n-1');
    await markAllNotificationsRead(context);

    assert.equal(result.items[0]?.category, 'critical');
    assert.equal(result.unreadCount, 7);
    assert.equal(result.unreadByCategory.critical, 2);
    assert.equal(new URL(requests[0].url).pathname, '/api/v1/notifications');
    assert.deepEqual(Object.fromEntries(new URL(requests[0].url).searchParams), {
      pageNum: '1',
      pageSize: '100',
      status: 'all',
      category: 'CRITICAL_VALUE'
    });
    assert.equal(new URL(requests[1].url).pathname, '/api/v1/notifications/n-1/read');
    assert.equal(new URL(requests[2].url).pathname, '/api/v1/notifications/read-all');
    assert.deepEqual(requests.map(item => item.method), ['GET', 'PUT', 'PUT']);
    assert.ok(requests.every(item => item.authorization === 'Bearer test-token'));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('实时事件支持新增、单条已读和全部已读', () => {
  const current: NotificationCenterItem[] = [{
    id: 'old', category: 'bed', title: '床位释放', description: '', patientName: '', sourceName: '', occurredAt: '2026-07-27 08:00:00', read: false, link: ''
  }];
  const created = parseNotificationStreamUpdate(JSON.stringify({
    event: 'notification.created',
    data: {id: 'new', type: 'PENDING_REVIEW', title: '护理记录待审核', createdAt: '2026-07-27 09:00:00'}
  }));
  assert.ok(created);
  const withCreated = applyNotificationStreamUpdate(current, created);
  assert.deepEqual(withCreated.map(item => item.id), ['new', 'old']);

  const read = parseNotificationStreamUpdate({eventType: 'notification.read', data: {notificationId: 'old'}});
  assert.ok(read);
  const withRead = applyNotificationStreamUpdate(withCreated, read);
  assert.equal(withRead.find(item => item.id === 'old')?.read, true);

  const readAll = parseNotificationStreamUpdate({type: 'notifications.read-all'});
  assert.ok(readAll);
  assert.ok(applyNotificationStreamUpdate(withRead, readAll).every(item => item.read));

  const sseRead = parseNotificationSseEventBlock('event: notification.read\ndata: {"notificationId":"new"}\n');
  assert.deepEqual(sseRead, {type: 'read', id: 'new'});
  assert.equal(parseNotificationSseEventBlock(': heartbeat\n'), null);
});
