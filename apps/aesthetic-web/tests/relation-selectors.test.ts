import assert from 'node:assert/strict';
import test from 'node:test';
import type {AestheticApiContext} from '../src/api/aesthetic-api';
import {isSelectedId} from '../src/form-selection';
import {
  listAllCustomerOwnerships,
  listAllCustomerServiceRelations,
  listAllStores,
  listReceptionAppointmentOptions
} from '../src/api/operations-api';

const context: AestheticApiContext = {apiBaseUrl: '/api', projectId: '12', accessToken: 'signed-token'};

test('业务选择器只接受正整数 ID，空值和 0 不得进入正式 DTO', () => {
  assert.equal(isSelectedId(undefined), false);
  assert.equal(isSelectedId(null), false);
  assert.equal(isSelectedId(0), false);
  assert.equal(isSelectedId(-1), false);
  assert.equal(isSelectedId(1.5), false);
  assert.equal(isSelectedId(1), true);
});

function installWindow() {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {configurable: true, value: {location: {origin: 'http://localhost'}}});
  return () => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  };
}

function json(data: unknown) {
  return new Response(JSON.stringify({data}), {status: 200, headers: {'Content-Type': 'application/json'}});
}

test('客户关系选择器聚合组织资源全部分页并透传业务过滤', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    const page = Number(url.searchParams.get('page'));
    const common = {total: 2, page, pageSize: 100};
    if (url.pathname.endsWith('/stores')) {
      return json({...common, items: [{aestheticStoreId: page, storeCode: `S${page}`, storeName: `门店 ${page}`, status: 'ACTIVE', version: 1}]});
    }
    if (url.pathname.endsWith('/customer-ownerships')) {
      return json({...common, items: [{customerOwnershipId: page, customerId: 8, aestheticStoreId: page, ownershipType: 'PRIMARY', effectiveAt: '2026-08-16T09:00:00+08:00', status: 'ACTIVE', version: 1}]});
    }
    return json({...common, items: [{customerServiceRelationId: page, customerId: 8, serviceStoreId: page, businessType: 'STEWARD', servedAt: '2026-08-16T09:00:00+08:00', status: 'ACTIVE', version: 1}]});
  }) as typeof fetch;

  try {
    const [stores, ownerships, relations] = await Promise.all([
      listAllStores(context, {status: 'ACTIVE'}),
      listAllCustomerOwnerships(context, {customerId: 8, status: 'ACTIVE'}),
      listAllCustomerServiceRelations(context, {customerId: 8, status: 'ACTIVE'})
    ]);
    assert.deepEqual(stores.items.map(item => item.aestheticStoreId), [1, 2]);
    assert.deepEqual(ownerships.items.map(item => item.customerOwnershipId), [1, 2]);
    assert.deepEqual(relations.items.map(item => item.customerServiceRelationId), [1, 2]);
    assert.ok(requests.every(url => url.searchParams.get('pageSize') === '100'));
    assert.deepEqual(requests.filter(url => url.pathname.endsWith('/stores')).map(url => url.searchParams.get('page')), ['1', '2']);
    assert.ok(requests.filter(url => !url.pathname.endsWith('/stores')).every(url => url.searchParams.get('customerId') === '8'));
    assert.ok(requests.every(url => url.searchParams.get('status') === 'ACTIVE'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('到店预约候选仅合并已确认和已到店预约并按时间排序', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    const status = url.searchParams.get('status');
    const appointmentId = status === 'CONFIRMED' ? 11 : 12;
    return json({
      items: [{
        appointmentId,
        appointmentNo: `A${appointmentId}`,
        customerId: 8,
        scheduledStart: status === 'CONFIRMED' ? '2026-08-16T11:00:00+08:00' : '2026-08-16T09:00:00+08:00',
        scheduledEnd: status === 'CONFIRMED' ? '2026-08-16T11:30:00+08:00' : '2026-08-16T09:30:00+08:00',
        status,
        version: 1
      }],
      total: 1,
      page: 1,
      pageSize: 100
    });
  }) as typeof fetch;

  try {
    const appointments = await listReceptionAppointmentOptions(context, 8);
    assert.deepEqual(appointments.map(item => item.appointmentId), [12, 11]);
    assert.deepEqual(requests.map(url => url.searchParams.get('status')).sort(), ['ARRIVED', 'CONFIRMED']);
    assert.ok(requests.every(url => url.searchParams.get('customerId') === '8'));
    assert.equal(await listReceptionAppointmentOptions(context, 0).then(items => items.length), 0);
    assert.equal(requests.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});
