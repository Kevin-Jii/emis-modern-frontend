import {Setting} from '@element-plus/icons-vue';
import type {ApplicationMenu, BusinessApplication} from '../../application-registry';
import {basicManagementComponentForPath} from './basic-management-routes';
import {isDocumentClassificationPath, isInspectItemCatalogPath, isPrinterConfigurationPath, isUnavailableBasicManagementPath} from './basic-management-paths';

function basicManagementHostApplication(applications: BusinessApplication[]) {
  return applications.find(application => application.menus.some(menu => (
    menu.path === '/basic-device-manage'
    || menu.path === '/basic-manage-dictionary'
    || menu.path === '/basic-manage-templates'
  ))) || applications.find(application => application.id === 'system-settings');
}

/** 把尚未接入契约的旧基础管理路径解析成迁移状态页，避免旧组件路径直接落到 404。 */
export function resolveBasicManagementCompatibility(applications: BusinessApplication[], path: string) {
  if (!isUnavailableBasicManagementPath(path)) return undefined;
  const component = basicManagementComponentForPath(path);
  const application = basicManagementHostApplication(applications);
  if (!component || !application) return undefined;

  const menu: ApplicationMenu = {
    id: `basic-management-compat:${path}`,
    menuId: 0,
    parentMenuId: null,
    nodeType: 'PAGE',
    title: isDocumentClassificationPath(path) ? '文书分类' : isPrinterConfigurationPath(path) ? '打印机配置' : isInspectItemCatalogPath(path) ? '检查检验项目' : '基础管理',
    path,
    componentKey: 'basic-management-unavailable',
    iconKey: 'setting',
    icon: Setting,
    component,
    permissionModule: 'MENU_MANAGE_BASIC',
    permissionMask: 0,
    navigationVisible: false,
    patientContextRequired: false,
    layout: 'standard',
    external: false,
    externalConfigured: false
  };

  return {application, menu};
}
