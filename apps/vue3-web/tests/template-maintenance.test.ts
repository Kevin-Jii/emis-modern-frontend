import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTemplateMaintenanceDate,
  isTemplateMaintenanceRowEnabled,
  templateMaintenanceKey,
  withAllTemplateMaintenanceFilter
} from '../src/modules/document-center/document-template-maintenance';
import documentPlatformSource from '../src/modules/document-center/DocumentPlatformPage.vue?raw';

test('template maintenance status supports explicit and backend status values', () => {
  assert.equal(isTemplateMaintenanceRowEnabled({id: 1, code: 'a', name: 'A', status: 'DRAFT', enabled: true}), true);
  assert.equal(isTemplateMaintenanceRowEnabled({id: 2, code: 'b', name: 'B', status: 'PUBLISHED'}), true);
  assert.equal(isTemplateMaintenanceRowEnabled({id: 3, code: 'c', name: 'C', status: 'ARCHIVED'}), false);
});

test('template maintenance filters contain one stable all item', () => {
  assert.deepEqual(withAllTemplateMaintenanceFilter([
    {key: 'all', label: '所有模板'},
    {key: 'admission', label: '入院记录', count: 3}
  ], 8), [
    {key: 'all', label: '所有模板', count: 8, disabled: undefined},
    {key: 'admission', label: '入院记录', count: 3}
  ]);
});

test('template maintenance helpers retain key types and normalize ISO dates', () => {
  assert.notEqual(templateMaintenanceKey(1), templateMaintenanceKey('1'));
  assert.equal(formatTemplateMaintenanceDate('2026-07-27T12:34:56Z'), '2026-07-27 12:34');
  assert.equal(formatTemplateMaintenanceDate(), '--');
});

test('existing documents use a controlled template switch and rebuild only after confirmation', () => {
  const start = documentPlatformSource.indexOf('async function applyTemplateSelection');
  const end = documentPlatformSource.indexOf('function currentTemplateMaintenanceQuery', start);
  const source = documentPlatformSource.slice(start, end);

  assert.ok(start >= 0 && end > start);
  assert.match(source, /selectedDocumentId\.value[\s\S]*ElMessageBox\.confirm/);
  assert.match(source, /documentDraft\.contentHtml = contentFromTemplate\(item\)/);
  assert.match(source, /setContent\(documentDraft\.contentHtml, \{emitUpdate: false\}\)/);
  assert.match(source, /refreshDocumentEditorShell\(\)/);
  assert.match(documentPlatformSource, /<ElSelect :model-value="documentDraft\.templateId"[^>]*@change="applyTemplateSelection"/);
});

test('clinical documents render one composed template body inside TipTap', () => {
  const composeStart = documentPlatformSource.indexOf('function contentFromTemplate');
  const composeEnd = documentPlatformSource.indexOf('function currentTemplateMaintenanceQuery', composeStart);
  const source = documentPlatformSource.slice(composeStart, composeEnd);

  assert.ok(composeStart >= 0 && composeEnd > composeStart);
  assert.match(source, /composeDocumentTemplateBodyHtml\(/);
  assert.match(source, /isComposedDocumentTemplateHtml\(source\)/);
  assert.match(source, /upgradeLegacyWholePageDocumentHtml\(source/);
  assert.match(source, /editorShellHtml\.value = slot/);
  assert.doesNotMatch(source, /template\.bodyHtml\.replace\([^\n]*data-document-editor-slot/);
  assert.match(documentPlatformSource, /isDirty\.value = normalized\.upgraded/);
});

test('template drafts isolate margins and load the complete catalog without stale overwrites', () => {
  const catalogStart = documentPlatformSource.indexOf('async function listCompleteTemplateCatalog');
  const catalogEnd = documentPlatformSource.indexOf('async function loadDepartments', catalogStart);
  const source = documentPlatformSource.slice(catalogStart, catalogEnd);

  assert.match(documentPlatformSource, /margins: \{\.\.\.template\.margins\}/);
  assert.ok(catalogStart >= 0 && catalogEnd > catalogStart);
  assert.match(source, /for \(let pageNum = 2; pageNum <= totalPages; pageNum \+= 1\)/);
  assert.match(source, /sequence !== templateCatalogRequestSequence/);
  assert.match(source, /const pageSequence = \+\+templatePageRequestSequence/);
  assert.match(source, /pageSequence === templatePageRequestSequence/);
  assert.match(documentPlatformSource, /loadTemplates\(query, \{refreshCatalog: false\}\)/);
});
