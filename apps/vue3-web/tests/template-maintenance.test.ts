import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTemplateMaintenanceDate,
  isTemplateMaintenanceRowEnabled,
  templateMaintenanceKey,
  withAllTemplateMaintenanceFilter
} from '../src/modules/document-center/document-template-maintenance';
import documentPlatformSource from '../src/modules/document-center/DocumentPlatformPage.vue?raw';
import documentReadonlySource from '../src/modules/document-center/DocumentReadonlyView.vue?raw';
import documentToolbarSource from '../src/modules/document-center/DocumentEditorToolbar.vue?raw';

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

test('template drawer follows the maintenance form order and guards unsaved work', () => {
  const drawerStart = documentPlatformSource.indexOf('<EmisDrawer\n      v-model="templateDrawerVisible"');
  const drawerEnd = documentPlatformSource.indexOf('</EmisDrawer>', drawerStart);
  const source = documentPlatformSource.slice(drawerStart, drawerEnd);
  const labels = ['模板编码', '模板名称', '纸张', '方向', '上边距（mm）', '右边距（mm）', '下边距（mm）', '左边距（mm）'];
  const positions = labels.map(label => source.indexOf(label));

  assert.ok(drawerStart >= 0 && drawerEnd > drawerStart);
  assert.equal(positions.every(position => position >= 0), true);
  assert.equal(positions.every((position, index) => index === 0 || position > positions[index - 1]!), true);
  assert.match(source, /:before-close="beforeCloseTemplateDrawer"/);
  assert.match(source, /:show-actions="false"/);
  assert.equal((source.match(/@click="saveCurrentTemplate"/g) || []).length, 1);
  assert.equal((source.match(/@click="printCurrentTemplate"/g) || []).length, 1);
  assert.match(documentPlatformSource, /hasUnsavedChanges = computed\(\(\) => isDirty\.value \|\| \(templateDrawerVisible\.value && templateDirty\.value\)\)/);
});

test('clinical context imports stay inside editable slots and receive unique instance ids', () => {
  const editableStart = documentPlatformSource.indexOf('function documentPositionIsEditable');
  const editableEnd = documentPlatformSource.indexOf('function closeContextMenu', editableStart);
  const menuStart = documentPlatformSource.indexOf('function openDocumentContextMenu');
  const menuEnd = documentPlatformSource.indexOf('function navigateContextMenu', menuStart);
  const importStart = documentPlatformSource.indexOf('function insertSelectedPatientData');
  const importEnd = documentPlatformSource.indexOf('function syncTemplateVisualHtml', importStart);
  const editableSource = documentPlatformSource.slice(editableStart, editableEnd);
  const menuSource = documentPlatformSource.slice(menuStart, menuEnd);
  const importSource = documentPlatformSource.slice(importStart, importEnd);

  assert.doesNotMatch(editableSource, /instance\.state\.selection/);
  assert.match(menuSource, /target\.closest\('\[data-document-protected\], \[data-document-protected-note\]'\)/);
  assert.match(menuSource, /documentPositionIsEditable\(instance, position\.pos\)/);
  assert.match(menuSource, /instance\.state\.selection instanceof NodeSelection/);
  assert.match(importSource, /documentPositionIsEditable\(instance, position\)/);
  assert.match(importSource, /id: nextProtectedImportInstanceId\(importKind\.value\)/);
  assert.match(importSource, /sourceId: item\.id/);
});

test('medical expressions are available in clinical, context-menu, and template insertion flows', () => {
  assert.match(documentToolbarSource, />恒牙牙位图<\/ElButton>/);
  assert.match(documentToolbarSource, />月经史<\/ElButton>/);
  assert.match(documentToolbarSource, /emit\('insert-permanent-dentition'\)/);
  assert.match(documentToolbarSource, /emit\('open-menstrual-history'\)/);
  assert.equal((documentPlatformSource.match(/@insert-permanent-dentition=/g) || []).length, 2);
  assert.equal((documentPlatformSource.match(/@open-menstrual-history=/g) || []).length, 2);
  assert.match(documentPlatformSource, /<MenstrualHistoryDialog[^>]*@insert="insertMenstrualHistory"/);
  assert.match(documentPlatformSource, /openPeriodontalChart\('document', 'permanent-dentition'\)/);
  assert.match(documentPlatformSource, /openMenstrualHistory\('document'\)/);
  assert.match(documentPlatformSource, /kind: isPermanentDentition \? 'permanent-dentition' : 'periodontal'/);
  assert.match(documentPlatformSource, /kind: 'menstrual-history'/);
});

test('clinical and template designers share one complete toolbar capability contract', () => {
  const firstToolbarStart = documentPlatformSource.indexOf('<DocumentEditorToolbar');
  const firstToolbarEnd = documentPlatformSource.indexOf('/>', firstToolbarStart);
  const secondToolbarStart = documentPlatformSource.indexOf('<DocumentEditorToolbar', firstToolbarEnd);
  const secondToolbarEnd = documentPlatformSource.indexOf('/>', secondToolbarStart);
  const clinicalToolbar = documentPlatformSource.slice(firstToolbarStart, firstToolbarEnd + 2);
  const templateToolbar = documentPlatformSource.slice(secondToolbarStart, secondToolbarEnd + 2);
  const capabilities = [
    ['insert-table', 'insertDocumentTable', 'insertTemplateTable'],
    ['insert-periodontal', 'openPeriodontalChartAtSelection', 'openTemplatePeriodontalChart'],
    ['insert-permanent-dentition', 'openPermanentDentitionChartAtSelection', 'openTemplatePermanentDentitionChart'],
    ['open-menstrual-history', 'openMenstrualHistoryAtSelection', 'openTemplateMenstrualHistory'],
    ['insert-date', 'insertDocumentDate', 'insertTemplateDate'],
    ['insert-qrcode', 'insertDocumentQrCode', 'insertTemplateQrCode'],
    ['insert-barcode', 'insertDocumentBarcode', 'insertTemplateBarcode'],
    ['insert-signature', 'insertDocumentSignature', 'insertTemplateSignature'],
    ['insert-textbox', 'insertDocumentTextBox', 'insertTemplateTextBox'],
    ['insert-checkbox', 'insertDocumentCheckbox', 'insertTemplateCheckbox'],
    ['insert-radio', 'insertDocumentRadio', 'insertTemplateRadio'],
    ['open-knowledge', 'openKnowledgeImport', "openKnowledgeImport('template')"],
    ['open-score', 'openScoreImport', "openScoreImport('template')"]
  ] as const;

  assert.ok(firstToolbarStart >= 0 && firstToolbarEnd > firstToolbarStart);
  assert.ok(secondToolbarStart > firstToolbarEnd && secondToolbarEnd > secondToolbarStart);
  capabilities.forEach(([eventName, clinicalHandler, templateHandler]) => {
    assert.equal(clinicalToolbar.includes(`@${eventName}="${clinicalHandler}"`), true, `clinical ${eventName}`);
    assert.equal(templateToolbar.includes(`@${eventName}="${templateHandler}"`), true, `template ${eventName}`);
  });
  assert.match(clinicalToolbar, /:can-mutate="editorCanMutate"/);
  assert.match(documentToolbarSource, /canMutate\?: boolean/);
  assert.match(documentToolbarSource, /<fieldset class="document-mutation-tools"[^>]*:disabled="mutationsDisabled"/);
  assert.doesNotMatch(templateToolbar, /v-if="templateDesignerRegion === 'body'"/);
  assert.match(documentPlatformSource, /templateDesignerRegion === 'header'[^>]*class="template-region-editor is-header"[^>]*><EditorContent[^>]*:editor="templateEditor"/);
  assert.match(documentPlatformSource, /templateDesignerRegion === 'footer'[^>]*class="template-region-editor is-footer"[^>]*><EditorContent[^>]*:editor="templateEditor"/);
  assert.match(documentPlatformSource, /templateDesignerRegion\.value === 'body'\s*\? templateEditor\.value\?\.view\.dom \|\| templateVisualHost\.value\s*: templateVisualHost\.value/);
  assert.doesNotMatch(documentPlatformSource, /document\.execCommand/);
  assert.equal((documentPlatformSource.match(/class="template-token-strip"/g) || []).length, 1);
  assert.equal(documentPlatformSource.includes('function insertToken('), false);
});

test('clinical A3 and A4 editors paginate the actual TipTap flow and allow tables to split', () => {
  const paginationStart = documentPlatformSource.indexOf('function documentPaginationHost');
  const paginationEnd = documentPlatformSource.indexOf('function scheduleDocumentPagination', paginationStart);
  const paginationSource = documentPlatformSource.slice(paginationStart, paginationEnd);

  assert.ok(paginationStart >= 0 && paginationEnd > paginationStart);
  assert.match(paginationSource, /editor\.value\?\.view\.dom/);
  assert.match(paginationSource, /editorDom\?\.isConnected \? editorDom : editorShellHost\.value/);
  assert.match(documentPlatformSource, /\.editor-template-shell :deep\(\.ProseMirror\)[^{]*\{[^}]*column-width: var\(--document-content-width\)/);
  assert.match(documentPlatformSource, /\.editor-template-shell :deep\(\.tableWrapper\)[^{]*\{[^}]*overflow: visible;[^}]*break-inside: auto/);
  assert.match(documentPlatformSource, /\.document-page-deck\.is-label \.editor-template-shell :deep\(\.tableWrapper\)[^{]*\{[^}]*overflow-x: auto/);
  assert.match(documentPlatformSource, /\.ProseMirror :where\(article, aside, blockquote, div, dl, fieldset, form, main, nav, ol, section, ul\):not\(figure \*\)[^{]*\{[^}]*height: auto !important;[^}]*overflow: visible !important/);
  assert.match(documentPlatformSource, /figure\[data-periodontal-chart\][^{]*\{[^}]*break-inside: auto !important/);
  assert.match(documentReadonlySource, /:where\(article, aside, blockquote, div, dl, fieldset, form, main, nav, ol, section, ul\):not\(figure \*\)[^{]*\{[^}]*height: auto !important;[^}]*overflow: visible !important/);
  assert.match(documentReadonlySource, /figure\[data-periodontal-chart\][^{]*\{[^}]*break-inside: auto !important/);
});
