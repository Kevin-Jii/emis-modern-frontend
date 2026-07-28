import assert from 'node:assert/strict';
import test from 'node:test';
import type {NotificationCenterItem} from '../src/components/notification-center-api';
import {
  createNotificationTask,
  deleteNotificationTask,
  listNotificationTasks,
  searchNotificationRecipients,
  updateNotificationTask,
  type NotificationMaintenanceApiContext,
  type NotificationTaskInput
} from '../src/modules/notification-maintenance/notification-maintenance-api';
import {
  createNotificationTaskDraft,
  createNotificationTaskSourceId,
  filterNotificationMaintenanceItems
} from '../src/modules/notification-maintenance/notification-maintenance';

const items: NotificationCenterItem[] = [
  {id: '1', category: 'critical', title: '血钾危急值', description: '请立即处置', patientName: '张三', sourceName: '检验科', occurredAt: '', read: false, link: ''},
  {id: '2', category: 'consultation', title: '会诊已受理', description: '心内科', patientName: '李四', sourceName: '急诊内科', occurredAt: '', read: true, link: ''},
  {id: '3', category: 'review', title: '护理记录待审核', description: '', patientName: '王五', sourceName: '护理组', occurredAt: '', read: false, link: ''}
];

test('消息通知维护按类型、状态和关键词筛选', () => {
  assert.deepEqual(filterNotificationMaintenanceItems(items, {
    category: 'critical', readState: 'unread', keyword: '检验'
  }).map(item => item.id), ['1']);
  assert.deepEqual(filterNotificationMaintenanceItems(items, {
    category: 'all', readState: 'read', keyword: '李四'
  }).map(item => item.id), ['2']);
  assert.deepEqual(filterNotificationMaintenanceItems(items, {
    category: 'all', readState: 'unread', keyword: '护理'
  }).map(item => item.id), ['3']);
});

test('消息任务草稿生成稳定来源标识和本地消息时间', () => {
  const now = new Date('2026-07-27T08:30:45+08:00');
  assert.equal(createNotificationTaskSourceId(1234, 0.5), 'manual-1234-apsw');
  const draft = createNotificationTaskDraft(now);
  assert.equal(draft.occurredAt, '2026-07-27 08:30:45');
  assert.equal(draft.sourceType, 'MANUAL_NOTIFICATION');
  assert.match(draft.sourceId, /^manual-\d+-[a-z0-9]+$/);
  assert.equal(draft.recipientUserId, null);
  assert.equal(draft.category, 'CONSULTATION');
  assert.equal(draft.severity, 'INFO');
});

test('消息任务 API 覆盖列表、新增、修改、删除和接收人检索', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const requests: Array<{url: URL; method: string; authorization: string; body?: unknown}> = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {location: {origin: 'http://localhost'}}
  });

  const task = {
    notificationId: 91,
    projectId: 12,
    recipientUserId: 8,
    recipientEmployeeNo: 'E008',
    recipientName: '张医生',
    category: 'CRITICAL_VALUE',
    severity: 'CRITICAL',
    title: '血钾危急值',
    content: '请立即处置',
    targetUrl: '/patients/1',
    sourceType: 'MANUAL_NOTIFICATION',
    sourceId: 'manual-91',
    occurredAt: '2026-07-27 08:30:00',
    read: false,
    status: 'ACTIVE',
    version: 3,
    createTime: '2026-07-27 08:30:00',
    updateTime: '2026-07-27 08:30:00'
  } as const;
  const responses = [
    {rows: [task], total: 1, pageNum: 2, pageSize: 20, permissions: {query: true, create: true, update: true, delete: true}},
    task,
    {...task, version: 4},
    {notificationId: 91},
    {rows: [{userId: 8, employeeNo: 'E008', userName: 'doctor.zhang', realName: '张医生', departmentId: 3, departmentName: '急诊科'}]}
  ];
  globalThis.fetch = (async (input, init) => {
    const headers = new Headers(init?.headers);
    requests.push({
      url: new URL(String(input)),
      method: init?.method || 'GET',
      authorization: headers.get('Authorization') || '',
      body: init?.body ? JSON.parse(String(init.body)) as unknown : undefined
    });
    const data = responses[requests.length - 1];
    return new Response(JSON.stringify({code: 200, data}), {
      status: requests.length === 2 ? 201 : 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;

  const context: NotificationMaintenanceApiContext = {apiBaseUrl: '/api', projectId: '12', accessToken: 'token-12'};
  const input: NotificationTaskInput = {
    recipientUserId: 8,
    category: 'CRITICAL_VALUE',
    severity: 'CRITICAL',
    title: '血钾危急值',
    content: '请立即处置',
    targetUrl: '/patients/1',
    sourceType: 'MANUAL_NOTIFICATION',
    sourceId: 'manual-91',
    occurredAt: '2026-07-27 08:30:00'
  };

  try {
    const page = await listNotificationTasks(context, {
      category: 'CRITICAL_VALUE', severity: 'CRITICAL', status: 'ACTIVE', keyword: ' 血钾 ', pageNum: 2, pageSize: 20
    });
    await createNotificationTask(context, input);
    await updateNotificationTask(context, 91, {...input, version: 3});
    await deleteNotificationTask(context, 91, 4);
    const recipients = await searchNotificationRecipients(context, ' 张 ');

    assert.equal(page.rows[0]?.notificationId, 91);
    assert.deepEqual(page.permissions, {query: true, create: true, update: true, delete: true});
    assert.equal(recipients[0]?.realName, '张医生');
    assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), {
      category: 'CRITICAL_VALUE', severity: 'CRITICAL', status: 'ACTIVE', keyword: '血钾', pageNum: '2', pageSize: '20'
    });
    assert.deepEqual(requests.map(request => request.url.pathname), [
      '/api/v1/projects/12/notifications',
      '/api/v1/projects/12/notifications',
      '/api/v1/projects/12/notifications/91',
      '/api/v1/projects/12/notifications/91',
      '/api/v1/projects/12/users'
    ]);
    assert.deepEqual(requests.map(request => request.method), ['GET', 'POST', 'PUT', 'DELETE', 'GET']);
    assert.equal((requests[1].body as NotificationTaskInput).sourceId, 'manual-91');
    assert.equal((requests[2].body as NotificationTaskInput).version, 3);
    assert.equal(requests[3].url.searchParams.get('version'), '4');
    assert.equal(requests[4].url.searchParams.get('queryLike'), '张');
    assert.ok(requests.every(request => request.authorization === 'Bearer token-12'));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
