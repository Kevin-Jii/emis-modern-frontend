import assert from 'node:assert/strict';
import test from 'node:test';
import {
  listProjectDepartments,
  listTemplates,
  saveTemplate,
  type DocumentCenterContext
} from '../src/modules/document-center/document-center-api.ts';

const context: DocumentCenterContext = {
  apiBaseUrl: 'https://emis.example.test/',
  projectId: '42',
  accessToken: 'test-token'
};

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify({code: 200, data}), {
    status: 200,
    headers: {'Content-Type': 'application/json'}
  });
}

test('template maintenance list sends every filter and normalizes new metadata', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  globalThis.fetch = (async input => {
    requestedUrl = String(input);
    return jsonResponse({
      rows: [{
        id: 7,
        projectId: 42,
        code: 'OP_NOTE',
        name: '手术记录',
        description: '',
        templateType: '手术文书',
        departmentId: 9,
        departmentName: '口腔科',
        sortOrder: 12,
        enabled: false,
        protectedFields: [{key: 'diagnosis', locked: true, extensionData: {source: 'template'}}],
        version: 3,
        status: 'PUBLISHED',
        paperSize: 'A4',
        orientation: 'PORTRAIT',
        margins: null,
        headerHtml: '',
        footerHtml: '',
        bodyHtml: '<p>内容</p>',
        printCss: '',
        permissions: null,
        updatedAt: '2026-07-27T10:00:00Z',
        updatedBy: 'admin'
      }],
      total: 27,
      pageNum: 2,
      pageSize: 10
    });
  }) as typeof fetch;

  try {
    const page = await listTemplates(context, {
      keyword: ' 手术 ',
      templateType: ' 手术文书 ',
      departmentId: 9,
      enabled: false,
      status: 'PUBLISHED',
      pageNum: 2,
      pageSize: 10
    });

    const url = new URL(requestedUrl);
    assert.equal(url.pathname, '/v1/projects/42/document-center/templates');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      keyword: '手术',
      templateType: '手术文书',
      departmentId: '9',
      enabled: 'false',
      status: 'PUBLISHED',
      pageNum: '2',
      pageSize: '10'
    });
    assert.equal(page.total, 27);
    assert.deepEqual(page.rows[0]?.protectedFields, [{key: 'diagnosis', locked: true, extensionData: {source: 'template'}}]);
    assert.equal(page.rows[0]?.enabled, false);
    assert.deepEqual(page.rows[0]?.margins, {top: 16, right: 16, bottom: 16, left: 16});
    assert.deepEqual(page.rows[0]?.permissions, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('template list keeps legacy array responses and always requests pagination', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  globalThis.fetch = (async input => {
    requestedUrl = String(input);
    return jsonResponse([{
      id: 1,
      projectId: 42,
      code: 'LEGACY',
      name: '旧模板',
      description: '',
      version: 1,
      status: 'DRAFT',
      paperSize: 'A4',
      orientation: 'PORTRAIT',
      bodyHtml: '',
      printCss: '',
      headerHtml: '',
      footerHtml: '',
      updatedAt: '',
      updatedBy: ''
    }]);
  }) as typeof fetch;

  try {
    const page = await listTemplates(context);
    const url = new URL(requestedUrl);
    assert.equal(url.searchParams.get('pageNum'), '1');
    assert.equal(url.searchParams.get('pageSize'), '20');
    assert.equal(page.total, 1);
    assert.equal(page.pageNum, 1);
    assert.equal(page.pageSize, 1);
    assert.equal(page.rows[0]?.templateType, '');
    assert.equal(page.rows[0]?.departmentId, 0);
    assert.equal(page.rows[0]?.enabled, true);
    assert.deepEqual(page.rows[0]?.protectedFields, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('saveTemplate sends template maintenance metadata and open protected fields', async () => {
  const originalFetch = globalThis.fetch;
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (_input, init) => {
    requestInit = init;
    return jsonResponse({
      id: 18,
      projectId: 42,
      version: 1,
      status: 'DRAFT',
      updatedAt: '',
      updatedBy: '',
      permissions: [],
      ...JSON.parse(String(init?.body))
    });
  }) as typeof fetch;

  try {
    await saveTemplate(context, {
      code: 'ADMISSION',
      name: '入院记录',
      templateType: '住院文书',
      departmentId: 6,
      departmentName: '急诊科',
      sortOrder: 8,
      enabled: false,
      protectedFields: [{key: 'chiefComplaint', arbitraryMetadata: ['a', 1]}],
      paperSize: 'A4',
      orientation: 'PORTRAIT',
      bodyHtml: '<p>主诉</p>',
      printCss: ''
    });

    assert.equal(requestInit?.method, 'POST');
    const payload = JSON.parse(String(requestInit?.body));
    assert.equal(payload.templateType, '住院文书');
    assert.equal(payload.departmentId, 6);
    assert.equal(payload.departmentName, '急诊科');
    assert.equal(payload.sortOrder, 8);
    assert.equal(payload.enabled, false);
    assert.deepEqual(payload.protectedFields, [{key: 'chiefComplaint', arbitraryMetadata: ['a', 1]}]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('project departments normalize snake_case and camelCase admin rows', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let authorization = '';
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    authorization = new Headers(init?.headers).get('Authorization') || '';
    return jsonResponse({rows: [
      {dept_id: 3, project_id: 42, parent_id: 0, dept_name: '急诊科', dept_code: 'ER', order_num: 1, status: '0'},
      {departmentId: 4, projectId: 42, parentId: 3, departmentName: '抢救室', departmentCode: 'RESCUE', sortOrder: 2, status: 'ACTIVE'},
      {deptId: 5, projectId: 42, parentId: 3, deptName: '留观室', deptCode: 'OBS', orderNum: 3, status: '0'}
    ]});
  }) as typeof fetch;

  try {
    const departments = await listProjectDepartments(context);
    assert.equal(requestedUrl, 'https://emis.example.test/v1/admin/departments?project_id=42');
    assert.equal(authorization, 'Bearer test-token');
    assert.deepEqual(departments, [
      {departmentId: 3, projectId: 42, parentId: 0, departmentName: '急诊科', departmentCode: 'ER', orderNum: 1, status: '0'},
      {departmentId: 4, projectId: 42, parentId: 3, departmentName: '抢救室', departmentCode: 'RESCUE', orderNum: 2, status: 'ACTIVE'},
      {departmentId: 5, projectId: 42, parentId: 3, departmentName: '留观室', departmentCode: 'OBS', orderNum: 3, status: '0'}
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
