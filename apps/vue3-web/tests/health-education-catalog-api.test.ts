import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createHealthEducationCatalogItem,
  deleteHealthEducationCatalogItem,
  listHealthEducationCatalogItems,
  updateHealthEducationCatalogItem
} from '../src/modules/health-education-catalog/health-education-catalog-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'education-token'
};

test('health education catalog list uses project maintenance REST', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {
        items: [{itemId: 9, itemNo: '00101', parentNo: '00100', itemName: '入院宣教', enableState: 1, version: 1}],
        permissions: {read: true, create: true, update: true, delete: false}
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const page = await listHealthEducationCatalogItems(context, {keyword: '入院', enableState: 1});
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/health-education\/items\?/);
    assert.match(requestUrl, /keyword=/);
    assert.equal(page.items[0]?.itemNo, '00101');
    assert.equal(page.permissions.delete, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health education catalog writes keep semantic fields and version', async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{url: string; method?: string; body?: string}> = [];
  globalThis.fetch = (async (input, init) => {
    calls.push({url: String(input), method: init?.method, body: typeof init?.body === 'string' ? init.body : undefined});
    if (init?.method === 'DELETE') {
      return new Response(null, {status: 204});
    }
    return new Response(JSON.stringify({
      code: 200,
      data: {itemId: 9, itemNo: '00101', itemName: '入院宣教', enableState: 0, version: 2}
    }), {status: init?.method === 'POST' ? 201 : 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await createHealthEducationCatalogItem(context, {
      itemNo: '00101', parentNo: '00100', itemName: '入院宣教', spellCode: 'RYXJ',
      enableState: 1, showOrder: 1, content: '介绍病区', remark: ''
    });
    await updateHealthEducationCatalogItem(context, 9, {
      itemNo: '00101', parentNo: '00100', itemName: '入院宣教', spellCode: 'RYXJ',
      enableState: 0, showOrder: 1, content: '介绍病区', remark: '', version: 1
    });
    await deleteHealthEducationCatalogItem(context, 9, 2);
    assert.match(calls[0]?.url || '', /\/health-education\/items$/);
    assert.equal(calls[0]?.method, 'POST');
    assert.match(calls[1]?.url || '', /\/health-education\/items\/9$/);
    assert.match(calls[1]?.body || '', /"version":1/);
    assert.match(calls[2]?.url || '', /\/health-education\/items\/9\?version=2$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health education catalog surfaces forbidden and conflict responses', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({
    code: 403,
    message: '没有患者列表的当前操作权限',
    errorCode: 'PERMISSION_DENIED'
  }), {status: 403, headers: {'Content-Type': 'application/json'}})) as typeof fetch;
  try {
    await assert.rejects(
      () => listHealthEducationCatalogItems(context),
      (error: unknown) => error instanceof Error && error.message.includes('权限')
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
