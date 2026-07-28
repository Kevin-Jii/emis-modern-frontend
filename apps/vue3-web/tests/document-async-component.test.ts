import assert from 'node:assert/strict';
import test from 'node:test';
import {shouldRetryDocumentComponentLoad} from '../src/modules/document-center/document-async-component';

test('retries transient dynamic import failures at most twice', () => {
  const error = new TypeError('Failed to fetch dynamically imported module: /DocumentPlatformPage.vue');
  assert.equal(shouldRetryDocumentComponentLoad(error, 1), true);
  assert.equal(shouldRetryDocumentComponentLoad(error, 2), true);
  assert.equal(shouldRetryDocumentComponentLoad(error, 3), false);
});

test('supports browser-specific dynamic import errors without hiding compile failures', () => {
  assert.equal(shouldRetryDocumentComponentLoad(new TypeError('Importing a module script failed.'), 1), true);
  assert.equal(shouldRetryDocumentComponentLoad(new TypeError('error loading dynamically imported module'), 1), true);
  assert.equal(shouldRetryDocumentComponentLoad(new TypeError('Load failed'), 1), true);
  assert.equal(shouldRetryDocumentComponentLoad('Load failed: network connection was lost', 1), true);
  assert.equal(shouldRetryDocumentComponentLoad(new Error('Failed to compile Vue template'), 1), false);
});
