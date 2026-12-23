const formComponentPaths = [
  'basic-manage-form/index.vue'
];

const templateManageComponentPaths = [
  'basic-manage-templates/templates-common/index.vue',
  'basic-manage-templates/templates-design/index.vue',
  'basic-manage-templates/templates-design/design-list/index.vue',
  'basic-manage-templates/templates-manage/index.vue',
  'basic-manage-templates/templates-manage/index-outside-syzyy.vue',
  'basic-manage-templates/templates-manage/index-yuhuan.vue'
];

const templateDesignerComponentPaths = [
  'basic-manage-templates/templates-design/design-editor/index.vue'
];

const printComponentPaths = [
  'basic-doc-print/index.vue'
];

const educationComponentPaths = [
  'basic-manage-education/index.vue'
];

export const unavailableBasicManagementComponentPaths = [
  'basic-database-connection/index.vue',
  'basic-manage-group/index.vue',
  'basic-manage-handover/index.vue',
  'basic-manage-import/index.vue',
  'basic-manage-impression/index.vue',
  'basic-manage-material/index.vue',
  'basic-manage-meal/index.vue',
  'basic-manage-nurse-medical/index.vue',
  'basic-manage-order/index.vue',
  'basic-manage-printer/index.vue',
  'basic-manage-rules/index.vue',
  'basic-manage-standard/index.vue',
  'documentClassification/index.vue'
];

export function aliasesForBasicManagementComponent(componentPath: string, extraPaths: string[] = []) {
  return [
    ...extraPaths,
    `/menu-manage-basic/${componentPath}`,
    `/views/menu-manage-basic/${componentPath}`,
    `/src/views/menu-manage-basic/${componentPath}`,
    `/menu-basic-manage/${componentPath}`,
    `/views/menu-basic-manage/${componentPath}`,
    `/src/views/menu-basic-manage/${componentPath}`
  ];
}

export const basicManagementFormPaths = formComponentPaths.flatMap(componentPath => aliasesForBasicManagementComponent(componentPath, [
  '/basic-manage-form',
  '/basicManageForm',
  '/menu_manage_basic_basic_manage_form',
  '/menu_basic_manage_basic_manage_form'
]));

export const basicManagementTemplateManagePaths = templateManageComponentPaths.flatMap(componentPath => aliasesForBasicManagementComponent(componentPath, [
  '/basic-manage-templates',
  '/basicManageTemplates'
]));

export const basicManagementTemplateDesignerPaths = templateDesignerComponentPaths.flatMap(componentPath => aliasesForBasicManagementComponent(componentPath, [
  '/basic-manage-templates/designer',
  '/basicManageTemplatesDesigner'
]));

export const basicManagementPrintPaths = printComponentPaths.flatMap(componentPath => aliasesForBasicManagementComponent(componentPath, [
  '/basic-doc-print',
  '/basicDocPrint',
  '/menu_manage_basic_basic_doc_print'
]));

export const basicManagementEducationPaths = educationComponentPaths.flatMap(componentPath => aliasesForBasicManagementComponent(componentPath, [
  '/basic-manage-education',
  '/basicManageEducation',
  '/menu_manage_basic_basic_manage_education',
  '/menu_basic_manage_basic_manage_education'
]));

const documentClassificationComponentPath = 'documentClassification/index.vue';
const materialManagementComponentPath = 'basic-manage-material/index.vue';
const instrumentMaintenanceComponentPath = 'basic-Instrument-maintenance/index.vue';
const instrumentNursingComponentPath = 'basic-Instrument-nursing/index.vue';

export const documentClassificationUnavailablePaths = aliasesForBasicManagementComponent(documentClassificationComponentPath, [
  '/documentClassification',
  '/document-classification',
  '/menu_manage_basic_documentclassification',
  '/menu_basic_manage_documentclassification'
]);

export const materialManagementUnavailablePaths = aliasesForBasicManagementComponent(materialManagementComponentPath, [
  '/basic-manage-material',
  '/basicManageMaterial',
  '/menu_manage_basic_basic_manage_material',
  '/menu_basic_manage_basic_manage_material'
]);

export const instrumentMaintenanceUnavailablePaths = aliasesForBasicManagementComponent(instrumentMaintenanceComponentPath, [
  '/basic-Instrument-maintenance',
  '/basicInstrumentMaintenance',
  '/menu_manage_basic_basic_instrument_maintenance',
  '/menu_basic_manage_basic_instrument_maintenance'
]);

export const instrumentNursingUnavailablePaths = aliasesForBasicManagementComponent(instrumentNursingComponentPath, [
  '/basic-Instrument-nursing',
  '/basicInstrumentNursing',
  '/menu_manage_basic_basic_instrument_nursing'
]);

const inspectItemCatalogComponentPaths = [
  'basic-manage-project/index.vue',
  'basic-manage-project/addEdit/index.vue',
  'basic-manage-project/addEditPosition/index.vue',
  'basic-manage-project/jcInspectTab/index.vue',
  'basic-manage-project/jyInspectTab/index.vue'
];

export const inspectItemCatalogUnavailablePaths = inspectItemCatalogComponentPaths.flatMap(componentPath => (
  aliasesForBasicManagementComponent(componentPath)
)).concat([
  '/basic-manage-project',
  '/basicManageProject',
  '/menu_manage_basic_basic_manage_project',
  '/menu_basic_manage_basic_manage_project',
  '/menu_manage_basic_basic_manage_project_addedit',
  '/menu_basic_manage_basic_manage_project_addedit',
  '/menu_manage_basic_basic_manage_project_addeditposition',
  '/menu_basic_manage_basic_manage_project_addeditposition',
  '/menu_manage_basic_basic_manage_project_jcinspecttab',
  '/menu_basic_manage_basic_manage_project_jcinspecttab',
  '/menu_manage_basic_basic_manage_project_jyinspecttab',
  '/menu_basic_manage_basic_manage_project_jyinspecttab'
]);

export const unavailableBasicManagementPaths = [
  ...unavailableBasicManagementComponentPaths.flatMap(componentPath => [
    `/menu-manage-basic/${componentPath}`,
    `/views/menu-manage-basic/${componentPath}`,
    `/src/views/menu-manage-basic/${componentPath}`
  ]),
  ...documentClassificationUnavailablePaths,
  ...materialManagementUnavailablePaths,
  ...instrumentMaintenanceUnavailablePaths,
  ...instrumentNursingUnavailablePaths,
  ...inspectItemCatalogUnavailablePaths
];

const canonicalPathByAlias = new Map<string, string>([
  ...basicManagementFormPaths.map(path => [path, '/basic-manage-form'] as const),
  ...basicManagementTemplateManagePaths.map(path => [path, '/basic-manage-templates'] as const),
  ...basicManagementTemplateDesignerPaths.map(path => [path, '/basic-manage-templates/designer'] as const),
  ...basicManagementPrintPaths.map(path => [path, '/basic-doc-print'] as const),
  ...basicManagementEducationPaths.map(path => [path, '/basic-manage-education'] as const)
]);

export function basicManagementCanonicalPath(path: string) {
  return canonicalPathByAlias.get(path);
}

export function isUnavailableBasicManagementPath(path: string) {
  const normalized = path.replace(/\/+$/, '') || path;
  return unavailableBasicManagementPaths.includes(path) || unavailableBasicManagementPaths.includes(normalized);
}

export function isDocumentClassificationPath(path: string) {
  return /document[-_]?classification/i.test(path);
}

export function isMaterialManagementPath(path: string) {
  return /basic[-_]?manage[-_]?material/i.test(path) || /basicManageMaterial/i.test(path);
}

export function isInstrumentMaintenancePath(path: string) {
  return /basic[-_]?instrument[-_]?maintenance/i.test(path);
}

export function isInstrumentNursingPath(path: string) {
  return /basic[-_]?instrument[-_]?nursing/i.test(path);
}

export function isInstrumentManagementPath(path: string) {
  return isInstrumentMaintenancePath(path) || isInstrumentNursingPath(path);
}

export function isInspectItemCatalogPath(path: string) {
  return /basic[-_]?manage[-_]?project/i.test(path) || /jcInspectTab|jyInspectTab/i.test(path);
}
