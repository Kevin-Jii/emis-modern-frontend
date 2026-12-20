import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createKnowledgeDictionaryEntry,
  listKnowledgeDictionary,
  updateKnowledgeDictionaryEntry
} from '../src/modules/knowledge-dictionary/knowledge-dictionary-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'dictionary-token'
};

test('disease dictionary list uses project REST and keeps filters', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {
        entries: [{entryId: 11, code: 'A00.001', name: '霍乱', orderNum: 1, status: '0', version: 1}],
        page: 1,
        pageSize: 20,
        total: 1,
        permissions: {read: true, create: true, update: true, delete: false}
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const page = await listKnowledgeDictionary(context, 'disease', {
      keyword: '霍乱',
      status: '0',
      page: 1,
      pageSize: 20
    });
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/disease-dictionary\?/);
    assert.match(requestUrl, /keyword=/);
    assert.equal(page.entries[0]?.code, 'A00.001');
    assert.equal(page.permissions.delete, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('surgery dictionary update keeps entry id and version', async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input, init) => {
    calls.push(`${init?.method || 'GET'} ${String(input)}`);
    return new Response(JSON.stringify({
      code: 200,
      data: {entryId: 8, code: '47.0900', name: '阑尾切除', version: 2, status: '0', orderNum: 1}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await createKnowledgeDictionaryEntry(context, 'surgery', {
      code: '47.0900',
      name: '阑尾切除',
      pinyinCode: '',
      wubiCode: '',
      comment: '',
      orderNum: 1,
      status: '0'
    });
    await updateKnowledgeDictionaryEntry(context, 'surgery', 8, {
      code: '47.0900',
      name: '阑尾切除术',
      pinyinCode: '',
      wubiCode: '',
      comment: '',
      orderNum: 1,
      status: '0',
      version: 1
    });
    assert.match(calls[0] || '', /POST .*\/surgery-dictionary$/);
    assert.match(calls[1] || '', /PUT .*\/surgery-dictionary\/8$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
