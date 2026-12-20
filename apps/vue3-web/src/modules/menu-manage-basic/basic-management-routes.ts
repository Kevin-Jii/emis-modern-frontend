import type {Component} from 'vue';
import BasicDeviceManagePage from './BasicDeviceManagePage.vue';
import BasicManageDictionaryPage from '../menu-basic-manage/BasicManageDictionaryPage.vue';
import DiseaseDictionaryPage from '../knowledge-dictionary/DiseaseDictionaryPage.vue';
import MedicationManagePage from '../medication-manage/MedicationManagePage.vue';
import BasicManageBedPage from './BasicManageBedPage.vue';
import BasicManagementUnavailablePage from './BasicManagementUnavailablePage.vue';

const devicePaths = [
  '/basic-device-manage',
  '/basicDeviceManage',
  '/menu_manage_basic_basic_device_manage',
  '/menu-manage-basic/basic-device-manage/index.vue',
  '/views/menu-manage-basic/basic-device-manage/index.vue',
  '/src/views/menu-manage-basic/basic-device-manage/index.vue'
];

const unavailableComponentPaths = [
  'basic-database-connection/index.vue',
  'basic-doc-print/index.vue',
  'basic-Instrument-maintenance/index.vue',
  'basic-Instrument-nursing/index.vue',
  'basic-manage-education/index.vue',
  'basic-manage-form/index.vue',
  'basic-manage-group/index.vue',
  'basic-manage-handover/index.vue',
  'basic-manage-import/index.vue',
  'basic-manage-impression/index.vue',
  'basic-manage-material/index.vue',
  'basic-manage-meal/index.vue',
  'basic-manage-nurse-medical/index.vue',
  'basic-manage-order/index.vue',
  'basic-manage-printer/index.vue',
  'basic-manage-project/index.vue',
  'basic-manage-project/addEdit/index.vue',
  'basic-manage-project/addEditPosition/index.vue',
  'basic-manage-project/jcInspectTab/index.vue',
  'basic-manage-project/jyInspectTab/index.vue',
  'basic-manage-rules/index.vue',
  'basic-manage-standard/index.vue',
  'basic-manage-templates/templates-common/index.vue',
  'basic-manage-templates/templates-design/index.vue',
  'basic-manage-templates/templates-design/design-editor/index.vue',
  'basic-manage-templates/templates-design/design-list/index.vue',
  'basic-manage-templates/templates-manage/index.vue',
  'basic-manage-templates/templates-manage/index-outside-syzyy.vue',
  'basic-manage-templates/templates-manage/index-yuhuan.vue',
  'documentClassification/index.vue'
];

const unavailablePaths = unavailableComponentPaths.flatMap(componentPath => [
  `/menu-manage-basic/${componentPath}`,
  `/views/menu-manage-basic/${componentPath}`,
  `/src/views/menu-manage-basic/${componentPath}`
]);

const bedPaths = [
  '/basic-manage-bed',
  '/menu-manage-basic/basic-manage-bed/index.vue',
  '/views/menu-manage-basic/basic-manage-bed/index.vue',
  '/src/views/menu-manage-basic/basic-manage-bed/index.vue'
];

const medicationPaths = [
  '/medications',
  '/menu-manage-basic/basic-manage-medical/index.vue',
  '/views/menu-manage-basic/basic-manage-medical/index.vue',
  '/src/views/menu-manage-basic/basic-manage-medical/index.vue'
];

const diseasePaths = [
  '/disease-dictionary',
  '/menu-manage-basic/basic-manage-disease/index.vue',
  '/views/menu-manage-basic/basic-manage-disease/index.vue',
  '/src/views/menu-manage-basic/basic-manage-disease/index.vue'
];

const dictionaryPaths = [
  '/basic-manage-dictionary',
  '/basic/manage/dictionary',
  '/menu-manage-basic/basic-manage-dictionary/index.vue',
  '/views/menu-manage-basic/basic-manage-dictionary/index.vue',
  '/src/views/menu-manage-basic/basic-manage-dictionary/index.vue',
  '/views/menu-basic-manage/basic-manage-dictionary/index.vue'
];

export const basicManagementRouteEntries: Record<string, Component> = Object.fromEntries([
  ...devicePaths.map(path => [path, BasicDeviceManagePage]),
  ...dictionaryPaths.map(path => [path, BasicManageDictionaryPage]),
  ...diseasePaths.map(path => [path, DiseaseDictionaryPage]),
  ...bedPaths.map(path => [path, BasicManageBedPage]),
  ...medicationPaths.map(path => [path, MedicationManagePage]),
  ...unavailablePaths.map(path => [path, BasicManagementUnavailablePage])
]);
