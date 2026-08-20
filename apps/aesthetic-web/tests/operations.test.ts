import assert from 'node:assert/strict';
import test from 'node:test';
import type {AestheticApiContext} from '../src/api/aesthetic-api';
import {
  createPackageRecord, getCustomer360, listAllEmployeeSchedules, listAllResourceOptions, listAllShiftDefinitions, listAllStores,
  saveCustomerOwnership, saveCustomerServiceAssignment, saveCustomerServiceRelation, saveDepartment, saveDepartmentSchedule, saveEmployee, saveEmployeeSchedule,
  saveOrganization, savePlatformStoreMapping, saveShiftDefinition, saveStore, saveVisitReception, scheduleCovers,
  transferCustomerOwnership, transferCustomerServiceAssignments, transitionAppointment, updateCustomerDetail,
  type AestheticDepartment, type AestheticEmployee, type AestheticOrganization, type AestheticStore, type CustomerOwnership, type CustomerServiceAssignment, type CustomerServiceRelation, type DepartmentSchedule, type EmployeeSchedule,
  type PlatformStoreMapping, type ShiftDefinition, type VisitReception
} from '../src/api/operations-api';

const context: AestheticApiContext = {apiBaseUrl: '/api', projectId: '12', accessToken: 'signed-token'};

function installWindow() {
  const previous = globalThis.window;
  Object.defineProperty(globalThis, 'window', {value: {location: {origin: 'http://localhost'}}, configurable: true});
  return () => Object.defineProperty(globalThis, 'window', {value: previous, configurable: true});
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify({data}), {status, headers: {'Content-Type': 'application/json'}});
}

test('客户更新和预约流转携带 If-Match 版本', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; method: string; headers: Headers; body: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({path: new URL(String(input)).pathname, method: init?.method || 'GET', headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) : undefined});
    return json({customerId: 9, appointmentId: 7, version: 4});
  }) as typeof fetch;
  try {
    await updateCustomerDetail(context, 9, {customerNo: 'C009', fullName: '测试客户', mobile: '13800000000', status: 'ACTIVE', version: 3});
    await transitionAppointment(context, 7, 5, 'CONFIRMED');
    assert.deepEqual(requests.map((request) => request.path), [
      '/api/v1/projects/12/aesthetic/customers/9',
      '/api/v1/projects/12/aesthetic/appointments/7/transitions'
    ]);
    assert.deepEqual(requests.map((request) => request.method), ['PUT', 'POST']);
    assert.deepEqual(requests.map((request) => request.headers.get('If-Match')), ['"3"', '"5"']);
    assert.deepEqual(requests[1]?.body, {status: 'CONFIRMED'});
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('组织人员资源及原子转移使用固定路径、版本和幂等键', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; method: string; version: string | null; idempotencyKey: string | null}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({path: new URL(String(input)).pathname, method: init?.method || 'GET', version: new Headers(init?.headers).get('If-Match'), idempotencyKey: new Headers(init?.headers).get('Idempotency-Key')});
    return json({version: 2, transferredCount: 4, previous: {}, current: {}});
  }) as typeof fetch;
  const organization: AestheticOrganization = {organizationId: 1, parentOrganizationId: 0, organizationCode: 'ORG-1', organizationName: '测试集团', organizationType: 'GROUP', status: 'ACTIVE', version: 3};
  const department: AestheticDepartment = {aestheticDepartmentId: 2, organizationId: 1, aestheticStoreId: 8, departmentCode: 'D-2', departmentName: '客服部', departmentType: 'CUSTOMER_SERVICE', status: 'ACTIVE', version: 4};
  const employee: AestheticEmployee = {aestheticEmployeeId: 3, organizationId: 1, aestheticStoreId: 8, aestheticDepartmentId: 2, platformUserId: 30, employeeNo: 'E30', employeeName: '王芳', positionType: 'STEWARD', status: 'ACTIVE', version: 5};
  const assignment: CustomerServiceAssignment = {customerServiceAssignmentId: 4, customerId: 9, customerOwnershipId: 5, ownershipStoreId: 8, aestheticEmployeeId: 3, serviceRole: 'STEWARD', isPrimary: true, effectiveAt: '2026-08-16T09:00:00+08:00', status: 'ACTIVE', version: 6};
  const departmentSchedule: DepartmentSchedule = {departmentScheduleId: 7, aestheticStoreId: 8, aestheticDepartmentId: 2, shiftDefinitionId: 6, scheduleDate: '2026-08-16', requiredStaffCount: 4, status: 'SCHEDULED', version: 7};
  const ownership: CustomerOwnership = {customerOwnershipId: 5, projectId: 12, customerId: 9, aestheticStoreId: 8, ownershipType: 'PRIMARY', effectiveAt: '2026-08-16T09:00:00+08:00', status: 'ACTIVE', version: 8};
  try {
    await saveOrganization(context, {parentOrganizationId: 0, organizationName: '测试集团', organizationType: 'GROUP', status: 'ACTIVE'}, organization);
    await saveDepartment(context, {organizationId: 1, aestheticStoreId: 8, departmentName: '客服部', departmentType: 'CUSTOMER_SERVICE', status: 'ACTIVE'}, department);
    await saveEmployee(context, {organizationId: 1, aestheticStoreId: 8, aestheticDepartmentId: 2, platformUserId: 30, employeeNo: 'E30', employeeName: '王芳', positionType: 'STEWARD', status: 'ACTIVE'}, employee);
    await saveCustomerServiceAssignment(context, {customerId: 9, customerOwnershipId: 5, ownershipStoreId: 8, aestheticEmployeeId: 3, serviceRole: 'STEWARD', isPrimary: true, effectiveAt: assignment.effectiveAt, status: 'ACTIVE'}, assignment);
    await saveDepartmentSchedule(context, {aestheticStoreId: 8, aestheticDepartmentId: 2, shiftDefinitionId: 6, scheduleDate: '2026-08-16', requiredStaffCount: 4, status: 'SCHEDULED'}, departmentSchedule);
    await transferCustomerOwnership(context, ownership, {targetAestheticStoreId: 10, effectiveAt: '2026-08-17T09:00:00+08:00', reason: '客户申请'});
    await transferCustomerServiceAssignments(context, {sourceAestheticEmployeeId: 3, targetAestheticEmployeeId: 11, effectiveAt: '2026-08-17T09:00:00+08:00', reason: '岗位调整'}, 'transfer-key-1');
    assert.deepEqual(requests.map(item => item.path), [
      '/api/v1/projects/12/aesthetic/organizations/1', '/api/v1/projects/12/aesthetic/departments/2', '/api/v1/projects/12/aesthetic/employees/3',
      '/api/v1/projects/12/aesthetic/customer-service-assignments/4', '/api/v1/projects/12/aesthetic/department-schedules/7',
      '/api/v1/projects/12/aesthetic/customer-ownerships/5/transfer', '/api/v1/projects/12/aesthetic/customer-service-assignments/transfers'
    ]);
    assert.deepEqual(requests.slice(0, 6).map(item => item.version), ['"3"', '"4"', '"5"', '"6"', '"7"', '"8"']);
    assert.equal(requests[6]?.idempotencyKey, 'transfer-key-1');
    assert.ok(requests.every(item => item.method === 'POST' || item.method === 'PUT'));
  } finally { globalThis.fetch = originalFetch; restoreWindow(); }
});

test('新建跨店接待提交归属快照并允许后端同事务生成 VISIT 关系', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let body: Record<string, unknown> = {};
  globalThis.fetch = (async (_input, init) => {
    body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return json({visitReceptionId: 1, version: 1}, 201);
  }) as typeof fetch;
  try {
    await saveVisitReception(context, {
      receptionNo: 'R-001', customerId: 9, customerServiceRelationId: 0, customerOwnershipId: 5, ownershipStoreId: 8,
      serviceStoreId: 10, receptionistEmployeeId: 20, temporaryStewardEmployeeId: 21, externalReceptionistUserId: 0,
      arrivedAt: '2026-08-16T09:00:00+08:00', status: 'WAITING'
    });
    assert.equal(body.customerServiceRelationId, 0);
    assert.equal(body.customerOwnershipId, 5);
    assert.equal(body.ownershipStoreId, 8);
    assert.equal(body.serviceStoreId, 10);
    assert.equal(body.receptionistEmployeeId, 20);
    assert.equal(body.temporaryStewardEmployeeId, 21);
  } finally { globalThis.fetch = originalFetch; restoreWindow(); }
});

test('七类组织资源使用固定 collection 路径并在更新时携带版本', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; method: string; version: string | null; body?: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({
      path: new URL(String(input)).pathname,
      method: init?.method || 'GET',
      version: new Headers(init?.headers).get('If-Match'),
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    });
    return json({version: 2});
  }) as typeof fetch;
  const store: AestheticStore = {aestheticStoreId: 1, projectId: 12, organizationId: 30, storeCode: 'HZ', storeName: '杭州店', status: 'ACTIVE', version: 4, createdAt: '', updatedAt: ''};
  const mapping: PlatformStoreMapping = {platformStoreMappingId: 7, projectId: 12, aestheticStoreId: 1, platformStoreId: 101, platformOrgId: 201, platformDepartmentId: 301, status: 'ACTIVE', version: 10};
  const ownership: CustomerOwnership = {customerOwnershipId: 2, projectId: 12, customerId: 8, aestheticStoreId: 1, ownershipType: 'PRIMARY', effectiveAt: '2026-08-16T09:00:00+08:00', status: 'ACTIVE', version: 5};
  const service: CustomerServiceRelation = {customerServiceRelationId: 3, projectId: 12, customerId: 8, customerOwnershipId: 2, ownershipStoreId: 1, serviceStoreId: 1, businessType: 'STEWARD', externalServedByUserId: 20, servedAt: '2026-08-16T09:00:00+08:00', status: 'ACTIVE', version: 6};
  const reception: VisitReception = {visitReceptionId: 4, projectId: 12, receptionNo: 'R004', customerId: 8, customerServiceRelationId: 3, serviceStoreId: 1, externalReceptionistUserId: 20, arrivedAt: '2026-08-16T09:30:00+08:00', status: 'WAITING', version: 7};
  const shift: ShiftDefinition = {shiftDefinitionId: 5, projectId: 12, aestheticStoreId: 1, shiftCode: 'DAY', shiftName: '早班', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE', version: 8, createdAt: ''};
  const employee: EmployeeSchedule = {employeeScheduleId: 6, projectId: 12, aestheticStoreId: 1, shiftDefinitionId: 5, externalEmployeeUserId: 20, scheduleDate: '2026-08-16', scheduledStart: '2026-08-16T09:00:00+08:00', scheduledEnd: '2026-08-16T18:00:00+08:00', status: 'SCHEDULED', version: 9};
  try {
    await saveStore(context, {organizationId: 30, storeName: '杭州店', status: 'ACTIVE'});
    await savePlatformStoreMapping(context, {aestheticStoreId: 1, platformStoreId: 101, platformOrgId: 201, platformDepartmentId: 301, status: 'ACTIVE'});
    await saveCustomerOwnership(context, {customerId: 8, aestheticStoreId: 1, ownershipType: 'PRIMARY', effectiveAt: ownership.effectiveAt, status: 'ACTIVE'});
    await saveCustomerServiceRelation(context, {customerId: 8, customerOwnershipId: 2, ownershipStoreId: 1, serviceStoreId: 1, businessType: 'STEWARD', externalServedByUserId: 20, servedAt: service.servedAt, status: 'ACTIVE'});
    await saveVisitReception(context, {receptionNo: 'R004', customerId: 8, customerServiceRelationId: 3, serviceStoreId: 1, externalReceptionistUserId: 20, arrivedAt: reception.arrivedAt, status: 'WAITING'});
    await saveShiftDefinition(context, {aestheticStoreId: 1, shiftCode: 'DAY', shiftName: '早班', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
    await saveEmployeeSchedule(context, {aestheticStoreId: 1, shiftDefinitionId: 5, externalEmployeeUserId: 20, scheduleDate: '2026-08-16', scheduledStart: employee.scheduledStart, scheduledEnd: employee.scheduledEnd, status: 'SCHEDULED'});
    await saveStore(context, {organizationId: 30, storeName: '杭州店', status: 'ACTIVE'}, store);
    await savePlatformStoreMapping(context, {aestheticStoreId: 1, platformStoreId: 101, platformOrgId: 201, platformDepartmentId: 301, status: 'ACTIVE'}, mapping);
    await saveCustomerOwnership(context, {customerId: 8, aestheticStoreId: 1, ownershipType: 'PRIMARY', effectiveAt: ownership.effectiveAt, status: 'ACTIVE'}, ownership);
    await saveCustomerServiceRelation(context, {customerId: 8, customerOwnershipId: 2, ownershipStoreId: 1, serviceStoreId: 1, businessType: 'STEWARD', externalServedByUserId: 20, servedAt: service.servedAt, status: 'ACTIVE'}, service);
    await saveVisitReception(context, {receptionNo: 'R004', customerId: 8, customerServiceRelationId: 3, serviceStoreId: 1, externalReceptionistUserId: 20, arrivedAt: reception.arrivedAt, status: 'WAITING'}, reception);
    await saveShiftDefinition(context, {aestheticStoreId: 1, shiftCode: 'DAY', shiftName: '早班', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'}, shift);
    await saveEmployeeSchedule(context, {aestheticStoreId: 1, shiftDefinitionId: 5, externalEmployeeUserId: 20, scheduleDate: '2026-08-16', scheduledStart: employee.scheduledStart, scheduledEnd: employee.scheduledEnd, status: 'SCHEDULED'}, employee);
    const collections = ['stores', 'platform-store-mappings', 'customer-ownerships', 'customer-service-relations', 'visit-receptions', 'shift-definitions', 'employee-schedules'];
    assert.deepEqual(requests.slice(0, 7).map((request) => request.path), collections.map((name) => `/api/v1/projects/12/aesthetic/${name}`));
    assert.ok(requests.slice(0, 7).every((request) => request.method === 'POST' && request.version === null));
    assert.deepEqual(requests[0]?.body, {organizationId: 30, storeName: '杭州店', status: 'ACTIVE'});
    assert.deepEqual(requests.slice(7).map((request) => request.version), ['"4"', '"10"', '"5"', '"6"', '"7"', '"8"', '"9"']);
    assert.ok(requests.slice(7).every((request) => request.method === 'PUT'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('资源排班覆盖计算同时校验状态、日期和完整时段', () => {
  const schedule = {workScheduleId: 1, resourceId: 9, scheduleDate: '2026-08-16', startTime: '09:00:00', endTime: '18:00:00', capacity: 1, status: 'AVAILABLE', version: 1};
  assert.equal(scheduleCovers(schedule, '2026-08-16 10:00:00', '2026-08-16 11:00:00'), true);
  assert.equal(scheduleCovers(schedule, '2026-08-16 08:30:00', '2026-08-16 10:00:00'), false);
  assert.equal(scheduleCovers({...schedule, status: 'CANCELLED'}, '2026-08-16 10:00:00', '2026-08-16 11:00:00'), false);
  assert.equal(scheduleCovers(schedule, '2026-08-17 10:00:00', '2026-08-17 11:00:00'), false);
});

test('客户 360 合并真实业务时间线与客户关系事实并按时间倒序', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const listRequests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    const path = url.pathname;
    if (path.endsWith('/customers/8')) return json({customerId: 8, projectId: 12, customerNo: 'C008', fullName: '测试客户', status: 'ACTIVE', version: 1, createdAt: '2026-08-01T09:00:00+08:00', updatedAt: '2026-08-01T09:00:00+08:00'});
    if (path.endsWith('/customers/8/timeline')) return json({projectId: 12, customerId: 8, items: [{eventType: 'ORDER', eventId: 33, occurredAt: '2026-08-16T11:00:00+08:00', title: '订单 O033', status: 'PAID'}]});
    listRequests.push(url);
    if (path.endsWith('/customer-ownerships')) {
      const page = Number(url.searchParams.get('page'));
      return json({items: [{customerOwnershipId: page === 1 ? 2 : 5, customerId: 8, aestheticStoreId: page, ownershipType: page === 1 ? 'PRIMARY' : 'SECONDARY', effectiveAt: page === 1 ? '2026-08-02T09:00:00+08:00' : '2026-08-03T09:00:00+08:00', status: 'ACTIVE', version: 1}], total: 2, page, pageSize: 100});
    }
    if (path.endsWith('/customer-service-relations')) return json({items: [{customerServiceRelationId: 3, customerId: 8, serviceStoreId: 2, businessType: 'STEWARD', externalServedByUserId: 20, servedAt: '2026-08-10T09:00:00+08:00', status: 'ACTIVE', version: 1}], total: 1, page: 1, pageSize: 100});
    if (path.endsWith('/customer-packages')) return json({items: [{customerPackageId: 6, customerId: 8, packageId: 7, packageCode: 'PKG-7', packageName: '焕肤疗程', purchasedQuantity: '3.00', remainingQuantity: '2.00', validFrom: '2026-08-16', status: 'ACTIVE', version: 1}], total: 1, page: 1, pageSize: 100});
    return json({items: [{visitReceptionId: 4, customerId: 8, receptionNo: 'R004', customerServiceRelationId: 3, serviceStoreId: 2, externalReceptionistUserId: 20, arrivedAt: '2026-08-16T10:00:00+08:00', status: 'WAITING', version: 1}], total: 1, page: 1, pageSize: 100});
  }) as typeof fetch;
  try {
    const result = await getCustomer360(context, 8);
    assert.equal(result.customerPackages[0]?.remainingQuantity, '2.00');
    assert.equal(result.ownerships.length, 2);
    assert.deepEqual(result.timeline.map((item) => item.type), ['ORDER', 'RECEPTION', 'SERVICE', 'OWNERSHIP', 'OWNERSHIP', 'PROFILE']);
    assert.equal(result.timeline[0]?.detail, '业务记录 #33');
    assert.ok(listRequests.every(url => url.searchParams.get('customerId') === '8'));
    assert.ok(listRequests.every(url => !url.searchParams.has('q')));
    assert.deepEqual(
      listRequests.filter(url => url.pathname.endsWith('/customer-ownerships')).map(url => url.searchParams.get('page')),
      ['1', '2']
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('资源选择器自动聚合分页并保留人员映射字段', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    const page = Number(url.searchParams.get('page'));
    return json({
      items: [{
        resourceId: page,
        resourceCode: `STAFF-${page}`,
        type: 'STAFF',
        name: `员工 ${page}`,
        slotMinutes: 30,
        externalUserId: 100 + page,
        departmentId: 200 + page,
        aestheticStoreId: 300 + page,
        status: 'ACTIVE',
        version: 1
      }],
      total: 2,
      page,
      pageSize: 100
    });
  }) as typeof fetch;
  try {
    const result = await listAllResourceOptions(context, {status: 'ACTIVE'});
    assert.deepEqual(result.items.map(item => item.resourceId), [1, 2]);
    assert.deepEqual(result.items[1], {
      resourceId: 2,
      resourceCode: 'STAFF-2',
      type: 'STAFF',
      name: '员工 2',
      slotMinutes: 30,
      externalUserId: 102,
      departmentId: 202,
      aestheticStoreId: 302,
      status: 'ACTIVE',
      version: 1
    });
    assert.deepEqual(requests.map(url => url.searchParams.get('page')), ['1', '2']);
    assert.ok(requests.every(url => url.searchParams.get('status') === 'ACTIVE'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('门店、班次和员工排班候选使用真实资源路径并自动聚合分页', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    const page = Number(url.searchParams.get('page'));
    const path = url.pathname;
    if (path.endsWith('/stores')) return json({items: [{aestheticStoreId: page, storeCode: `S${page}`, storeName: `门店 ${page}`, status: 'ACTIVE'}], total: 2, page, pageSize: 100});
    if (path.endsWith('/shift-definitions')) return json({items: [{shiftDefinitionId: page, aestheticStoreId: 1, shiftCode: `D${page}`, shiftName: `班次 ${page}`, status: 'ACTIVE'}], total: 2, page, pageSize: 100});
    return json({items: [{employeeScheduleId: page, aestheticStoreId: 1, shiftDefinitionId: 1, externalEmployeeUserId: 10 + page, scheduleDate: '2026-08-16', status: 'SCHEDULED'}], total: 2, page, pageSize: 100});
  }) as typeof fetch;
  try {
    const [stores, shifts, schedules] = await Promise.all([
      listAllStores(context, {status: 'ACTIVE'}),
      listAllShiftDefinitions(context, {status: 'ACTIVE'}),
      listAllEmployeeSchedules(context, {status: 'SCHEDULED'})
    ]);
    assert.deepEqual(stores.items.map(item => item.aestheticStoreId), [1, 2]);
    assert.deepEqual(shifts.items.map(item => item.shiftDefinitionId), [1, 2]);
    assert.deepEqual(schedules.items.map(item => item.employeeScheduleId), [1, 2]);
    assert.deepEqual(requests.map(url => url.pathname).sort(), [
      '/api/v1/projects/12/aesthetic/employee-schedules',
      '/api/v1/projects/12/aesthetic/employee-schedules',
      '/api/v1/projects/12/aesthetic/shift-definitions',
      '/api/v1/projects/12/aesthetic/shift-definitions',
      '/api/v1/projects/12/aesthetic/stores',
      '/api/v1/projects/12/aesthetic/stores'
    ]);
    assert.ok(requests.every(url => url.searchParams.get('pageSize') === '100'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('套餐创建保持金额字符串和可编辑明细', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let captured: {path: string; body: unknown} | undefined;
  globalThis.fetch = (async (input, init) => {
    captured = {path: new URL(String(input)).pathname, body: JSON.parse(String(init?.body))};
    return json({packageId: 1, version: 1}, 201);
  }) as typeof fetch;
  try {
    await createPackageRecord(context, {packageCode: 'PKG-1', name: '焕肤疗程', price: '1680.00', status: 'ACTIVE', items: [{catalogItemId: 9, quantity: 3, unitPrice: '600.00'}]});
    assert.equal(captured?.path, '/api/v1/projects/12/aesthetic/packages');
    assert.deepEqual(captured?.body, {packageCode: 'PKG-1', name: '焕肤疗程', price: '1680.00', status: 'ACTIVE', items: [{catalogItemId: 9, quantity: 3, unitPrice: '600.00'}]});
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});
