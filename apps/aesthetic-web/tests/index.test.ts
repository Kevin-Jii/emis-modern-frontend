import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import {aestheticMenus} from '../src/navigation';
import {
  AestheticApiError,
  AestheticImportFileError,
  approveDailyCloseReopen,
  commitImport,
  completeConsultation,
  createAppointment,
  createCustomer,
  fetchAestheticBootstrap,
  fetchDailyClose,
  formatMoney,
  listAllAppointments,
  listAllCustomers,
  listAllConsultations,
  listAllDailyCloseReopenRequests,
  listAppointments,
  listCashierOrders,
  listCatalogItems,
  listEligibleConsultationAppointments,
  listFollowups,
  parseAestheticImportFile,
  previewImport,
  projectAestheticUrl,
  refundCashierOrder,
  requestDailyCloseReopen,
  settleCashierOrder,
  type AestheticApiContext
} from '../src/api/aesthetic-api';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime, shanghaiMonthRange} from '../src/business-date';
import {createRouterAfterProjectAuth} from '../src/router-bootstrap';

const context: AestheticApiContext = {apiBaseUrl: '/api', projectId: '12', accessToken: 'signed-token'};

test('创建预约透传本次服务门店和资源组合', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let body: Record<string, unknown> = {};
  globalThis.fetch = (async (_input, init) => {
    body = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({data: {appointmentId: 1, ...body, status: 'REQUESTED', version: 1}}), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await createAppointment(context, {
      appointmentNo: 'APP-001', customerId: 8, serviceStoreId: 3, appointmentType: 'CONSULTATION',
      scheduledStart: '2026-08-16T01:00:00Z', scheduledEnd: '2026-08-16T01:30:00Z',
      consultantUserId: 20, departmentId: 30, resourceIds: [40, 41]
    });
    assert.equal(body.serviceStoreId, 3);
    assert.deepEqual(body.resourceIds, [40, 41]);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

async function workbookFile(sheetName: string, configure: (worksheet: ExcelJS.Worksheet) => void) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);
  configure(worksheet);
  const buffer = await workbook.xlsx.writeBuffer();
  return new File([new Uint8Array(buffer)], 'migration.xlsx', {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

function installWindow() {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {configurable: true, value: {location: {origin: 'http://localhost'}}});
  return () => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  };
}

test('项目级 API 地址固定进入 aesthetic 服务边界', () => {
  assert.equal(projectAestheticUrl(context, '/customers'), '/api/v1/projects/12/aesthetic/customers');
  assert.throws(
    () => projectAestheticUrl({...context, projectId: ''}, '/customers'),
    (error) => error instanceof AestheticApiError && error.errorCode === 'PROJECT_REQUIRED'
  );
});

test('项目认证必须在路由读取初始 URL 前完成', () => {
  const calls: string[] = [];
  const router = createRouterAfterProjectAuth(
    () => calls.push('auth'),
    () => {
      calls.push('router');
      return {ready: true};
    }
  );
  assert.deepEqual(calls, ['auth', 'router']);
  assert.deepEqual(router, {ready: true});
});

test('日结查询显式请求服务端以 200 空态表达尚未日结', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let capturedUrl = new URL('http://localhost');
  globalThis.fetch = (async (input) => {
    capturedUrl = new URL(String(input));
    return new Response(JSON.stringify({data: null}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    assert.equal(await fetchDailyClose(context, '2026-08-16'), null);
    assert.equal(capturedUrl.pathname, '/api/v1/projects/12/aesthetic/daily-closes/2026-08-16');
    assert.equal(capturedUrl.searchParams.get('allowMissing'), 'true');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('日结查询不会吞掉服务端其他 404 或错误', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  globalThis.fetch = (async () => new Response(JSON.stringify({error: {code: 'PROJECT_NOT_FOUND', message: '项目不存在'}}), {
    status: 404,
    headers: {'Content-Type': 'application/json'}
  })) as typeof fetch;
  try {
    await assert.rejects(
      fetchDailyClose(context, '2026-08-16'),
      (error) => error instanceof AestheticApiError && error.status === 404 && error.errorCode === 'PROJECT_NOT_FOUND'
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('业务日期固定按 Asia/Shanghai 计算', () => {
  assert.equal(shanghaiBusinessDate(new Date('2026-08-15T16:30:00.000Z')), '2026-08-16');
  assert.deepEqual(shanghaiMonthRange(new Date('2026-01-31T16:30:00.000Z')), {startDate: '2026-02-01', endDate: '2026-02-28'});
  assert.equal(shanghaiDateTime('2026-08-16 09:30:00'), '2026-08-16T09:30:00+08:00');
  assert.equal(shanghaiDateTime('2026-08-16T01:30:00Z'), '2026-08-16T01:30:00Z');
  assert.equal(shanghaiDateTime('2026-08-16T09:30:00+08:00'), '2026-08-16T09:30:00+08:00');
  assert.equal(shanghaiLocalDateTime('2026-08-16T01:30:00Z'), '2026-08-16 09:30:00');
});

test('Excel 导入按类型读取指定工作表并稳定转换日期', async () => {
  const file = await workbookFile('客户', worksheet => {
    worksheet.addRow(['customer_no', 'birth_date', 'last_visit_at', 'opening_amount']);
    worksheet.addRow(['C001', new Date('2026-08-16T00:00:00.000Z'), new Date('2026-08-16T09:30:00.000Z'), 1280.5]);
    worksheet.addRow([]);
    worksheet.addRow(['C002', new Date('2026-08-17T00:00:00.000Z'), null, 0]);
    worksheet.getColumn(2).numFmt = 'yyyy-mm-dd';
    worksheet.getColumn(3).numFmt = 'yyyy-mm-dd hh:mm:ss';
  });
  const rows = await parseAestheticImportFile(file, 'CUSTOMERS');
  assert.deepEqual(rows, [
    {rowNumber: 2, data: {customer_no: 'C001', birth_date: '2026-08-16', last_visit_at: '2026-08-16 09:30:00', opening_amount: 1280.5}},
    {rowNumber: 4, data: {customer_no: 'C002', birth_date: '2026-08-17', last_visit_at: null, opening_amount: 0}}
  ]);
});

test('Excel 导入拒绝缺少目标工作表', async () => {
  const file = await workbookFile('服务项目', worksheet => {
    worksheet.addRow(['item_code']);
    worksheet.addRow(['ITEM-1']);
  });
  await assert.rejects(
    parseAestheticImportFile(file, 'CUSTOMERS'),
    (error) => error instanceof AestheticImportFileError && error.errorCode === 'MISSING_WORKSHEET'
  );
});

test('CSV 导入支持引号字段并拒绝异常表头和空数据', async () => {
  const valid = new File(['customer_no,full_name\r\nC001,"张,女士"\r\n\r\n'], 'customers.csv', {type: 'text/csv'});
  assert.deepEqual(await parseAestheticImportFile(valid, 'CUSTOMERS'), [
    {rowNumber: 2, data: {customer_no: 'C001', full_name: '张,女士'}}
  ]);
  const invalidHeader = new File(['Customer No,mobile\nC001,13800000000'], 'customers.csv', {type: 'text/csv'});
  await assert.rejects(
    parseAestheticImportFile(invalidHeader, 'CUSTOMERS'),
    (error) => error instanceof AestheticImportFileError && error.errorCode === 'INVALID_HEADER'
  );
  const empty = new File(['customer_no,mobile\n'], 'customers.csv', {type: 'text/csv'});
  await assert.rejects(
    parseAestheticImportFile(empty, 'CUSTOMERS'),
    (error) => error instanceof AestheticImportFileError && error.errorCode === 'EMPTY_IMPORT_DATA'
  );
});

test('导入预检请求必须携带解析后的逐行数据', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let requestBody: Record<string, unknown> = {};
  globalThis.fetch = (async (_input, init) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({data: {importJobId: 9, importType: 'CUSTOMERS', fileName: 'customers.xlsx', totalRows: 1, succeededRows: 1, failedRows: 0, status: 'PENDING', version: 1}}), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const rows = [{rowNumber: 2, data: {customer_no: 'C001'}}];
    await previewImport(context, {importType: 'CUSTOMERS', fileId: 17, fileName: 'customers.xlsx', sha256: 'a'.repeat(64), rows});
    assert.deepEqual(requestBody.rows, rows);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
  assert.throws(
    () => previewImport(context, {importType: 'CUSTOMERS', fileId: 17, fileName: 'customers.xlsx', sha256: 'a'.repeat(64), rows: []}),
    (error) => error instanceof AestheticImportFileError && error.errorCode === 'EMPTY_IMPORT_DATA'
  );
});

test('列表优先读取 items/page 并发送 page/pageSize', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let capturedUrl = new URL('http://localhost');
  globalThis.fetch = (async (input) => {
    capturedUrl = new URL(String(input));
    return new Response(JSON.stringify({data: {
      items: [{appointmentId: 7, appointmentNo: 'A7', customerId: 2, customerName: '测试客户', appointmentType: 'CONSULTATION', scheduledStart: '2026-08-16T09:00:00Z', scheduledEnd: '2026-08-16T09:30:00Z', providerName: '', status: 'REQUESTED'}],
      rows: [{appointmentId: 99}],
      total: 1,
      page: 2,
      pageSize: 50,
      permissions: {query: true}
    }}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const result = await listAppointments(context, {startDate: '2026-08-01', endDate: '2026-08-31', page: 2, pageSize: 50});
    assert.equal(result.items[0]?.appointmentId, 7);
    assert.equal(result.page, 2);
    assert.equal(result.permissions.query, true);
    assert.equal(capturedUrl.searchParams.get('page'), '2');
    assert.equal(capturedUrl.searchParams.get('pageSize'), '50');
    assert.equal(capturedUrl.searchParams.has('pageNum'), false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('预约月历自动聚合全部分页并保留日期筛选', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    const page = Number(url.searchParams.get('page'));
    return new Response(JSON.stringify({data: {
      items: [{appointmentId: page, appointmentNo: `A${page}`, customerId: page, scheduledStart: '2026-08-16T01:00:00Z', scheduledEnd: '2026-08-16T02:00:00Z', status: 'REQUESTED', version: 1}],
      total: 2,
      page,
      pageSize: 100
    }}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const result = await listAllAppointments(context, {startDate: '2026-08-01', endDate: '2026-08-31', status: 'CONFIRMED'});
    assert.deepEqual(result.items.map(item => item.appointmentId), [1, 2]);
    assert.deepEqual(requests.map(url => url.searchParams.get('page')), ['1', '2']);
    assert.ok(requests.every(url => url.searchParams.get('pageSize') === '100'));
    assert.ok(requests.every(url => url.searchParams.get('startDate') === '2026-08-01'));
    assert.ok(requests.every(url => url.searchParams.get('endDate') === '2026-08-31'));
    assert.ok(requests.every(url => url.searchParams.get('status') === 'CONFIRMED'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('客户选择器自动聚合全部有效客户', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    const page = Number(url.searchParams.get('page'));
    return new Response(JSON.stringify({data: {
      items: [{customerId: page, customerNo: `C${page}`, fullName: `客户${page}`, mobile: '138****0000', gender: '', source: '', status: 'ACTIVE', version: 1}],
      total: 2,
      page,
      pageSize: 100
    }}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const result = await listAllCustomers(context, {status: 'ACTIVE'});
    assert.deepEqual(result.items.map(item => item.customerId), [1, 2]);
    assert.deepEqual(requests.map(url => url.searchParams.get('page')), ['1', '2']);
    assert.ok(requests.every(url => url.searchParams.get('status') === 'ACTIVE'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('咨询候选自动聚合全部分页，完成动作携带版本并固定目标状态', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{url: URL; method: string; headers: Headers; body?: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input));
    requests.push({url, method: init?.method || 'GET', headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) : undefined});
    if (url.pathname.endsWith('/transitions')) {
      return new Response(JSON.stringify({data: {consultationId: 7, status: 'COMPLETED', version: 4}}), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    const page = Number(url.searchParams.get('page'));
    return new Response(JSON.stringify({data: {
      items: [{consultationId: page, consultationNo: `C${page}`, customerId: page, appointmentId: page, consultantUserId: 10 + page, status: 'DRAFT', version: 1}],
      total: 2,
      page,
      pageSize: 100
    }}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const result = await listAllConsultations(context);
    await completeConsultation(context, 7, 3);
    assert.deepEqual(result.items.map(item => item.consultationId), [1, 2]);
    assert.deepEqual(requests.slice(0, 2).map(request => request.url.searchParams.get('page')), ['1', '2']);
    const transition = requests[2];
    assert.equal(transition?.url.pathname, '/api/v1/projects/12/aesthetic/consultations/7/transitions');
    assert.equal(transition?.method, 'POST');
    assert.equal(transition?.headers.get('If-Match'), '"3"');
    assert.deepEqual(transition?.body, {status: 'COMPLETED'});
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('咨询预约候选仅保留映射完整且未关联的数据', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    if (url.pathname.endsWith('/consultations')) {
      return new Response(JSON.stringify({data: {items: [{consultationId: 9, appointmentId: 1, status: 'DRAFT'}], total: 1, page: 1, pageSize: 100}}), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    if (url.searchParams.get('status') === 'ARRIVED') {
      return new Response(JSON.stringify({data: {items: [
        {appointmentId: 1, appointmentNo: 'A1', customerId: 1, consultantUserId: 11, departmentId: 21, scheduledStart: '2026-08-16T01:00:00Z', scheduledEnd: '2026-08-16T02:00:00Z', status: 'ARRIVED'},
        {appointmentId: 3, appointmentNo: 'A3', customerId: 3, consultantUserId: 13, departmentId: 0, scheduledStart: '2026-08-16T03:00:00Z', scheduledEnd: '2026-08-16T04:00:00Z', status: 'ARRIVED'}
      ], total: 2, page: 1, pageSize: 100}}), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    return new Response(JSON.stringify({data: {items: [
      {appointmentId: 2, appointmentNo: 'A2', customerId: 2, consultantUserId: 12, departmentId: 22, scheduledStart: '2026-08-16T02:00:00Z', scheduledEnd: '2026-08-16T03:00:00Z', status: 'IN_SERVICE'}
    ], total: 1, page: 1, pageSize: 100}}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const result = await listEligibleConsultationAppointments(context);
    assert.deepEqual(result.map(item => item.appointmentId), [2]);
    assert.deepEqual(
      requests.filter(url => url.pathname.endsWith('/appointments')).map(url => url.searchParams.get('status')).sort(),
      ['ARRIVED', 'IN_SERVICE']
    );
    assert.equal(requests.filter(url => url.pathname.endsWith('/consultations')).length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('API 客户端发送 Bearer 和 JSON 业务数据', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{url: URL; method: string; authorization: string; body?: unknown}> = [];
  const responses = [
    {projectId: 12, service: 'aesthetic', modules: []},
    {customerId: 9, customerNo: 'C0009', fullName: '测试客户', mobile: '13800000000', gender: '', source: 'ONLINE', status: 'ACTIVE'}
  ];
  globalThis.fetch = (async (input, init) => {
    const headers = new Headers(init?.headers);
    requests.push({url: new URL(String(input)), method: init?.method || 'GET', authorization: headers.get('Authorization') || '', body: init?.body ? JSON.parse(String(init.body)) as unknown : undefined});
    return new Response(JSON.stringify({data: responses[requests.length - 1]}), {status: requests.length === 2 ? 201 : 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await fetchAestheticBootstrap(context);
    await createCustomer(context, {customerNo: 'C0009', fullName: '测试客户', mobile: '13800000000', gender: '', source: 'ONLINE', status: 'ACTIVE'});
    assert.deepEqual(requests.map(request => request.url.pathname), [
      '/api/v1/projects/12/aesthetic/bootstrap',
      '/api/v1/projects/12/aesthetic/customers'
    ]);
    assert.ok(requests.every(request => request.authorization === 'Bearer signed-token'));
    assert.equal((requests[1]?.body as {fullName: string}).fullName, '测试客户');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('金额保持两位小数字符串，资金与导入提交发送幂等头', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{url: URL; headers: Headers; body?: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({url: new URL(String(input)), headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) as unknown : undefined});
    return new Response(JSON.stringify({data: {}}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await settleCashierOrder(context, 21, {amount: '100.00', method: 'CASH'}, 'payment-fixed');
    await refundCashierOrder(context, 33, {amount: '20.00', reason: '重复收费'}, 'refund-fixed');
    await commitImport(context, 45, 3, 'import-fixed');
    assert.deepEqual(requests.map(request => request.url.pathname), [
      '/api/v1/projects/12/aesthetic/orders/21/payments/offline',
      '/api/v1/projects/12/aesthetic/payments/33/refunds',
      '/api/v1/projects/12/aesthetic/imports/45/commit'
    ]);
    assert.deepEqual(requests.map(request => request.headers.get('Idempotency-Key')), ['payment-fixed', 'refund-fixed', 'import-fixed']);
    assert.equal(requests[2]?.headers.get('If-Match'), '"3"');
    assert.equal(typeof (requests[0]?.body as {amount: unknown}).amount, 'string');
    assert.equal(formatMoney('100.00'), '¥100.00');
    assert.equal(formatMoney('100' as string), '—');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('日结重开申请和审批保留原因与乐观锁版本', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{url: URL; headers: Headers; body?: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({url: new URL(String(input)), headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) as unknown : undefined});
    return new Response(JSON.stringify({data: {reopenRequestId: 81, dailyClosureId: 9, reason: '补录退款', status: 'PENDING', requestedBy: 7, requestedAt: '2026-08-16T10:00:00Z', version: 1}}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await requestDailyCloseReopen(context, 9, '补录退款');
    await approveDailyCloseReopen(context, 81, 3, '财务负责人复核通过');
    assert.deepEqual(requests.map(request => request.url.pathname), [
      '/api/v1/projects/12/aesthetic/daily-closes/9/reopen-requests',
      '/api/v1/projects/12/aesthetic/daily-closes/reopen-requests/81/approve'
    ]);
    assert.equal((requests[0]?.body as {reason: string}).reason, '补录退款');
    assert.equal((requests[1]?.body as {reason: string}).reason, '财务负责人复核通过');
    assert.equal(requests[1]?.headers.get('If-Match'), '"3"');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('日结重开待审批列表自动聚合分页并返回 Approve 权限', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: URL[] = [];
  globalThis.fetch = (async (input) => {
    const target = new URL(String(input));
    requests.push(target);
    const page = Number(target.searchParams.get('page'));
    const count = page === 1 ? 100 : 1;
    const offset = page === 1 ? 0 : 100;
    const items = Array.from({length: count}, (_, index) => ({
      reopenRequestId: offset + index + 1,
      dailyClosureId: offset + index + 11,
      businessDate: '2026-08-16',
      reason: '补录退款',
      status: 'PENDING',
      requestedBy: 7,
      requestedAt: '2026-08-16T10:00:00Z',
      version: 1
    }));
    return new Response(JSON.stringify({data: {
      items,
      total: 101,
      page,
      pageSize: 100,
      permissions: {query: true, create: false, update: false, delete: false, export: false, import: false, approve: true}
    }}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const result = await listAllDailyCloseReopenRequests(context, {status: 'PENDING'});
    assert.equal(result.items.length, 101);
    assert.equal(result.permissions.approve, true);
    assert.deepEqual(requests.map(request => request.pathname), [
      '/api/v1/projects/12/aesthetic/daily-close-reopen-requests',
      '/api/v1/projects/12/aesthetic/daily-close-reopen-requests'
    ]);
    assert.deepEqual(requests.map(request => request.searchParams.get('page')), ['1', '2']);
    assert.ok(requests.every(request => request.searchParams.get('status') === 'PENDING' && request.searchParams.get('pageSize') === '100'));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('列表请求只使用冻结资源路径', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const paths: string[] = [];
  globalThis.fetch = (async (input) => {
    paths.push(new URL(String(input)).pathname);
    return new Response(JSON.stringify({data: {items: [], total: 0, page: 1, pageSize: 20}}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await listCashierOrders(context, {page: 1, pageSize: 20});
    await listFollowups(context, {page: 1, pageSize: 20});
    await listCatalogItems(context, {resourceType: 'TREATMENT_ITEM', page: 1, pageSize: 20});
    await listCatalogItems(context, {resourceType: 'PACKAGE', page: 1, pageSize: 20});
    await listCatalogItems(context, {resourceType: 'ROOM', page: 1, pageSize: 20});
    assert.deepEqual(paths, [
      '/api/v1/projects/12/aesthetic/orders',
      '/api/v1/projects/12/aesthetic/followups',
      '/api/v1/projects/12/aesthetic/catalog',
      '/api/v1/projects/12/aesthetic/packages',
      '/api/v1/projects/12/aesthetic/resources'
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('错误信封保留 HTTP 状态和服务错误码', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  globalThis.fetch = (async () => new Response(JSON.stringify({error: {code: 'PROJECT_ACCESS_DENIED', message: '无权访问该项目'}}), {status: 403, headers: {'Content-Type': 'application/json'}})) as typeof fetch;
  try {
    await assert.rejects(fetchAestheticBootstrap(context), (error) => error instanceof AestheticApiError && error.status === 403 && error.errorCode === 'PROJECT_ACCESS_DENIED');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('导航按七条业务主线覆盖全部已交付页面', () => {
  assert.deepEqual(aestheticMenus.map(menu => menu.name), ['客户运营', '预约与排班', '机构与门店', '医疗管理', '交易与财务', '经营分析', '数据与配置']);
  const leafPaths = aestheticMenus.flatMap(menu => menu.children?.map(child => child.path) || [menu.path]);
  assert.deepEqual(leafPaths, [
    '/aesthetic/customers',
    '/aesthetic/customer-relations',
    '/aesthetic/steward-workbench',
    '/aesthetic/receptions',
    '/aesthetic/consultations',
    '/aesthetic/follow-ups',
    '/aesthetic/appointments',
    '/aesthetic/scheduling',
    '/aesthetic/catalogs',
    '/aesthetic/organizations',
    '/aesthetic/stores',
    '/aesthetic/departments',
    '/aesthetic/employees',
    '/aesthetic/platform-organizations',
    '/aesthetic/treatment-plans',
    '/aesthetic/treatments',
    '/aesthetic/consents',
    '/aesthetic/orders',
    '/aesthetic/cashier',
    '/aesthetic/daily-close',
    '/aesthetic/dashboard',
    '/aesthetic/reports',
    '/aesthetic/imports'
  ]);
  assert.equal(new Set(leafPaths).size, leafPaths.length);
  assert.ok(aestheticMenus.every(menu => String(menu.meta?.icon || '').length > 0));
});
