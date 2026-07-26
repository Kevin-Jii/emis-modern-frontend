import assert from 'node:assert/strict';
import test from 'node:test';
import documentPlatformSource from '../src/modules/document-center/DocumentPlatformPage.vue?raw';

test('score import stops stale pagination and reports short histories as incomplete', () => {
  const paginationStart = documentPlatformSource.indexOf('async function listAllGradeRecords');
  const paginationEnd = documentPlatformSource.indexOf('function invalidateScoreImport', paginationStart);
  const paginationSource = documentPlatformSource.slice(paginationStart, paginationEnd);
  const openStart = documentPlatformSource.indexOf('async function openScoreImport');
  const openEnd = documentPlatformSource.indexOf('function insertScoreRecords', openStart);
  const openSource = documentPlatformSource.slice(openStart, openEnd);

  assert.ok(paginationStart >= 0 && paginationEnd > paginationStart);
  assert.match(paginationSource, /if \(!isCurrent\(\)\) return/);
  assert.match(paginationSource, /for \(let pageNum = 2;[\s\S]*if \(!isCurrent\(\)\) break/);
  assert.match(paginationSource, /rows\.length < Math\.max\(0, firstPage\.total\)/);
  assert.ok(openSource.indexOf('isScoreImportCurrent(sequence, requestContext)') < openSource.indexOf('const dictionaryPromise'));
  assert.match(openSource, /listAllGradeRecords\([\s\S]*requestContext[\s\S]*\(\) => isScoreImportCurrent\(sequence, requestContext\)/);
});

test('score and knowledge requests use one context snapshot and invalidate on API endpoint changes', () => {
  assert.match(documentPlatformSource, /function isRequestContextCurrent\(requestContext: DocumentCenterContext\)/);
  assert.match(documentPlatformSource, /watch\(\(\) => \[props\.projectId, props\.apiBaseUrl, props\.accessToken\]/);
  assert.match(documentPlatformSource, /onBeforeUnmount\(\(\) => \{\s*scoreRequestSequence \+= 1;/);
});
