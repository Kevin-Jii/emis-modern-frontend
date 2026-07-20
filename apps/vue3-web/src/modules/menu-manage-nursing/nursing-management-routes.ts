import type {Component} from 'vue';
import NursingAssessmentPage from './NursingAssessmentPage.vue';
import NursingManagementPage from './NursingManagementPage.vue';
import NursingRecordsPage from './NursingRecordsPage.vue';
import NursingThirdLinkPage from './NursingThirdLinkPage.vue';
import NursingUnavailablePage from './NursingUnavailablePage.vue';

const legacyComponentPaths = [
  'src/views/menu-manage-nursing/index.vue',
  'src/views/menu-manage-nursing/nursing-drug-registration/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-Linan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-Xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-In.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-Linan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-xinChang.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-Xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-assessment/index-Out.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/add-condition-treatment/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-blood-sheet/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-blood-sheet/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-Sympotm.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-critical-sheet/index-xh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-Basic.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-eryuan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-jinyun.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-LinAn.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-syzyy.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-XinChang.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-YiWu.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-yuhuan-other.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-yuhuan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-sore-sheet/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-sore-sheet/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-condition/condition-treatment-TMC/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-blend-syz/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-estimate/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-fall/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-nursing/index-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-nursing/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-children-pressure/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-constraint-record/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-covid-form/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-jy.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-syey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-syfb.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-xinhua.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index-yuhuan.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-CPR/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-patients/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-patients/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hemodialysis-treatment/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-hospital-patients/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-HPO-cure/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-illpatient-transfer-yh/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-illpatient-transfer/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-interventional-surgery/index-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-interventional/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-intravenous-therapy-yw/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-intervene/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index-b.10.1.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index-b.27.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-operation-prepare/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patient-transfer-yh/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-b.7.1.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-patientDet.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-yh.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-patients-transport/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-shift-change/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-surgical-patient/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-treatment-patients/index-YiWu.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/handover-treatment-patients/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/high-rish-bed-fall/index-yw.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/high-rish-bed-fall/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/in-hospital-notification/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-author-form/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-high-fall-yw/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-high-fall/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-pressure-sore/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/notice-protective-constranints/index.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/nursing-observation/index-basic.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/nursing-observation/index-copy.vue',
  'src/views/menu-manage-nursing/nursing-sheet-handover/nursing-observation/index-xh.vue',
  'src/views/menu-manage-nursing/nursing-sys-assessment/index-ey.vue',
  'src/views/menu-manage-nursing/nursing-sys-assessment/index.vue',
  'src/views/menu-manage-nursing/nursing-third-link/index.vue'
];

function componentForPath(componentPath: string): Component {
  if (componentPath.endsWith('/menu-manage-nursing/index.vue')) return NursingManagementPage;
  if (componentPath.includes('/nursing-drug-registration/')) return NursingRecordsPage;
  if (componentPath.includes('/nursing-sheet-assessment/') || componentPath.includes('/nursing-sys-assessment/')) return NursingAssessmentPage;
  if (componentPath.includes('/nursing-third-link/')) return NursingThirdLinkPage;
  if (componentPath.includes('/condition-treatment-TMC/')) return NursingUnavailablePage;
  return NursingRecordsPage;
}

function aliasesFor(componentPath: string) {
  const pathWithoutSrc = componentPath.replace(/^src\//, '');
  const relativePath = componentPath.replace(/^src\/views\/menu-manage-nursing\//, '');
  return [`/${componentPath}`, `/${pathWithoutSrc}`, `/menu-manage-nursing/${relativePath}`];
}

const routeEntries: Record<string, Component> = {
  '/nursingManage': NursingManagementPage,
  '/nursing-manage': NursingManagementPage,
  '/menu-manage-nursing': NursingManagementPage,
  '/menu_manage_nursing': NursingManagementPage,
  '/menu_manage_nursing_nursing_drug_registration': NursingRecordsPage,
  '/menu_manage_nursing_nursing_sheet_assessment': NursingAssessmentPage,
  '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet': NursingRecordsPage,
  '/menu_manage_nursing_nursing_sheet_handover': NursingRecordsPage,
  '/menu_manage_nursing_nursing_sys_assessment': NursingAssessmentPage,
  '/menu_manage_nursing_nursing_third_link': NursingThirdLinkPage
};

for (const componentPath of legacyComponentPaths) {
  const component = componentForPath(componentPath);
  for (const alias of aliasesFor(componentPath)) routeEntries[alias] = component;
}

export const nursingManagementRouteEntries = routeEntries;
