import {Tickets} from '@element-plus/icons-vue';
import type {ApplicationMenu, BusinessApplication} from '../../application-registry';
import {nursingManagementComponentForPath} from './nursing-management-routes';
import {nursingSheetDispositionForPath} from './nursing-sheet-contract';

function nursingHostApplication(applications: BusinessApplication[]) {
  return applications.find(application => application.menus.some(menu => (
    menu.path === '/nursingManage' || menu.id === 'nursing-overview' || menu.componentKey === 'nursing-management'
  ))) || applications.find(application => application.id === 'nurse-workstation' || application.id === 'nursing-management');
}

/** 把旧护理单路径解析成宿主可渲染的兼容菜单，专科单进入状态页而不是通用列表。 */
export function resolveNursingCompatibility(applications: BusinessApplication[], path: string) {
  const disposition = nursingSheetDispositionForPath(path);
  const component = nursingManagementComponentForPath(path);
  const application = nursingHostApplication(applications);
  if (!disposition || !component || !application) return undefined;

  const menu: ApplicationMenu = {
    id: `nursing-compat:${path}`,
    menuId: 0,
    parentMenuId: null,
    nodeType: 'PAGE',
    title: disposition.title,
    path,
    componentKey: disposition.componentKey,
    iconKey: 'tickets',
    icon: Tickets,
    component,
    permissionModule: disposition.permissionModule,
    permissionMask: 0,
    navigationVisible: false,
    patientContextRequired: disposition.patientContextRequired,
    layout: 'standard',
    external: false,
    externalConfigured: false
  };

  return {application, menu};
}
