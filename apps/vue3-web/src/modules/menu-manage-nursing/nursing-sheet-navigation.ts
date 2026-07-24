export type NursingSheetNavigationItem = {
  key: string;
  title: string;
  path: string;
  componentKey: 'nursing-assessment' | 'nursing-records';
  iconKey: string;
  permissionModule: string;
  orderNum: number;
};

export const NURSING_MANAGEMENT_OVERVIEW_KEY = 'nursing-overview';

export const nursingSheetNavigation: NursingSheetNavigationItem[] = [
  {
    key: 'nursing-assessment',
    title: '入院护理评估',
    path: '/menu_manage_nursing_nursing_sheet_assessment',
    componentKey: 'nursing-assessment',
    iconKey: 'memo',
    permissionModule: 'NURSING_SHEET_ASSESSMENT',
    orderNum: 20
  },
  {
    key: 'nursing-records',
    title: '病情护理记录',
    path: '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet',
    componentKey: 'nursing-records',
    iconKey: 'tickets',
    permissionModule: 'NURSING_CONDITION_RECORD',
    orderNum: 30
  },
  {
    key: 'nursing-system-assessment',
    title: '系统评估',
    path: '/menu_manage_nursing_nursing_sys_assessment',
    componentKey: 'nursing-assessment',
    iconKey: 'data-analysis',
    permissionModule: 'NURSING_SYSTEM_ASSESSMENT',
    orderNum: 40
  },
  {
    key: 'nursing-handover',
    title: '交接单与告知书',
    path: '/menu_manage_nursing_nursing_sheet_handover',
    componentKey: 'nursing-records',
    iconKey: 'operation',
    permissionModule: 'NURSING_HANDOVER',
    orderNum: 50
  },
  {
    key: 'nursing-drug-registration',
    title: '毒麻药品登记',
    path: '/menu_manage_nursing_nursing_drug_registration',
    componentKey: 'nursing-records',
    iconKey: 'collection',
    permissionModule: 'NURSING_DRUG_REGISTRATION',
    orderNum: 60
  }
];

const nursingSheetMenuKeys = new Set([
  ...nursingSheetNavigation.map(item => item.key),
  'nursing-links'
]);

/** 判断应用菜单是否属于必须携带患者上下文的护理单路由。 */
export function isPatientNursingSheetMenu(menuKey: string) {
  return nursingSheetMenuKeys.has(menuKey);
}
