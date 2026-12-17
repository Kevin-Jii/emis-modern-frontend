import type {ApplicationMenuConfiguration} from '../application-center-api';

export type ApplicationMenuTreeRow = ApplicationMenuConfiguration & {
  children?: ApplicationMenuTreeRow[];
};

export const menuNodeTypeOptions = [
  {label: '目录', value: 'DIRECTORY'},
  {label: '菜单页面', value: 'PAGE'}
];
export const menuEntryTypeOptions = [
  {label: '内部页面', value: 'internal'},
  {label: '外部系统', value: 'external'}
];
export const fixedPermissionOptions = [
  {label: '查询', value: 1},
  {label: '新增', value: 2},
  {label: '修改', value: 4},
  {label: '删除', value: 8},
  {label: '导出', value: 16},
  {label: '导入', value: 32}
];

export function compareMenuOrder(left: ApplicationMenuConfiguration, right: ApplicationMenuConfiguration) {
  return left.orderNum - right.orderNum || left.menuId - right.menuId;
}

export function notifyCatalogChanged() {
  window.dispatchEvent(new CustomEvent('emis:application-catalog-changed'));
}
