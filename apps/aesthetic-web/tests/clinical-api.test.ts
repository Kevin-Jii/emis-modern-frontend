import assert from 'node:assert/strict';
import test from 'node:test';
import {AestheticApiError, type AestheticApiContext} from '../src/api/aesthetic-api';
import {
  attachTreatmentFile,
  clinicalActionError,
  confirmOfflinePayment,
  correctTreatmentRecord,
  createTreatmentRecord,
  listAllOrders,
  listAllPayments,
  listAllTreatmentPlans,
  refundPayment,
  signConsent,
  signTreatmentRecord,
  transitionOrder,
  transitionTreatmentPlan,
  treatmentFilePurpose,
  uploadClinicalFile,
  type PlatformFile
} from '../src/api/clinical-api';

const context: AestheticApiContext = {apiBaseUrl: '/api', projectId: '12', accessToken: 'signed-token'};

function installWindow() {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {configurable: true, value: {location: {origin: 'http://localhost'}}});
  return () => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  };
}

test('方案和订单状态迁移携带 If-Match 版本', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; headers: Headers; body: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({
      path: new URL(String(input)).pathname,
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as unknown
    });
    return new Response(JSON.stringify({data: {version: requests.length + 4, status: 'UPDATED'}}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await transitionTreatmentPlan(context, 31, 4, 'APPROVED');
    await transitionOrder(context, 52, 8, 'CONFIRMED');
    assert.deepEqual(requests.map((request) => request.path), [
      '/api/v1/projects/12/aesthetic/treatment-plans/31/transitions',
      '/api/v1/projects/12/aesthetic/orders/52/transitions'
    ]);
    assert.deepEqual(requests.map((request) => request.headers.get('If-Match')), ['"4"', '"8"']);
    assert.deepEqual(requests.map((request) => request.body), [{status: 'APPROVED'}, {status: 'CONFIRMED'}]);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('线下支付和按支付 ID 退款保留调用方幂等凭证', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; headers: Headers}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({path: new URL(String(input)).pathname, headers: new Headers(init?.headers)});
    return new Response(JSON.stringify({data: {version: 1, status: 'CONFIRMED'}}), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await confirmOfflinePayment(context, 52, {amount: '1800.00', method: 'TRANSFER', referenceNo: 'BANK-9', note: ''}, 'payment-stable');
    await refundPayment(context, 73, {amount: '200.00', reason: '客户取消未执行项目'}, 'refund-stable');
    assert.deepEqual(requests.map((request) => request.path), [
      '/api/v1/projects/12/aesthetic/orders/52/payments/offline',
      '/api/v1/projects/12/aesthetic/payments/73/refunds'
    ]);
    assert.deepEqual(requests.map((request) => request.headers.get('Idempotency-Key')), ['payment-stable', 'refund-stable']);
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('治疗前置列表完整保留方案明细、订单明细和支付累计退款额', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: string[] = [];
  globalThis.fetch = (async (input) => {
    const target = new URL(String(input));
    requests.push(`${target.pathname}?${target.searchParams.toString()}`);
    const page = Number(target.searchParams.get('page'));
    let item: Record<string, unknown>;
    if (target.pathname.endsWith('/treatment-plans')) {
      item = {
        treatmentPlanId: 31,
        appointmentId: 81,
        customerId: 9,
        planNo: 'TP-31',
        status: 'APPROVED',
        version: 4,
        items: [{treatmentPlanItemId: 61, catalogItemId: 7, quantity: 1, unitPrice: '680.00'}]
      };
    } else if (target.pathname.endsWith('/orders')) {
      item = {
        orderId: 41,
        treatmentPlanId: 31,
        customerId: 9,
        orderNo: 'O-41',
        total: '680.00',
        paid: '680.00',
        refunded: '0.00',
        status: 'PAID',
        version: 3,
        items: [{orderItemId: 51, treatmentPlanItemId: 61, catalogItemId: 7, quantity: 1, fulfilledQuantity: '0.00', unitPrice: '680.00'}]
      };
    } else {
      item = {paymentId: 71, orderId: 41, paymentNo: 'P-71', amount: '680.00', refunded: '80.00', method: 'CASH', status: 'CONFIRMED', version: 1};
    }
    return new Response(JSON.stringify({data: {items: page === 1 ? [item] : [], total: 1, page, pageSize: 100}}), {
      status: 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;
  try {
    const [plans, orders, payments] = await Promise.all([
      listAllTreatmentPlans(context, {status: 'APPROVED'}),
      listAllOrders(context),
      listAllPayments(context)
    ]);
    assert.equal(plans.items[0]?.items[0]?.treatmentPlanItemId, 61);
    assert.equal(orders.items[0]?.items[0]?.orderItemId, 51);
    assert.equal(orders.items[0]?.items[0]?.treatmentPlanItemId, 61);
    assert.equal(payments.items[0]?.refunded, '80.00');
    assert.equal(requests.length, 3);
    assert.ok(requests.every((request) => request.includes('page=1') && request.includes('pageSize=100')));
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('治疗记录先创建再按版本签署和附加临床文件', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; headers: Headers; body: Record<string, unknown>}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({
      path: new URL(String(input)).pathname,
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>
    });
    return new Response(JSON.stringify({data: {treatmentRecordId: 91, version: requests.length, status: 'DRAFT'}}), {status: requests.length === 1 ? 201 : 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  const uploaded: PlatformFile = {
    fileId: 44,
    projectId: 12,
    originalName: 'before.jpg',
    contentType: 'image/jpeg',
    declaredSizeBytes: 10,
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    purpose: 'TREATMENT_PRE_PHOTO',
    status: 'AVAILABLE',
    version: 2
  };
  try {
    await createTreatmentRecord(context, {
      customerId: 3,
      orderId: 4,
      orderItemId: 5,
      treatmentPlanItemId: 6,
      catalogItemId: 7,
      appointmentId: 8,
      treatmentNo: 'TR-91',
      procedureName: '光电治疗',
      performedBy: 9,
      performedAt: '2026-08-16T10:00:00+08:00',
      treatmentSite: '面部',
      clinicalNotes: '参数与皮肤反应已记录'
    });
    await attachTreatmentFile(context, 91, 1, uploaded, 'BEFORE_PHOTO');
    await signTreatmentRecord(context, 91, 2, {
      signerName: '张医生',
      signerRole: 'PRACTITIONER',
      method: 'DRAWN_SIGNATURE',
      signedAt: '2026-08-16T02:20:00.000Z',
      signatureDigest: 'b'.repeat(64),
      signedContentHash: 'c'.repeat(64)
    });
    await correctTreatmentRecord(context, 91, 3, {
      reason: '复核后补充治疗参数',
      correctedNotes: '参数与皮肤反应已记录，复核值为 18J'
    });
    assert.deepEqual(requests.map((request) => request.path), [
      '/api/v1/projects/12/aesthetic/treatments',
      '/api/v1/projects/12/aesthetic/treatments/91/attachments',
      '/api/v1/projects/12/aesthetic/treatments/91/signatures',
      '/api/v1/projects/12/aesthetic/treatments/91/corrections'
    ]);
    assert.equal(requests[1]?.headers.get('If-Match'), '"1"');
    assert.equal(requests[2]?.headers.get('If-Match'), '"2"');
    assert.equal(requests[3]?.headers.get('If-Match'), '"3"');
    assert.deepEqual(requests[1]?.body, {fileId: 44, sha256: 'a'.repeat(64), purpose: 'BEFORE_PHOTO'});
    assert.deepEqual(requests[3]?.body, {reason: '复核后补充治疗参数', correctedNotes: '参数与皮肤反应已记录，复核值为 18J'});
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('同意书签署以模板版本锁和模板内容哈希固化证据', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let headers = new Headers();
  let body: Record<string, unknown> = {};
  globalThis.fetch = (async (_input, init) => {
    headers = new Headers(init?.headers);
    body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({data: {consentSignatureId: 1, version: 1, status: 'VALID'}}), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await signConsent(context, {
      consentTemplateId: 12,
      customerId: 31,
      treatmentRecordId: 91,
      fileId: 72,
      fileSha256: 'd'.repeat(64),
      templateVersion: 6,
      formData: {confirmed: true},
      formDataSha256: 'c'.repeat(64),
      evidence: {
        signerName: '客户甲',
        signerRole: 'CUSTOMER',
        method: 'DRAWN_SIGNATURE',
        signedAt: '2026-08-16T02:30:00.000Z',
        signatureDigest: 'e'.repeat(64),
        signedContentHash: 'f'.repeat(64)
      }
    });
    assert.equal(headers.get('If-Match'), '"6"');
    assert.equal((body.evidence as {signedContentHash: string}).signedContentHash, 'f'.repeat(64));
    assert.equal(body.templateVersion, 6);
    assert.deepEqual(body.formData, {confirmed: true});
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('临床文件上传依次创建意图、写入内容并完成校验', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  const requests: Array<{path: string; method: string; headers: Headers; body?: unknown}> = [];
  const completed = {
    fileId: 88,
    projectId: 12,
    originalName: 'signed.pdf',
    contentType: 'application/pdf',
    declaredSizeBytes: 7,
    sizeBytes: 7,
    sha256: '0'.repeat(64),
    purpose: 'CONSENT_DOCUMENT',
    businessType: 'CONSENT_SIGNATURE',
    businessId: '91',
    status: 'AVAILABLE',
    version: 2
  };
  globalThis.fetch = (async (input, init) => {
    const path = new URL(String(input), window.location.origin).pathname;
    requests.push({path, method: init?.method || 'GET', headers: new Headers(init?.headers), body: init?.body});
    if (path.endsWith('/upload-intents')) {
      return new Response(JSON.stringify({data: {
        file: {...completed, status: 'UPLOAD_PENDING', version: 1},
        uploadToken: 'upload-token',
        uploadUrl: '/api/v1/projects/12/files/88/content',
        completeUrl: '/api/v1/projects/12/files/88/complete'
      }}), {status: 201, headers: {'Content-Type': 'application/json'}});
    }
    return new Response(JSON.stringify({data: completed}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const file = new File(['consent'], 'signed.pdf', {type: 'application/pdf'});
    const result = await uploadClinicalFile(context, file, 'CONSENT_DOCUMENT', 'CONSENT_SIGNATURE', '91');
    assert.equal(result.fileId, 88);
    assert.deepEqual(requests.map((request) => [request.method, request.path]), [
      ['POST', '/api/v1/projects/12/files/upload-intents'],
      ['PUT', '/api/v1/projects/12/files/88/content'],
      ['POST', '/api/v1/projects/12/files/88/complete']
    ]);
    assert.equal(requests[1]?.headers.get('X-Upload-Token'), 'upload-token');
    assert.equal(requests[2]?.headers.get('X-Upload-Token'), 'upload-token');
    const intent = JSON.parse(String(requests[0]?.body)) as Record<string, unknown>;
    assert.equal(intent.purpose, 'CONSENT_DOCUMENT');
    assert.equal(intent.businessType, 'CONSENT_SIGNATURE');
    assert.equal(intent.businessId, '91');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('文件用途映射和 409 冲突提示保持业务语义', () => {
  assert.equal(treatmentFilePurpose('BEFORE_PHOTO'), 'TREATMENT_PRE_PHOTO');
  assert.equal(treatmentFilePurpose('AFTER_PHOTO'), 'TREATMENT_POST_PHOTO');
  assert.equal(treatmentFilePurpose('CLINICAL_DOCUMENT'), 'TREATMENT_DOCUMENT');
  const conflict = clinicalActionError(new AestheticApiError('conflict', 409, 'CONCURRENT_MODIFICATION'), 'fallback');
  assert.equal(conflict.conflict, true);
  assert.match(conflict.message, /刷新列表/);
  const refund = clinicalActionError(new AestheticApiError('conflict', 409, 'REFUND_EXCEEDS_PAYMENT'), 'fallback');
  assert.match(refund.message, /可退余额/);
});
