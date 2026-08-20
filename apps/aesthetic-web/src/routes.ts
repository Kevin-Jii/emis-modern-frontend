import type {RouteRecordRaw} from 'vue-router';

const DashboardPage = () => import('./pages/DashboardPage.vue');
const CustomerWorkspacePage = () => import('./pages/CustomerWorkspacePage.vue');
const CustomerRelationsPage = () => import('./pages/CustomerRelationsPage.vue');
const VisitReceptionPage = () => import('./pages/VisitReceptionPage.vue');
const AppointmentCalendarPage = () => import('./pages/AppointmentCalendarPage.vue');
const SchedulingManagementPage = () => import('./pages/SchedulingManagementPage.vue');
const ConsultationPlanPage = () => import('./pages/ConsultationPlanPage.vue');
const TreatmentPlanPage = () => import('./pages/TreatmentPlanPage.vue');
const OrderManagementPage = () => import('./pages/OrderManagementPage.vue');
const CashierPage = () => import('./pages/CashierPage.vue');
const TreatmentRecordPage = () => import('./pages/TreatmentRecordPage.vue');
const ConsentManagementPage = () => import('./pages/ConsentManagementPage.vue');
const FollowupQueuePage = () => import('./pages/FollowupQueuePage.vue');
const DailyClosePage = () => import('./pages/DailyClosePage.vue');
const BusinessReportsPage = () => import('./pages/BusinessReportsPage.vue');
const ImportCenterPage = () => import('./pages/ImportCenterPage.vue');
const ResourceCatalogPage = () => import('./pages/ResourceCatalogPage.vue');
const StoreManagementPage = () => import('./pages/StoreManagementPage.vue');
const OrganizationManagementPage = () => import('./pages/OrganizationManagementPage.vue');
const DepartmentManagementPage = () => import('./pages/DepartmentManagementPage.vue');
const EmployeeManagementPage = () => import('./pages/EmployeeManagementPage.vue');
const StewardWorkbenchPage = () => import('./pages/StewardWorkbenchPage.vue');
const PlatformOrganizationPage = () => import('./pages/PlatformOrganizationPage.vue');
const NotFoundPage = () => import('./pages/NotFoundPage.vue');

export const aestheticRoutes: RouteRecordRaw[] = [
  {path: '/', redirect: '/aesthetic/dashboard'},
  {path: '/aesthetic', redirect: '/aesthetic/dashboard'},
  {path: '/aesthetic/dashboard', name: 'AestheticDashboard', component: DashboardPage, meta: {title: '运营首页'}},
  {path: '/aesthetic/customers', name: 'AestheticCustomers', component: CustomerWorkspacePage, meta: {title: '客户工作台'}},
  {path: '/aesthetic/customer-relations', name: 'AestheticCustomerRelations', component: CustomerRelationsPage, meta: {title: '客户归属与服务关系'}},
  {path: '/aesthetic/steward-workbench', name: 'AestheticStewardWorkbench', component: StewardWorkbenchPage, meta: {title: '服务管家工作台'}},
  {path: '/aesthetic/receptions', name: 'AestheticVisitReceptions', component: VisitReceptionPage, meta: {title: '到店接待'}},
  {path: '/aesthetic/appointments', name: 'AestheticAppointments', component: AppointmentCalendarPage, meta: {title: '预约日历'}},
  {path: '/aesthetic/scheduling', name: 'AestheticScheduling', component: SchedulingManagementPage, meta: {title: '排班中心'}},
  {path: '/aesthetic/consultations', name: 'AestheticConsultations', component: ConsultationPlanPage, meta: {title: '咨询方案'}},
  {path: '/aesthetic/treatment-plans', name: 'AestheticTreatmentPlans', component: TreatmentPlanPage, meta: {title: '治疗方案'}},
  {path: '/aesthetic/orders', name: 'AestheticOrders', component: OrderManagementPage, meta: {title: '订单管理'}},
  {path: '/aesthetic/cashier', name: 'AestheticCashier', component: CashierPage, meta: {title: '收银台'}},
  {path: '/aesthetic/treatments', name: 'AestheticTreatments', component: TreatmentRecordPage, meta: {title: '治疗记录'}},
  {path: '/aesthetic/consents', name: 'AestheticConsents', component: ConsentManagementPage, meta: {title: '知情同意'}},
  {path: '/aesthetic/follow-ups', name: 'AestheticFollowups', component: FollowupQueuePage, meta: {title: '随访队列'}},
  {path: '/aesthetic/daily-close', name: 'AestheticDailyClose', component: DailyClosePage, meta: {title: '日结'}},
  {path: '/aesthetic/reports', name: 'AestheticReports', component: BusinessReportsPage, meta: {title: '经营报表'}},
  {path: '/aesthetic/imports', name: 'AestheticImports', component: ImportCenterPage, meta: {title: '导入中心'}},
  {path: '/aesthetic/catalogs', name: 'AestheticCatalogs', component: ResourceCatalogPage, meta: {title: '目录与资源'}},
  {path: '/aesthetic/stores', name: 'AestheticStores', component: StoreManagementPage, meta: {title: '门店管理'}},
  {path: '/aesthetic/organizations', name: 'AestheticOrganizations', component: OrganizationManagementPage, meta: {title: '机构管理'}},
  {path: '/aesthetic/departments', name: 'AestheticDepartments', component: DepartmentManagementPage, meta: {title: '部门管理'}},
  {path: '/aesthetic/employees', name: 'AestheticEmployees', component: EmployeeManagementPage, meta: {title: '员工管理'}},
  {path: '/aesthetic/platform-organizations', name: 'AestheticPlatformOrganizations', component: PlatformOrganizationPage, meta: {title: '平台与机构'}},
  {path: '/:pathMatch(.*)*', name: 'AestheticNotFound', component: NotFoundPage, meta: {title: '页面不存在'}}
];
