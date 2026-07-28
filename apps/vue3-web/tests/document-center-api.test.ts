import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getTemplate,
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

test('getTemplate loads one complete template by its stable id', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  globalThis.fetch = (async input => {
    requestedUrl = String(input);
    return jsonResponse({
      id: 18,
      projectId: 42,
      code: 'ADMISSION',
      name: '入院记录',
      description: '',
      version: 2,
      status: 'DRAFT',
      paperSize: 'A4',
      orientation: 'PORTRAIT',
      bodyHtml: '<p>{{document.content}}</p>',
      printCss: '',
      headerHtml: '',
      footerHtml: '',
      updatedAt: '',
      updatedBy: ''
    });
  }) as typeof fetch;

  try {
    const template = await getTemplate(context, 18);
    assert.equal(new URL(requestedUrl).pathname, '/v1/projects/42/document-center/templates/18');
    assert.equal(template.id, 18);
    assert.equal(template.code, 'ADMISSION');
    assert.deepEqual(template.margins, {top: 16, right: 16, bottom: 16, left: 16});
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

test('saveTemplate updates metadata without dropping designed template content', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestInit = init;
    return jsonResponse({
      projectId: 42,
      status: 'DRAFT',
      updatedAt: '',
      updatedBy: '',
      permissions: [],
      ...JSON.parse(String(init?.body))
    });
  }) as typeof fetch;

  try {
    await saveTemplate(context, {
      id: 18,
      version: 7,
      code: 'ADMISSION-UPDATED',
      name: '入院记录（修订）',
      paperSize: 'A4',
      orientation: 'PORTRAIT',
      margins: {top: 12, right: 14, bottom: 16, left: 18},
      protectedFields: [{id: 'fixed-title', locked: true}],
      headerHtml: '<p>院区页眉</p>',
      footerHtml: '<p>{{page.number}}</p>',
      bodyHtml: '<article>{{document.content}}</article>',
      printCss: '@page { size: A4 portrait; }'
    });

    assert.equal(new URL(requestedUrl).pathname, '/v1/projects/42/document-center/templates');
    assert.equal(requestInit?.method, 'PUT');
    const payload = JSON.parse(String(requestInit?.body));
    assert.equal(payload.id, 18);
    assert.equal(payload.version, 7);
    assert.equal(payload.bodyHtml, '<article>{{document.content}}</article>');
    assert.equal(payload.headerHtml, '<p>院区页眉</p>');
    assert.equal(payload.footerHtml, '<p>{{page.number}}</p>');
    assert.equal(payload.printCss, '@page { size: A4 portrait; }');
    assert.deepEqual(payload.protectedFields, [{id: 'fixed-title', locked: true}]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('project departments use the registration department interface and normalize its legacy fields', async () => {
  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];
  let authorization = '';
  globalThis.fetch = (async (input, init) => {
    requestedUrls.push(String(input));
    authorization = new Headers(init?.headers).get('Authorization') || '';
    return jsonResponse([
      {id: 3, comno: 'ER', comcname: '急诊科'},
      {id: 4, comno: 'RESCUE', comcname: '抢救室'},
      {id: 5, comno: 'OBS', comcname: '留观室'}
    ]);
  }) as typeof fetch;

  try {
    const departments = await listProjectDepartments(context);
    assert.deepEqual(requestedUrls, [
      'https://emis.example.test/v1/projects/42/registrations/base-org-depart-list-by-page?condition=&pageNum=1&pageSize=100'
    ]);
    assert.equal(authorization, 'Bearer test-token');
    assert.deepEqual(departments, [
      {departmentId: 3, projectId: 42, parentId: 0, departmentName: '急诊科', departmentCode: 'ER', orderNum: 1, status: '0'},
      {departmentId: 4, projectId: 42, parentId: 0, departmentName: '抢救室', departmentCode: 'RESCUE', orderNum: 2, status: '0'},
      {departmentId: 5, projectId: 42, parentId: 0, departmentName: '留观室', departmentCode: 'OBS', orderNum: 3, status: '0'}
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('project departments collect every interface page without duplicating department ids', async () => {
  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];
  globalThis.fetch = (async input => {
    const url = new URL(String(input));
    requestedUrls.push(url.toString());
    const pageNum = Number(url.searchParams.get('pageNum'));
    const rows = pageNum === 1
      ? Array.from({length: 100}, (_, index) => ({id: index + 1, comno: `D${index + 1}`, comcname: `科室 ${index + 1}`}))
      : [{id: 100, comno: 'D100', comcname: '科室 100'}, {id: 101, comno: 'D101', comcname: '科室 101'}];
    return jsonResponse(rows);
  }) as typeof fetch;

  try {
    const departments = await listProjectDepartments(context);
    assert.equal(requestedUrls.length, 2);
    assert.match(requestedUrls[1] || '', /pageNum=2/);
    assert.equal(departments.length, 101);
    assert.equal(departments.at(-1)?.departmentName, '科室 101');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
