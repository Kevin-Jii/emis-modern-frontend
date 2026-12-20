import type {Component} from 'vue';
import BasicDeviceManagePage from './BasicDeviceManagePage.vue';
import BasicManageDictionaryPage from '../menu-basic-manage/BasicManageDictionaryPage.vue';
import DiseaseDictionaryPage from '../knowledge-dictionary/DiseaseDictionaryPage.vue';
import MedicationManagePage from '../medication-manage/MedicationManagePage.vue';
import BasicManageBedPage from './BasicManageBedPage.vue';
import HealthEducationCatalogPage from '../health-education-catalog/HealthEducationCatalogPage.vue';
import BasicManagementUnavailablePage from './BasicManagementUnavailablePage.vue';
import DynamicFormWorkspacePage from '../dynamic-form/DynamicFormWorkspacePage.vue';
import DocumentPlatformPage from '../document-center/DocumentPlatformPage.vue';
import DocumentTemplateDesignerPage from '../document-center/DocumentTemplateDesignerPage.vue';
import {
  basicManagementEducationPaths,
  basicManagementFormPaths,
  basicManagementPrintPaths,
  basicManagementTemplateDesignerPaths,
  basicManagementTemplateManagePaths,
  unavailableBasicManagementPaths
} from './basic-management-paths';

export {basicManagementCanonicalPath} from './basic-management-paths';

const devicePaths = [
  '/basic-device-manage',
  '/basicDeviceManage',
  '/menu_manage_basic_basic_device_manage',
  '/menu-manage-basic/basic-device-manage/index.vue',
  '/views/menu-manage-basic/basic-device-manage/index.vue',
  '/src/views/menu-manage-basic/basic-device-manage/index.vue'
];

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
  ...basicManagementFormPaths.map(path => [path, DynamicFormWorkspacePage]),
  ...basicManagementTemplateManagePaths.map(path => [path, DocumentPlatformPage]),
  ...basicManagementTemplateDesignerPaths.map(path => [path, DocumentTemplateDesignerPage]),
  ...basicManagementPrintPaths.map(path => [path, DocumentPlatformPage]),
  ...basicManagementEducationPaths.map(path => [path, HealthEducationCatalogPage]),
  ...unavailableBasicManagementPaths.map(path => [path, BasicManagementUnavailablePage])
]);

export function basicManagementComponentForPath(path: string): Component | undefined {
  return basicManagementRouteEntries[path] || basicManagementRouteEntries[path.replace(/\/+$/, '')];
}
