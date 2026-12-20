import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createKnowledgeBaseLibrary,
  loadKnowledgeBaseWorkspace,
  saveDepartmentKnowledgeBaseIds
} from '../src/modules/knowledge-base-manage/knowledge-base-manage-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'knowledge-token'
};

test('knowledge base workspace loads libraries departments and permissions', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {
        libraries: [{knowledgeBaseId: 9, code: 'VITAL', name: '生命体征', status: '0', version: 2}],
        departments: [{deptId: 4, deptName: '急诊科', deptCode: 'EK'}],
        dictionaryTypes: ['SEX'],
        permissions: {read: true, create: true, update: true, delete: false}
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const workspace = await loadKnowledgeBaseWorkspace(context);
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/knowledge-base\/management$/);
    assert.equal(workspace.libraries[0]?.code, 'VITAL');
    assert.equal(workspace.departments[0]?.deptId, 4);
    assert.equal(workspace.permissions.delete, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('knowledge base library create posts code and name', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {knowledgeBaseId: 11, code: 'EXAM', name: '体格检查', version: 1}
    }), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await createKnowledgeBaseLibrary(context, {
      code: 'EXAM',
      name: '体格检查',
      description: '检查项',
      orderNum: 3,
      status: '0'
    });
    assert.match(requestUrl, /\/knowledge-base\/management\/libraries$/);
    assert.match(requestBody, /"code":"EXAM"/);
    assert.match(requestBody, /"name":"体格检查"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('department knowledge base grants save selected ids', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {departmentId: 4, knowledgeBaseIds: [9, 10]}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await saveDepartmentKnowledgeBaseIds(context, 4, [9, 10]);
    assert.match(requestUrl, /\/departments\/4\/permissions$/);
    assert.match(requestBody, /"knowledgeBaseIds":\[9,10\]/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
