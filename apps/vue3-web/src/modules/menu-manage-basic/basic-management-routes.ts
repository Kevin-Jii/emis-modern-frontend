import type {Component} from 'vue';
import BasicDeviceManagePage from './BasicDeviceManagePage.vue';
import BasicManagementUnavailablePage from './BasicManagementUnavailablePage.vue';
import DynamicFormWorkspacePage from '../dynamic-form/DynamicFormWorkspacePage.vue';
import DocumentPlatformPage from '../document-center/DocumentPlatformPage.vue';
import DocumentTemplateDesignerPage from '../document-center/DocumentTemplateDesignerPage.vue';
import {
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

export const basicManagementRouteEntries: Record<string, Component> = Object.fromEntries([
  ...devicePaths.map(path => [path, BasicDeviceManagePage]),
  ...basicManagementFormPaths.map(path => [path, DynamicFormWorkspacePage]),
  ...basicManagementTemplateManagePaths.map(path => [path, DocumentPlatformPage]),
  ...basicManagementTemplateDesignerPaths.map(path => [path, DocumentTemplateDesignerPage]),
  ...basicManagementPrintPaths.map(path => [path, DocumentPlatformPage]),
  ...unavailableBasicManagementPaths.map(path => [path, BasicManagementUnavailablePage])
]);
