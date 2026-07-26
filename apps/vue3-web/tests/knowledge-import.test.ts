import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getKnowledgeBaseNodes,
  listKnowledgeBaseLibraries,
  type DocumentCenterContext
} from '../src/modules/document-center/document-center-api.ts';
import knowledgeDialogSource from '../src/modules/document-center/DocumentKnowledgeImportDialog.vue?raw';
import documentPlatformSource from '../src/modules/document-center/DocumentPlatformPage.vue?raw';

const context: DocumentCenterContext = {
  apiBaseUrl: 'https://emis.example.test',
  projectId: '42',
  accessToken: 'test-token'
};

test('knowledge requests forward AbortSignal and use bounded remote search parameters', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{url: string; signal?: AbortSignal | null}> = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    requests.push({url, signal: init?.signal});
    const data = url.endsWith('/libraries')
      ? []
      : {knowledgeBase: {knowledgeBaseId: 7}, nodes: []};
    return new Response(JSON.stringify({code: 200, data}), {
      status: 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;

  try {
    const controller = new AbortController();
    await listKnowledgeBaseLibraries(context, {signal: controller.signal});
    await getKnowledgeBaseNodes(context, 7, {
      keyword: '阑尾 qwerty',
      optionLimit: 80,
      signal: controller.signal
    });

    assert.equal(requests.length, 2);
    assert.equal(requests.every(request => request.signal === controller.signal), true);
    assert.match(requests[1]!.url, /\/knowledge-base\/libraries\/7\/nodes\?/);
    assert.match(requests[1]!.url, /keyword=%E9%98%91%E5%B0%BE\+qwerty/);
    assert.match(requests[1]!.url, /optionLimit=80/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('knowledge requests reject immediately when their AbortSignal is cancelled', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((_input: string | URL | Request, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    const rejectAbort = () => reject(new DOMException('The operation was aborted', 'AbortError'));
    if (init?.signal?.aborted) rejectAbort();
    else init?.signal?.addEventListener('abort', rejectAbort, {once: true});
  })) as typeof fetch;

  try {
    const controller = new AbortController();
    const request = getKnowledgeBaseNodes(context, 7, {
      keyword: 'appendectomy',
      optionLimit: 80,
      signal: controller.signal
    });
    controller.abort();
    await assert.rejects(request, error => error instanceof DOMException && error.name === 'AbortError');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('knowledge import waits for a query and cancels surgery and disease independently', () => {
  const searchStart = documentPlatformSource.indexOf('async function searchKnowledgeContents');
  const searchEnd = documentPlatformSource.indexOf('function openKnowledgeImport', searchStart);
  const searchSource = documentPlatformSource.slice(searchStart, searchEnd);
  const openStart = searchEnd;
  const openEnd = documentPlatformSource.indexOf('function insertHtmlFragments', openStart);
  const openSource = documentPlatformSource.slice(openStart, openEnd);

  assert.ok(searchStart >= 0 && searchEnd > searchStart);
  assert.ok(searchSource.indexOf('if (!query)') < searchSource.indexOf('listKnowledgeBaseLibraries'));
  assert.doesNotMatch(openSource, /searchKnowledgeContents/);
  assert.match(documentPlatformSource, /surgeryKnowledgeAbortController/);
  assert.match(documentPlatformSource, /diseaseKnowledgeAbortController/);
  assert.match(documentPlatformSource, /@cancel-search="cancelKnowledgeSearch"/);
  assert.match(knowledgeDialogSource, /emit\('cancel-search', kind\)/);
  assert.match(knowledgeDialogSource, /if \(!keyword\)[\s\S]*emit\('search', \{kind, query: ''\}\)/);
});

test('knowledge import only inserts option rows and preserves option metadata', () => {
  const mappingStart = documentPlatformSource.indexOf('function knowledgeImportItems');
  const mappingEnd = documentPlatformSource.indexOf('function dedupeKnowledgeItems', mappingStart);
  const mappingSource = documentPlatformSource.slice(mappingStart, mappingEnd);

  assert.ok(mappingStart >= 0 && mappingEnd > mappingStart);
  assert.match(mappingSource, /const sources = options\.map/);
  assert.doesNotMatch(mappingSource, /nodeMatchesQuery/);
  assert.match(mappingSource, /data-knowledge-option-id/);
  assert.match(mappingSource, /data-knowledge-option-value/);
  assert.match(mappingSource, /source\.optionId > 0/);
  assert.equal(documentPlatformSource.includes('cm3'), true);
  assert.equal(documentPlatformSource.includes('icd[-_ ]?10'), true);
  assert.match(mappingSource, /source\.pinyinCode/);
  assert.match(mappingSource, /source\.wubiCode/);
  assert.match(documentPlatformSource, /item\.value\.trim\(\)\.toLocaleLowerCase\(\)/);
  assert.match(knowledgeDialogSource, /itemCache/);
  assert.match(knowledgeDialogSource, /selectedSurgeryIds\.value\.map/);
  assert.match(knowledgeDialogSource, /selectedDiseaseIds\.value\.map/);
});

test('knowledge import distinguishes total search failure from partial usable results', () => {
  const searchStart = documentPlatformSource.indexOf('async function searchKnowledgeContents');
  const searchEnd = documentPlatformSource.indexOf('function openKnowledgeImport', searchStart);
  const searchSource = documentPlatformSource.slice(searchStart, searchEnd);

  assert.match(searchSource, /const availableItems = dedupeKnowledgeItems\(items\)/);
  assert.match(searchSource, /failedCount === results\.length/);
  assert.match(searchSource, /知识库检索全部失败，请稍后重试/);
  assert.match(searchSource, /其他知识库未找到匹配内容/);
});
