import type {AdminMenu} from '@emis/ui-vue';

export const aestheticMenus: AdminMenu[] = [
  {
    path: '/aesthetic/customer-operations',
    name: '客户运营',
    meta: {title: '客户运营'},
    children: [
      {path: '/aesthetic/customers', name: '客户工作台', meta: {title: '客户工作台'}},
      {path: '/aesthetic/customer-relations', name: '客户归属与管家', meta: {title: '客户归属与管家'}},
      {path: '/aesthetic/receptions', name: '到店接待', meta: {title: '到店接待'}},
      {path: '/aesthetic/consultations', name: '咨询方案', meta: {title: '咨询方案'}},
      {path: '/aesthetic/follow-ups', name: '随访队列', meta: {title: '随访队列'}}
    ]
  },
  {
    path: '/aesthetic/appointment-scheduling',
    name: '预约与排班',
    meta: {title: '预约与排班'},
    children: [
      {path: '/aesthetic/appointments', name: '预约日历', meta: {title: '预约日历'}},
      {path: '/aesthetic/scheduling', name: '员工排班', meta: {title: '员工排班'}},
      {path: '/aesthetic/catalogs', name: '目录与资源', meta: {title: '目录与资源'}}
    ]
  },
  {
    path: '/aesthetic/organization',
    name: '机构与门店',
    meta: {title: '机构与门店'},
    children: [
      {path: '/aesthetic/stores', name: '门店管理', meta: {title: '门店管理'}}
    ]
  },
  {
    path: '/aesthetic/medical',
    name: '医疗管理',
    meta: {title: '医疗管理'},
    children: [
      {path: '/aesthetic/treatment-plans', name: '治疗方案', meta: {title: '治疗方案'}},
      {path: '/aesthetic/treatments', name: '治疗记录', meta: {title: '治疗记录'}},
      {path: '/aesthetic/consents', name: '知情同意', meta: {title: '知情同意'}}
    ]
  },
  {
    path: '/aesthetic/finance',
    name: '交易与财务',
    meta: {title: '交易与财务'},
    children: [
      {path: '/aesthetic/orders', name: '订单管理', meta: {title: '订单管理'}},
      {path: '/aesthetic/cashier', name: '收银台', meta: {title: '收银台'}},
      {path: '/aesthetic/daily-close', name: '日结', meta: {title: '日结'}}
    ]
  },
  {
    path: '/aesthetic/analytics',
    name: '经营分析',
    meta: {title: '经营分析'},
    children: [
      {path: '/aesthetic/dashboard', name: '运营首页', meta: {title: '运营首页'}},
      {path: '/aesthetic/reports', name: '经营报表', meta: {title: '经营报表'}}
    ]
  },
  {
    path: '/aesthetic/configuration',
    name: '数据与配置',
    meta: {title: '数据与配置'},
    children: [
      {path: '/aesthetic/imports', name: '导入中心', meta: {title: '导入中心'}}
    ]
  }
];
