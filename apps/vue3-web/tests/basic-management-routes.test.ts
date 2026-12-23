import assert from 'node:assert/strict';
import test from 'node:test';
import {
  basicManagementCanonicalPath,
  basicManagementEducationPaths,
  basicManagementFormPaths,
  basicManagementPrintPaths,
  basicManagementTemplateDesignerPaths,
  basicManagementTemplateManagePaths,
  documentClassificationUnavailablePaths,
  inspectItemCatalogUnavailablePaths,
  instrumentMaintenanceUnavailablePaths,
  instrumentNursingUnavailablePaths,
  isDocumentClassificationPath,
  isInspectItemCatalogPath,
  isInstrumentManagementPath,
  isInstrumentMaintenancePath,
  isInstrumentNursingPath,
  isPrinterConfigurationPath,
  isUnavailableBasicManagementPath,
  printerConfigurationUnavailablePaths,
  unavailableBasicManagementPaths
} from '../src/modules/menu-manage-basic/basic-management-paths.ts';
import {viewForPath} from '../src/modules/document-center/composables/document-platform-shared.ts';

test('form, template and print aliases resolve to migrated basic management pages', () => {
  assert.equal(basicManagementCanonicalPath('/basic-manage-form'), '/basic-manage-form');
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-manage-form/index.vue'), '/basic-manage-form');
  assert.equal(basicManagementCanonicalPath('/src/views/menu-basic-manage/basic-manage-form/index.vue'), '/basic-manage-form');
  assert.ok(basicManagementFormPaths.includes('/basic-manage-form'));

  assert.equal(basicManagementCanonicalPath('/basic-manage-templates'), '/basic-manage-templates');
  assert.equal(
    basicManagementCanonicalPath('/views/menu-manage-basic/basic-manage-templates/templates-manage/index.vue'),
    '/basic-manage-templates'
  );
  assert.ok(basicManagementTemplateManagePaths.includes('/basic-manage-templates'));

  assert.equal(basicManagementCanonicalPath('/basic-manage-templates/designer'), '/basic-manage-templates/designer');
  assert.equal(
    basicManagementCanonicalPath('/menu-manage-basic/basic-manage-templates/templates-design/design-editor/index.vue'),
    '/basic-manage-templates/designer'
  );
  assert.ok(basicManagementTemplateDesignerPaths.includes('/basic-manage-templates/designer'));

  assert.equal(basicManagementCanonicalPath('/basic-doc-print'), '/basic-doc-print');
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-doc-print/index.vue'), '/basic-doc-print');
  assert.ok(basicManagementPrintPaths.includes('/basic-doc-print'));
});

test('pages without a verified backend contract stay on the migration status page', () => {
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-manage-material/index.vue'), undefined);
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-material/index.vue'));
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-printer/index.vue'));
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-form/index.vue'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-doc-print/index.vue'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-bed/index.vue'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-dictionary/index.vue'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-disease/index.vue'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-medical/index.vue'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-education/index.vue'), false);
});

test('health education catalog aliases resolve to the migrated maintenance page', () => {
  assert.equal(basicManagementCanonicalPath('/basic-manage-education'), '/basic-manage-education');
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-manage-education/index.vue'), '/basic-manage-education');
  assert.equal(basicManagementCanonicalPath('/src/views/menu-basic-manage/basic-manage-education/index.vue'), '/basic-manage-education');
  assert.ok(basicManagementEducationPaths.includes('/basic-manage-education'));
});

test('printer configuration stays blocked because there is no printer catalog contract', () => {
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-manage-printer/index.vue'), undefined);
  assert.equal(basicManagementCanonicalPath('/basic-doc-print'), '/basic-doc-print');
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-printer/index.vue'));
  assert.ok(printerConfigurationUnavailablePaths.includes('/menu-basic-manage/basic-manage-printer/index.vue'));
  assert.ok(printerConfigurationUnavailablePaths.includes('/src/views/menu-basic-manage/basic-manage-printer/index.vue'));
  assert.ok(printerConfigurationUnavailablePaths.includes('/basic-manage-printer'));
  assert.equal(unavailableBasicManagementPaths.includes('/basic-doc-print'), false);
  assert.equal(isUnavailableBasicManagementPath('/menu-basic-manage/basic-manage-printer/index.vue'), true);
  assert.equal(isPrinterConfigurationPath('/menu-manage-basic/basic-manage-printer/index.vue'), true);
  assert.equal(isPrinterConfigurationPath('/basic-doc-print'), false);
  assert.equal(isDocumentClassificationPath('/menu-manage-basic/basic-manage-printer/index.vue'), false);
  assert.notEqual(viewForPath('/basic-doc-print'), viewForPath('/basic-manage-printer'));
  assert.equal(viewForPath('/basic-doc-print'), 'rendering');
});

test('instrument maintenance and nursing stay blocked and do not reuse the device ledger', () => {
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-Instrument-maintenance/index.vue'), undefined);
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-Instrument-nursing/index.vue'), undefined);
  assert.equal(basicManagementCanonicalPath('/basic-device-manage'), undefined);
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-Instrument-maintenance/index.vue'));
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-Instrument-nursing/index.vue'));
  assert.ok(instrumentMaintenanceUnavailablePaths.includes('/menu-basic-manage/basic-Instrument-maintenance/index.vue'));
  assert.ok(instrumentMaintenanceUnavailablePaths.includes('/src/views/menu-basic-manage/basic-Instrument-maintenance/index.vue'));
  assert.ok(instrumentMaintenanceUnavailablePaths.includes('/menu_basic_manage_basic_instrument_maintenance'));
  assert.ok(instrumentNursingUnavailablePaths.includes('/views/menu-manage-basic/basic-Instrument-nursing/index.vue'));
  assert.ok(instrumentNursingUnavailablePaths.includes('/menu_manage_basic_basic_instrument_nursing'));
  assert.equal(unavailableBasicManagementPaths.includes('/basic-device-manage'), false);
  assert.equal(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-device-manage/index.vue'), false);
  assert.equal(isUnavailableBasicManagementPath('/menu-basic-manage/basic-Instrument-maintenance/index.vue'), true);
  assert.equal(isUnavailableBasicManagementPath('/menu-manage-basic/basic-Instrument-nursing/index.vue'), true);
  assert.equal(isInstrumentMaintenancePath('/menu-basic-manage/basic-Instrument-maintenance/index.vue'), true);
  assert.equal(isInstrumentNursingPath('/menu-manage-basic/basic-Instrument-nursing/index.vue'), true);
  assert.equal(isInstrumentManagementPath('/basic-device-manage'), false);
  assert.equal(isInstrumentManagementPath('/menu-manage-basic/basic-device-manage/index.vue'), false);
});

test('inspect item catalog stays blocked because patient exam results are not a project catalog', () => {
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/basic-manage-project/index.vue'), undefined);
  assert.equal(basicManagementCanonicalPath('/basic-manage-education'), '/basic-manage-education');
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/basic-manage-project/index.vue'));
  assert.ok(inspectItemCatalogUnavailablePaths.includes('/menu-basic-manage/basic-manage-project/index.vue'));
  assert.ok(inspectItemCatalogUnavailablePaths.includes('/src/views/menu-basic-manage/basic-manage-project/jcInspectTab/index.vue'));
  assert.ok(inspectItemCatalogUnavailablePaths.includes('/menu-manage-basic/basic-manage-project/jyInspectTab/index.vue'));
  assert.ok(inspectItemCatalogUnavailablePaths.includes('/menu-manage-basic/basic-manage-project/addEdit/index.vue'));
  assert.ok(inspectItemCatalogUnavailablePaths.includes('/menu-manage-basic/basic-manage-project/addEditPosition/index.vue'));
  assert.ok(inspectItemCatalogUnavailablePaths.includes('/basic-manage-project'));
  assert.equal(isUnavailableBasicManagementPath('/menu-basic-manage/basic-manage-project/index.vue'), true);
  assert.equal(isInspectItemCatalogPath('/menu-basic-manage/basic-manage-project/jcInspectTab/index.vue'), true);
  assert.equal(isInspectItemCatalogPath('/basic-manage-education'), false);
  assert.equal(isUnavailableBasicManagementPath('/patients/1/exam-results'), false);
});

test('document classification stays blocked because document center has no classification contract', () => {
  assert.equal(basicManagementCanonicalPath('/menu-manage-basic/documentClassification/index.vue'), undefined);
  assert.equal(basicManagementCanonicalPath('/basic-manage-templates'), '/basic-manage-templates');
  assert.ok(unavailableBasicManagementPaths.includes('/menu-manage-basic/documentClassification/index.vue'));
  assert.ok(documentClassificationUnavailablePaths.includes('/menu-basic-manage/documentClassification/index.vue'));
  assert.ok(documentClassificationUnavailablePaths.includes('/src/views/menu-basic-manage/documentClassification/index.vue'));
  assert.ok(documentClassificationUnavailablePaths.includes('/documentClassification'));
  assert.equal(unavailableBasicManagementPaths.includes('/basic-manage-templates'), false);
  assert.equal(isUnavailableBasicManagementPath('/menu-basic-manage/documentClassification/index.vue'), true);
  assert.equal(isDocumentClassificationPath('/menu-basic-manage/documentClassification/index.vue'), true);
  assert.equal(isUnavailableBasicManagementPath('/basic-manage-templates'), false);
  assert.equal(isDocumentClassificationPath('/basic-manage-templates'), false);
  assert.notEqual(viewForPath('/menu-manage-basic/documentClassification/index.vue'), 'templates');
});

test('document platform view follows basic management template and print paths', () => {
  assert.equal(viewForPath('/basic-manage-templates'), 'templates');
  assert.equal(viewForPath('/basic-manage-templates/designer'), 'template-designer');
  assert.equal(viewForPath('/menu-manage-basic/basic-manage-templates/templates-design/design-editor/index.vue'), 'template-designer');
  assert.equal(viewForPath('/basic-doc-print'), 'rendering');
  assert.equal(viewForPath('/documents/print-jobs'), 'rendering');
  assert.equal(viewForPath('/documents/templates'), 'templates');
});
