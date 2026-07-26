import type {AuthUser} from '@emis/shared-store';

export const APPLICATION_RUNTIME_CONTRACT_VERSION = '2.0.0' as const;

export type BusinessApplicationProps = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

export type DoctorWorkstationApiContract = {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  purpose: string;
  permissionModule?: string;
};

export type DoctorWorkstationPageContract = {
  key: 'doctor-orders' | 'doctor-order-revocations' | 'doctor-fee-cancellations';
  title: string;
  routePath: string;
  componentPath: string;
  legacyRouteName: string;
  permissionModule: 'DOCTOR_ORDER' | 'DOCTOR_ORDER_REVOCATION' | 'DOCTOR_FEE_CANCELLATION';
  resource: 'orders' | 'charges';
};

export const DOCTOR_WORKSTATION_APPLICATION = {
  applicationCode: 'doctor-workstation',
  moduleCode: 'menu_workstation_doctor',
  title: '医生工作站',
  sourcePrefix: 'menu-workstation-doctor',
  tableName: 'nurse_workstation_records',
  availability: 'READY'
} as const;

export const DOCTOR_ORDER_ENTRY_ROUTE = {
  key: 'doctor-order-entry',
  title: '开设医嘱',
  routePath: '/doctor/order-entry',
  legacyRoutePath: '/doctorAdviceTab',
  componentKey: 'doctor-order-entry',
  permissionModule: 'DOCTOR_ORDER'
} as const;

export const doctorWorkstationPageContracts: DoctorWorkstationPageContract[] = [
  {
    key: 'doctor-orders', title: '医嘱管理', routePath: '/doctor/orders',
    componentPath: 'views/menu-workstation-doctor/doctor-advice-manage/index.vue',
    legacyRouteName: 'menu_workstation_doctor_doctor_advice_manage',
    permissionModule: 'DOCTOR_ORDER', resource: 'orders'
  },
  {
    key: 'doctor-order-revocations', title: '医嘱撤销', routePath: '/doctor/order-revocations',
    componentPath: 'views/menu-workstation-doctor/doctor-advice-revoke/index.vue',
    legacyRouteName: 'menu_workstation_doctor_doctor_advice_revoke',
    permissionModule: 'DOCTOR_ORDER_REVOCATION', resource: 'orders'
  },
  {
    key: 'doctor-fee-cancellations', title: '费用撤销', routePath: '/doctor/fee-cancellations',
    componentPath: 'views/menu-workstation-doctor/doctor-fee-cancellation/index.vue',
    legacyRouteName: 'menu_workstation_doctor_doctor_fee_cancellation',
    permissionModule: 'DOCTOR_FEE_CANCELLATION', resource: 'charges'
  }
];

export const doctorWorkstationApiContracts: DoctorWorkstationApiContract[] = [
  {method: 'GET', path: '/doctor-workstation/status', purpose: '工作站能力'},
  {method: 'GET', path: '/doctor-workstation/patients', purpose: '在床患者'},
  {method: 'GET', path: '/doctor-workstation/order-entry/options', purpose: '医嘱开设选项', permissionModule: 'DOCTOR_ORDER'},
  {method: 'GET', path: '/doctor-workstation/order-entry/patient', purpose: '医嘱开设患者上下文', permissionModule: 'DOCTOR_ORDER'},
  {method: 'GET', path: '/doctor-workstation/order-entry/items', purpose: '药品、收费与文本医嘱项目检索', permissionModule: 'DOCTOR_ORDER'},
  {method: 'GET', path: '/doctor-workstation/order-entry/parent-orders', purpose: '父医嘱检索', permissionModule: 'DOCTOR_ORDER'},
  {method: 'GET', path: '/doctor-workstation/orders', purpose: '医嘱列表', permissionModule: 'DOCTOR_ORDER'},
  {method: 'POST', path: '/doctor-workstation/orders', purpose: '开立医嘱', permissionModule: 'DOCTOR_ORDER'},
  {method: 'GET', path: '/doctor-workstation/orders/{recordId}', purpose: '医嘱详情', permissionModule: 'DOCTOR_ORDER'},
  {method: 'PUT', path: '/doctor-workstation/orders/{recordId}', purpose: '修改医嘱', permissionModule: 'DOCTOR_ORDER'},
  {method: 'DELETE', path: '/doctor-workstation/orders/{recordId}', purpose: '删除医嘱', permissionModule: 'DOCTOR_ORDER'},
  {method: 'PATCH', path: '/doctor-workstation/orders/{recordId}/confirm', purpose: '提交医嘱', permissionModule: 'DOCTOR_ORDER'},
  {method: 'PATCH', path: '/doctor-workstation/orders/{recordId}/stop', purpose: '停止医嘱', permissionModule: 'DOCTOR_ORDER'},
  {method: 'PATCH', path: '/doctor-workstation/orders/{recordId}/revoke', purpose: '撤销医嘱', permissionModule: 'DOCTOR_ORDER_REVOCATION'},
  {method: 'GET', path: '/doctor-workstation/charges', purpose: '费用列表', permissionModule: 'DOCTOR_FEE_CANCELLATION'},
  {method: 'PATCH', path: '/doctor-workstation/charges/{recordId}/cancel', purpose: '撤销费用', permissionModule: 'DOCTOR_FEE_CANCELLATION'}
];

export const doctorWorkstationStaticRoutePaths = [DOCTOR_ORDER_ENTRY_ROUTE.routePath, DOCTOR_ORDER_ENTRY_ROUTE.legacyRoutePath] as const;

export const doctorWorkstationRoutePaths = [
  ...doctorWorkstationPageContracts.flatMap((page) => [
    page.routePath,
    `/${page.legacyRouteName}`,
    `/${page.componentPath}`,
    `/src/${page.componentPath}`
  ]),
  ...doctorWorkstationStaticRoutePaths
];
