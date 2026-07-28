import type {RouteRecordRaw} from 'vue-router';
import DashboardPage from './pages/DashboardPage.vue';
import DynamicFormWorkspacePage from './pages/DynamicFormWorkspacePage.vue';
import MigrationStatusPage from './pages/MigrationStatusPage.vue';
import PatientWorkspacePage from './pages/PatientWorkspacePage.vue';
import EmergencyCoordinationPage from './pages/EmergencyCoordinationPage.vue';
import NotFoundPage from './pages/NotFoundPage.vue';

export const firstAidRoutes: RouteRecordRaw[] = [
  {path: '/', redirect: '/first-aid/dashboard'},
  {path: '/first-aid/dashboard', component: DashboardPage, meta: {title: '中心首页'}},
  {path: '/first-aid/centers/:centerType', component: PatientWorkspacePage, meta: {title: '专病中心'}},
  {path: '/first-aid/emergency/flows', component: EmergencyCoordinationPage, meta: {title: '患者流转', resource: 'patient-flows'}},
  {path: '/first-aid/emergency/triage-queue', component: EmergencyCoordinationPage, meta: {title: '候诊分诊', resource: 'triage-queue'}},
  {path: '/first-aid/emergency/green-pathways', component: EmergencyCoordinationPage, meta: {title: '绿色通道', resource: 'green-pathways'}},
  {path: '/first-aid/emergency/critical-values', component: EmergencyCoordinationPage, meta: {title: '危急值', resource: 'critical-values'}},
  {path: '/first-aid/emergency/resuscitations', component: EmergencyCoordinationPage, meta: {title: '抢救记录', resource: 'resuscitations'}},
  {path: '/first-aid/emergency/dispositions', component: EmergencyCoordinationPage, meta: {title: '转归床位', resource: 'dispositions'}},
  {path: '/first-aid/patients', redirect: '/first-aid/dashboard'},
  {path: '/first-aid/dynamic-forms', component: DynamicFormWorkspacePage, meta: {title: '动态表单'}},
  {path: '/first-aid/migration', component: MigrationStatusPage, meta: {title: '迁移进度'}},
  {path: '/:pathMatch(.*)*', component: NotFoundPage, meta: {title: '页面不存在'}}
];
