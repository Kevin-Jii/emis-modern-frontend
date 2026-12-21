import {defineAsyncComponent, type Component} from 'vue';
import {createGradeformsComponentAdapter, gradeformsPlugin} from '@emis/plugin-gradeforms';
import {EmisPluginRegistry} from '@emis/plugin-runtime';
import {
  Bell,
  Collection,
  DataAnalysis,
  Document,
  DocumentAdd,
  Files,
  FirstAidKit,
  Grid,
  Guide,
  List,
  Memo,
  Monitor,
  Operation,
  Setting,
  Switch,
  Tickets,
  Timer,
  User,
  UserFilled
} from '@element-plus/icons-vue';
import type {ApplicationConfiguration} from './modules/application-center/application-center-api';
import {
  externalMenuConfigured,
  isExternalMenuComponent
} from './modules/application-center/external-menu';
import {defineDocumentAsyncComponent} from './modules/document-center/document-async-component';
import {isPatientNursingSheetMenu} from './modules/menu-manage-nursing/nursing-sheet-navigation';
import {basicManagementCanonicalPath} from './modules/menu-manage-basic/basic-management-paths';
import {normalizeMenuLayout, type MenuLayout} from './menu-layout';

export type {MenuLayout};

const DoctorWorkstationPage = defineAsyncComponent(() => import('../../doctor-remote/src/DoctorWorkstationPage.vue'));
const DoctorOrderEntryPage = defineAsyncComponent(() => import('../../doctor-remote/src/DoctorOrderEntryPage.vue'));
const DoctorPatientDirectoryPage = defineAsyncComponent(() => import('./modules/workstation-patient-directory/DoctorPatientDirectoryPage.vue'));
const NursingAssessmentPage = defineAsyncComponent(() => import('./modules/menu-manage-nursing/NursingAssessmentPage.vue'));
const NursingManagementPage = defineAsyncComponent(() => import('./modules/menu-manage-nursing/NursingManagementPage.vue'));
const NursingRecordsPage = defineAsyncComponent(() => import('./modules/menu-manage-nursing/NursingRecordsPage.vue'));
const NursingThirdLinkPage = defineAsyncComponent(() => import('./modules/menu-manage-nursing/NursingThirdLinkPage.vue'));
const NursingUnavailablePage = defineAsyncComponent(() => import('./modules/menu-manage-nursing/NursingUnavailablePage.vue'));
const NurseWorkstationPage = defineAsyncComponent(() => import('./modules/menu_workstation_nurse/NurseWorkstationPage.vue'));
const NursePatientDirectoryPage = defineAsyncComponent(() => import('./modules/workstation-patient-directory/NursePatientDirectoryPage.vue'));
const InfusionLabelsPage = defineAsyncComponent(() => import('./modules/menu_workstation_nurse/InfusionLabelsPage.vue'));
const DocumentPlatformPage = defineDocumentAsyncComponent(() => import('./modules/document-center/DocumentPlatformPage.vue'));
const DocumentTemplateDesignerPage = defineDocumentAsyncComponent(() => import('./modules/document-center/DocumentTemplateDesignerPage.vue'));
const BasicDeviceManagePage = defineAsyncComponent(() => import('./modules/menu-manage-basic/BasicDeviceManagePage.vue'));
const BasicManageDictionaryPage = defineAsyncComponent(() => import('./modules/menu-basic-manage/BasicManageDictionaryPage.vue'));
const PersonnelMaintainPage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/PersonnelMaintainPage.vue'));
const NurseSchedulingPage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/NurseSchedulingPage.vue'));
const PersonnelShiftMaintenancePage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/PersonnelShiftMaintenancePage.vue'));
const DoctorHandoverPage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/DoctorHandoverPage.vue'));
const NurseShiftChangePage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/NurseShiftChangePage.vue'));
const PersonnelMeetingHandoverPage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/PersonnelMeetingHandoverPage.vue'));
const ShiftDocumentChangePage = defineAsyncComponent(() => import('./modules/menu-personnel-maintain/ShiftDocumentChangePage.vue'));
const ApplicationCenterConfigPage = defineAsyncComponent(() => import('./modules/application-center/ApplicationCenterConfigPage.vue'));
const DynamicFormDesignerPage = defineAsyncComponent(() => import('./modules/dynamic-form/DynamicFormWorkspacePage.vue'));
const NotificationMaintenancePage = defineAsyncComponent(() => import('./modules/notification-maintenance/NotificationMaintenancePage.vue'));
const TimelineMaintenancePage = defineAsyncComponent(() => import('./modules/timeline-maintenance/TimelineMaintenancePage.vue'));
const PreTriageRegistrationPage = defineAsyncComponent(() => import('./modules/pre-triage/PreTriageRegistrationPage.vue'));
const PreTriagePatientsPage = defineAsyncComponent(() => import('./modules/patient-list/PatientListPage.vue'));
const MassCasualtyEventsPage = defineAsyncComponent(() => import('./modules/triage/MassCasualtyEventsPage.vue'));
const TriageTimeoutRulesPage = defineAsyncComponent(() => import('./modules/triage/TriageTimeoutRulesPage.vue'));
const GreenWayPatientsPage = defineAsyncComponent(() => import('./modules/triage/GreenWayPatientsPage.vue'));
const TriageTimeoutRemindersPage = defineAsyncComponent(() => import('./modules/triage/TriageTimeoutRemindersPage.vue'));
const EquipmentLeasePage = defineAsyncComponent(() => import('./modules/equipment/EquipmentLeasePage.vue'));
const RegisterEditPage = defineAsyncComponent(() => import('./modules/menu_register_edit/RegisterEditPage.vue'));
const ObservationRoomPage = defineAsyncComponent(() => import('./modules/menu_room_observation/ObservationRoomPage.vue'));
const MenuDataListPage = defineAsyncComponent(() => import('./modules/menu-data-list/MenuDataListPage.vue'));
const MenuQuotaQualityPage = defineAsyncComponent(() => import('./modules/menu_quota_quality/MenuQuotaQualityPage.vue'));
const GrabObservationRoomPage = defineAsyncComponent(() => import('./modules/menu_grab_observation_room/GrabObservationRoomPage.vue'));
const DiseaseDictionaryPage = defineAsyncComponent(() => import('./modules/knowledge-dictionary/DiseaseDictionaryPage.vue'));
const SurgeryDictionaryPage = defineAsyncComponent(() => import('./modules/knowledge-dictionary/SurgeryDictionaryPage.vue'));
const MedicationManagePage = defineAsyncComponent(() => import('./modules/medication-manage/MedicationManagePage.vue'));
const BasicManageBedPage = defineAsyncComponent(() => import('./modules/menu-manage-basic/BasicManageBedPage.vue'));
const KnowledgeBaseManagePage = defineAsyncComponent(() => import('./modules/knowledge-base-manage/KnowledgeBaseManagePage.vue'));
const HealthEducationCatalogPage = defineAsyncComponent(() => import('./modules/health-education-catalog/HealthEducationCatalogPage.vue'));
const EmergencyCoordinationPage = defineAsyncComponent(() => import('./modules/emergency-coordination/EmergencyCoordinationPage.vue'));
const EmergencyHomepagePage = defineAsyncComponent(() => import('./modules/emergency-homepage/EmergencyHomepagePage.vue'));
const RegistrationDogInjectionPage = defineAsyncComponent(() => import('./modules/registration/DogInjectionPage.vue'));
const RegistrationDogOutpatientPage = defineAsyncComponent(() => import('./modules/registration/DogOutpatientPage.vue'));
const RegistrationGeneralPatientsPage = defineAsyncComponent(() => import('./modules/registration/GeneralPatientsPage.vue'));
const RegistrationFeverPage = defineAsyncComponent(() => import('./modules/registration/FeverRegistrationPage.vue'));
const RegistrationInfectiousPage = defineAsyncComponent(() => import('./modules/registration/InfectiousRegistrationPage.vue'));
const ConsultationRegistrationPage = defineAsyncComponent(() => import('./modules/not_menu_consultation_reg/ConsultationRegistrationPage.vue'));
const GradeformsRatingPage = defineAsyncComponent(() => import('./modules/gradeforms/RatingListPage.vue'));
const GradeformsBradenPage = defineAsyncComponent(() => import('./modules/gradeforms/BradenListPage.vue'));
const GradeformsSysAssessPage = defineAsyncComponent(() => import('./modules/gradeforms/SysAssessPage.vue'));
const ApplicationUnavailablePage = defineAsyncComponent(() => import('./modules/application-center/ApplicationUnavailablePage.vue'));

export const applicationPluginRegistry = new EmisPluginRegistry<Component>();
applicationPluginRegistry.register(gradeformsPlugin);
applicationPluginRegistry.registerAdapter(createGradeformsComponentAdapter<Component>('vue', {
  'gradeforms-rating': GradeformsRatingPage,
  'gradeforms-braden': GradeformsBradenPage,
  'gradeforms-sys-assess': GradeformsSysAssessPage
}));

export type ApplicationMenu = {
  id: string;
  menuId: number;
  parentMenuId: number | null;
  nodeType: 'DIRECTORY' | 'PAGE';
  title: string;
  path: string;
  componentKey: string;
  iconKey: string;
  icon: Component;
  component: Component;
  group?: string;
  permissionModule: string;
  permissionMask: number;
  navigationVisible: boolean;
  patientContextRequired: boolean;
  /** standard=侧栏布局；fullscreen/bigscreen=单页全屏无左侧菜单。 */
  layout: MenuLayout;
  external: boolean;
  externalConfigured: boolean;
};

export type BusinessApplication = {
  id: string;
  applicationId: number;
  name: string;
  shortName: string;
  description: string;
  color: string;
  softColor: string;
  iconKey: string;
  icon: Component;
  defaultPath: string;
  menus: ApplicationMenu[];
};

const iconRegistry: Record<string, Component> = {
  bell: Bell,
  collection: Collection,
  'data-analysis': DataAnalysis,
  document: Document,
  'clipboard-plus': DocumentAdd,
  files: Files,
  'first-aid-kit': FirstAidKit,
  grid: Grid,
  route: Guide,
  timer: Timer,
  activity: Monitor,
  switch: Switch,
  list: List,
  memo: Memo,
  monitor: Monitor,
  operation: Operation,
  setting: Setting,
  tickets: Tickets,
  user: User,
  'user-filled': UserFilled
};

const componentRegistry: Record<string, Component> = {
  'application-center-config': ApplicationCenterConfigPage,
  'basic-device': BasicDeviceManagePage,
  'basic-dictionary': BasicManageDictionaryPage,
  'menu-data-list': MenuDataListPage,
  'quota-quality': MenuQuotaQualityPage,
  'grab-observation-room': GrabObservationRoomPage,
  'disease-dictionary': DiseaseDictionaryPage,
  'surgery-dictionary': SurgeryDictionaryPage,
  'medication-manage': MedicationManagePage,
  'basic-manage-bed': BasicManageBedPage,
  'knowledge-base-manage': KnowledgeBaseManagePage,
  'health-education-catalog': HealthEducationCatalogPage,
  'emergency-patient-flow': EmergencyCoordinationPage,
  'emergency-triage-queue': EmergencyCoordinationPage,
  'emergency-green-pathway': EmergencyCoordinationPage,
  'emergency-critical-value': EmergencyCoordinationPage,
  'emergency-resuscitation': EmergencyCoordinationPage,
  'emergency-disposition': EmergencyCoordinationPage,
  'views/menu-data-list/index.vue': MenuDataListPage,
  'views/menu-quota-quality/index.vue': MenuQuotaQualityPage,
  'views/menu-grab-observation-room/grab-patient-list/index.vue': GrabObservationRoomPage,
  'doctor-patient-directory': DoctorPatientDirectoryPage,
  'doctor-order-entry': DoctorOrderEntryPage,
  'doctor-workstation': DoctorWorkstationPage,
  'document-platform': DocumentPlatformPage,
  'document-template-designer': DocumentTemplateDesignerPage,
  'dynamic-form-designer': DynamicFormDesignerPage,
  ...applicationPluginRegistry.componentsFor('vue'),
  'nurse-infusion-labels': InfusionLabelsPage,
  'nurse-patient-directory': NursePatientDirectoryPage,
  'nurse-workstation': NurseWorkstationPage,
  'nursing-assessment': NursingAssessmentPage,
  'nursing-management': NursingManagementPage,
  'nursing-records': NursingRecordsPage,
  'nursing-third-link': NursingThirdLinkPage,
  'nursing-unavailable': NursingUnavailablePage,
  'notification-maintenance': NotificationMaintenancePage,
  'timeline-maintenance': TimelineMaintenancePage,
  'observation-room': ObservationRoomPage,
  'personnel-maintenance': PersonnelMaintainPage,
  'personnel-schedule': NurseSchedulingPage,
  'personnel-shift-maintenance': PersonnelShiftMaintenancePage,
  'personnel-doctor-handover': DoctorHandoverPage,
  'personnel-meeting-handover': PersonnelMeetingHandoverPage,
  'personnel-shift-change': NurseShiftChangePage,
  'personnel-shift-document': ShiftDocumentChangePage,
  'views/menu-personnel-maintain/maintain-basic-info/index.vue': PersonnelMaintainPage,
  'views/menu-personnel-maintain/maintain-doctor-handover/index.vue': DoctorHandoverPage,
  'views/menu-personnel-maintain/maintain-meeting-handover/index.vue': PersonnelMeetingHandoverPage,
  'views/menu-personnel-maintain/maintain-scheduling/index.vue': NurseSchedulingPage,
  'views/menu-personnel-maintain/maintain-shift-change/index.vue': NurseShiftChangePage,
  'views/menu-personnel-maintain/maintain-shift-docchange/index.vue': ShiftDocumentChangePage,
  'views/menu-personnel-maintain/maintain-shift-maintenance/index.vue': PersonnelShiftMaintenancePage,
  'pre-triage-registration': PreTriageRegistrationPage,
  'pre-triage-patients': PreTriagePatientsPage,
  'mass-casualty-events': MassCasualtyEventsPage,
  'triage-timeout-rules': TriageTimeoutRulesPage,
  'green-way-patients': GreenWayPatientsPage,
  'triage-timeout-reminders': TriageTimeoutRemindersPage,
  'equipment-lease': EquipmentLeasePage,
  'emergency-homepage': EmergencyHomepagePage,
  'registration-dog-injection': RegistrationDogInjectionPage,
  'registration-dog-outpatient': RegistrationDogOutpatientPage,
  'registration-general-patients': RegistrationGeneralPatientsPage,
  'registration-fever': RegistrationFeverPage,
  'registration-infectious': RegistrationInfectiousPage,
  'consultation-registration': ConsultationRegistrationPage,
  'register-edit': RegisterEditPage,
  'views/menu-register-edit/index.vue': RegisterEditPage,
  'views/menu-basic-manage/basic-manage-dictionary/index.vue': BasicManageDictionaryPage,
  'views/menu-manage-basic/basic-manage-dictionary/index.vue': BasicManageDictionaryPage,
  'views/menu-basic-manage/basic-manage-disease/index.vue': DiseaseDictionaryPage,
  'views/menu-manage-basic/basic-manage-disease/index.vue': DiseaseDictionaryPage,
  'views/menu-basic-manage/basic-manage-medical/index.vue': MedicationManagePage,
  'views/menu-manage-basic/basic-manage-medical/index.vue': MedicationManagePage,
  'views/menu-basic-manage/basic-manage-bed/index.vue': BasicManageBedPage,
  'views/menu-manage-basic/basic-manage-bed/index.vue': BasicManageBedPage,
  'views/menu-basic-manage/basic-manage-education/index.vue': HealthEducationCatalogPage,
  'views/menu-manage-basic/basic-manage-education/index.vue': HealthEducationCatalogPage
};

export const applicationIconOptions = [
  {key: 'bell', label: '消息'},
  {key: 'user-filled', label: '人员'},
  {key: 'first-aid-kit', label: '医疗箱'},
  {key: 'document', label: '文书'},
  {key: 'clipboard-plus', label: '开立'},
  {key: 'setting', label: '设置'},
  {key: 'collection', label: '集合'},
  {key: 'data-analysis', label: '数据'},
  {key: 'files', label: '文件'},
  {key: 'grid', label: '应用'},
  {key: 'list', label: '列表'},
  {key: 'memo', label: '记录'},
  {key: 'monitor', label: '工作台'},
  {key: 'operation', label: '操作'},
  {key: 'tickets', label: '单据'},
  {key: 'user', label: '用户'}
];

export const applicationComponentOptions = [
  {key: 'application-center-config', label: '应用配置', permissionModule: 'APPLICATION_CENTER_CONFIG'},
  {key: 'basic-device', label: '设备维护', permissionModule: 'BASIC_DEVICE'},
  {key: 'basic-dictionary', label: '业务字典', permissionModule: 'MENU_BASIC_MANAGE'},
  {key: 'menu-data-list', label: '数据列表', permissionModule: 'MENU_DATA_LIST'},
  {key: 'quota-quality', label: '指标质量', permissionModule: 'MENU_QUOTA_QUALITY'},
  {key: 'grab-observation-room', label: '抢救留观患者', permissionModule: 'PATIENT'},
  {key: 'disease-dictionary', label: '疾病字典', permissionModule: ''},
  {key: 'surgery-dictionary', label: '手术字典', permissionModule: ''},
  {key: 'medication-manage', label: '药品管理', permissionModule: ''},
  {key: 'basic-manage-bed', label: '床位管理', permissionModule: 'MENU_ROOM_OBSERVATION'},
  {key: 'knowledge-base-manage', label: '知识库', permissionModule: ''},
  {key: 'health-education-catalog', label: '健康教育', permissionModule: 'PATIENT'},
  {key: 'emergency-patient-flow', label: '患者流转中心', permissionModule: 'EMERGENCY_FLOW'},
  {key: 'emergency-triage-queue', label: '候诊叫号与二次分诊', permissionModule: 'EMERGENCY_TRIAGE_QUEUE'},
  {key: 'emergency-green-pathway', label: '绿色通道路径', permissionModule: 'EMERGENCY_PATHWAY'},
  {key: 'emergency-critical-value', label: '危急值闭环', permissionModule: 'EMERGENCY_CRITICAL_VALUE'},
  {key: 'emergency-resuscitation', label: '抢救事件与复苏记录', permissionModule: 'EMERGENCY_RESUSCITATION'},
  {key: 'emergency-disposition', label: '转归与床位协同', permissionModule: 'EMERGENCY_DISPOSITION'},
  {key: 'doctor-patient-directory', label: '医生患者列表', permissionModule: 'PATIENT'},
  {key: 'doctor-order-entry', label: '开设医嘱', permissionModule: 'DOCTOR_ORDER'},
  {key: 'doctor-workstation', label: '医生工作站', permissionModule: 'DOCTOR_ORDER'},
  {key: 'document-platform', label: '文书平台', permissionModule: 'DOCUMENT_CENTER'},
  {key: 'document-template-designer', label: '文书模板设计器', permissionModule: 'DOCUMENT_CENTER'},
  {key: 'dynamic-form-designer', label: '动态表单设计器', permissionModule: 'DYNAMIC_FORM_DESIGNER'},
  ...applicationPluginRegistry.manifests().flatMap(manifest => manifest.components.map(component => ({
    key: component.key,
    label: component.label,
    permissionModule: component.permissionModule || ''
  }))),
  {key: 'nurse-infusion-labels', label: '输液贴', permissionModule: 'NURSE_INFUSION_LABEL'},
  {key: 'nurse-patient-directory', label: '护士患者列表', permissionModule: 'PATIENT'},
  {key: 'nurse-workstation', label: '护士工作站', permissionModule: 'NURSE_ORDER_EXECUTION'},
  {key: 'nursing-assessment', label: '护理评估', permissionModule: 'NURSING_SHEET_ASSESSMENT'},
  {key: 'nursing-management', label: '护理管理', permissionModule: 'MENU_MANAGE_NURSING'},
  {key: 'nursing-records', label: '护理记录', permissionModule: 'NURSING_CONDITION_RECORD'},
  {key: 'nursing-third-link', label: '护理单链接', permissionModule: 'NURSING_EXTERNAL_LINK'},
  {key: 'notification-maintenance', label: '消息通知维护', permissionModule: 'NOTIFICATION_MANAGEMENT'},
  {key: 'timeline-maintenance', label: '时间轴维护', permissionModule: 'TIMELINE_MAINTENANCE'},
  {key: 'observation-room', label: '床位卡', permissionModule: 'MENU_ROOM_OBSERVATION'},
  {key: 'personnel-maintenance', label: '人员维护', permissionModule: 'PERSONNEL_BASIC_INFO'},
  {key: 'personnel-schedule', label: '护士排班', permissionModule: 'PERSONNEL_SCHEDULE'},
  {key: 'personnel-shift-maintenance', label: '班次维护', permissionModule: 'PERSONNEL_SHIFT_MAINTENANCE'},
  {key: 'personnel-doctor-handover', label: '医生交接', permissionModule: 'PERSONNEL_DOCTOR_HANDOVER'},
  {key: 'personnel-meeting-handover', label: '会议交接', permissionModule: 'PERSONNEL_MEETING_HANDOVER'},
  {key: 'personnel-shift-change', label: '护士交接班', permissionModule: 'PERSONNEL_SHIFT_CHANGE'},
  {key: 'personnel-shift-document', label: '排班文书变更', permissionModule: 'PERSONNEL_SHIFT_DOCUMENT_CHANGE'},
  {key: 'pre-triage-registration', label: '预检登记', permissionModule: 'PRE_TRIAGE'},
  {key: 'pre-triage-patients', label: '预检患者列表', permissionModule: 'PATIENT'},
  {key: 'mass-casualty-events', label: '群伤事件', permissionModule: 'PRE_TRIAGE_INJURY'},
  {key: 'triage-timeout-rules', label: '分诊分级', permissionModule: 'PRE_TRIAGE_REMINDER'},
  {key: 'green-way-patients', label: '绿色通道', permissionModule: 'PATIENT'},
  {key: 'triage-timeout-reminders', label: '候诊超时提醒', permissionModule: 'PRE_TRIAGE_REMINDER'},
  {key: 'equipment-lease', label: '设备租借维修', permissionModule: 'PRE_TRIAGE_LEASE'},
  {key: 'emergency-homepage', label: '急诊首页', permissionModule: ''},
  {key: 'registration-dog-injection', label: '犬伤注射登记', permissionModule: 'DOG_VACCINATION'},
  {key: 'registration-dog-outpatient', label: '犬伤门诊登记', permissionModule: 'DOG_INJURY'},
  {key: 'registration-general-patients', label: '普通患者登记', permissionModule: 'GENERAL_REGISTRATION'},
  {key: 'registration-fever', label: '发热患者登记', permissionModule: 'FEVER_REGISTRATION'},
  {key: 'registration-infectious', label: '传染病登记', permissionModule: 'INFECTIOUS_REGISTRATION'},
  {key: 'consultation-registration', label: '会诊登记', permissionModule: 'NOT_MENU_CONSULTATION_REG'},
  {key: 'register-edit', label: '登记编辑', permissionModule: 'REGISTRATION_EDIT'}
];

export function applicationIcon(key: string): Component {
  return iconRegistry[key] || Grid;
}

export function resolveBusinessApplications(configurations: ApplicationConfiguration[]): BusinessApplication[] {
  return configurations.map(application => ({
    id: application.applicationKey,
    applicationId: application.applicationId,
    name: application.name,
    shortName: application.shortName,
    description: application.description,
    color: application.color,
    softColor: application.softColor,
    iconKey: application.iconKey,
    icon: applicationIcon(application.iconKey),
    defaultPath: application.defaultPath,
    menus: resolveApplicationMenus(application)
  }));
}

function resolveApplicationMenus(application: ApplicationConfiguration): ApplicationMenu[] {
  return application.menus.map(menu => {
    const nursingPatientRoute = isPatientNursingSheetMenu(menu.menuKey);
    const external = isExternalMenuComponent(menu.componentKey);
    return {
      id: menu.menuKey,
      menuId: menu.menuId,
      parentMenuId: menu.parentMenuId ?? null,
      nodeType: menu.nodeType || 'PAGE',
      title: menu.title,
      path: menu.path,
      componentKey: menu.componentKey,
      iconKey: menu.iconKey,
      icon: applicationIcon(menu.iconKey),
      component: componentRegistry[menu.componentKey] || ApplicationUnavailablePage,
      group: menu.groupName || undefined,
      permissionModule: menu.permissionModule,
      permissionMask: menu.permissionMask ?? 0,
      navigationVisible: menu.navigationVisible ?? !nursingPatientRoute,
      patientContextRequired: menu.patientContextRequired ?? nursingPatientRoute,
      layout: normalizeMenuLayout(menu.layout, menu.componentKey),
      external,
      externalConfigured: external && externalMenuConfigured(menu.path)
    } satisfies ApplicationMenu;
  });
}

function resolvedApplicationPath(path: string) {
  return basicManagementCanonicalPath(path) || path;
}

export function applicationByPath(applications: BusinessApplication[], path: string) {
  const resolvedPath = resolvedApplicationPath(path);
  return applications.find(application => application.menus.some(menu => (
    menu.path === resolvedPath || (path === '/doctorAdviceTab' && menu.componentKey === 'doctor-order-entry')
  )));
}

export function menuByPath(applications: BusinessApplication[], path: string) {
  const resolvedPath = resolvedApplicationPath(path);
  for (const application of applications) {
    const menu = application.menus.find(item => (
      item.path === resolvedPath || (path === '/doctorAdviceTab' && item.componentKey === 'doctor-order-entry')
    ));
    if (menu) return menu;
  }
  return undefined;
}
